mod export;
mod failure;
mod menu;
mod messages;
mod session;
#[cfg(target_os = "macos")]
mod swipe;
mod watch;
mod workspace;

use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::ExitCode;
use std::sync::Mutex;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, RunEvent, State};

use messages::Messages;
use session::Session;
use workspace::{Root, Snapshot};

const SOURCE_EVENT: &str = "source-event";
const MAIN_WINDOW: &str = "main";

struct AppState {
    session: Mutex<Session>,
    messages: &'static Messages,
}

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase", rename_all_fields = "camelCase")]
enum LoadResult {
    NothingOpened,
    Loaded { opened_path: String, snapshot: Snapshot },
    Failed { opened_path: Option<String>, message: String },
}

#[derive(Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum SourceEvent {
    Changed,
    OpenFailed { message: String },
}

/// 読む場所は、起動のしかたで決まったものだけを使う。画面からパスを受け取らない。
#[tauri::command(async)]
fn load_workspace(state: State<'_, AppState>) -> LoadResult {
    let root = match &*state.session.lock().unwrap() {
        Session::NothingOpened => return LoadResult::NothingOpened,
        Session::Failed(failure) => return LoadResult::Failed { opened_path: None, message: failure.describe(state.messages) },
        Session::Opened { root, .. } => root.clone(),
    };
    let opened_path = root.opened_path().to_string_lossy().into_owned();
    match root.load() {
        Ok(snapshot) => LoadResult::Loaded { opened_path, snapshot },
        Err(failure) => LoadResult::Failed { opened_path: Some(opened_path), message: failure.describe(state.messages) },
    }
}

/// 保存先も、書き出す場所も、画面から受け取らない。
#[tauri::command]
fn export_html(app: AppHandle) {
    let state = app.state::<AppState>();
    let opened = state.session.lock().unwrap().opened_root();
    menu::export_html(&app, state.messages, opened);
}

/// 画面を、メニューやダイアログと同じ言語で表示させる。
#[tauri::command]
fn display_language(state: State<'_, AppState>) -> &'static str {
    state.messages.language
}

fn open_root(app: &AppHandle, path: &Path) {
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    let handle = app.clone();
    let opened = Session::open(path, move || {
        let _ = handle.emit(SOURCE_EVENT, SourceEvent::Changed);
    });
    let state = app.state::<AppState>();
    let event = match state.session.lock().unwrap().switch_to(opened) {
        Ok(()) => SourceEvent::Changed,
        Err(failure) => SourceEvent::OpenFailed { message: failure.describe(state.messages) },
    };
    let _ = app.emit(SOURCE_EVENT, event);
}

/// `uclens --export <開く場所> <出力>`。画面を出さずに書き出して終わる。
fn export_from_command_line(arguments: &[OsString]) -> ExitCode {
    let messages = Messages::for_terminal();
    let [source, output] = arguments else {
        eprintln!("uclens: {}", messages.export_arguments);
        return ExitCode::from(64);
    };
    let output = Path::new(output);
    match Root::open(Path::new(source)).and_then(|root| export::write_html(&root, output)) {
        Ok(omitted) => {
            for notice in omitted.notices(messages) {
                eprintln!("uclens: {}", escape_controls(&notice));
            }
            println!("{}", escape_controls(&output.to_string_lossy()));
            ExitCode::SUCCESS
        }
        Err(failure) => {
            eprintln!("uclens: {}", escape_controls(&failure.describe(messages)));
            ExitCode::FAILURE
        }
    }
}

/// ファイルの名前に入った文字で、端末の表示を書き換えたり、並びを入れ替えたりできないようにする。
fn escape_controls(text: &str) -> String {
    let needs_escape = |character: char| character.is_control() || changes_line_or_direction(character);
    text.chars()
        .map(|character| if needs_escape(character) { character.escape_default().to_string() } else { character.to_string() })
        .collect()
}

fn changes_line_or_direction(character: char) -> bool {
    matches!(character, '\u{61c}' | '\u{200e}' | '\u{200f}' | '\u{2028}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
}

fn main() -> ExitCode {
    let arguments: Vec<_> = std::env::args_os().skip(1).collect();
    if let [option, rest @ ..] = &arguments[..]
        && option == "--export"
    {
        return export_from_command_line(rest);
    }
    run_app(arguments.first().map(PathBuf::from));
    ExitCode::SUCCESS
}

/// path は、.app を通さずに起動したとき（開発時）の引数。
fn run_app(path: Option<PathBuf>) {
    let messages = Messages::for_app();
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState { session: Mutex::new(Session::NothingOpened), messages })
        .menu(|app| menu::build(app, messages))
        .on_menu_event(|app, event| {
            if menu::is_export(&event) {
                export_html(app.clone());
            }
        })
        .invoke_handler(tauri::generate_handler![load_workspace, export_html, display_language])
        .setup(move |app| {
            #[cfg(target_os = "macos")]
            swipe::forward_to_screen(app.handle());
            if let Some(path) = path {
                open_root(app.handle(), &path);
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("UC Lens を起動できません");

    app.run(|app, event| {
        // open コマンドや Finder から渡されたパス。起動済みのときも、同じアプリにここから届く
        if let RunEvent::Opened { urls } = event
            && let Some(path) = urls.iter().find_map(|url| url.to_file_path().ok())
        {
            open_root(app, &path);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 端末に出す文章では_制御文字と_改行や文字の向きを変える文字だけを_見える書き方に変える() {
        assert_eq!(escape_controls("UC\u{1b}[2K\r偽の表示\n\u{7f}\u{9b}.md"), r"UC\u{1b}[2K\r偽の表示\n\u{7f}\u{9b}.md");
        assert_eq!(
            escape_controls("\u{61c}\u{200e}\u{200f}\u{2028}\u{2029}\u{202a}\u{202e}\u{2066}\u{2069}"),
            r"\u{61c}\u{200e}\u{200f}\u{2028}\u{2029}\u{202a}\u{202e}\u{2066}\u{2069}"
        );
        assert_eq!(
            escape_controls("家族👨\u{200d}👩\u{2027}\u{202f}\u{2065}\u{206a}.md"),
            "家族👨\u{200d}👩\u{2027}\u{202f}\u{2065}\u{206a}.md"
        );
        assert_eq!(escape_controls(r#"下書き/It's "が" \u{1b}.md"#), r#"下書き/It's "が" \u{1b}.md"#);
    }
}
