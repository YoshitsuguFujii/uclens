mod session;
mod watch;
mod workspace;

use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, RunEvent, State};

use session::Session;
use workspace::Snapshot;

const SOURCE_EVENT: &str = "source-event";

struct AppState(Mutex<Session>);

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
    let root = match &*state.0.lock().unwrap() {
        Session::NothingOpened => return LoadResult::NothingOpened,
        Session::Failed(message) => return LoadResult::Failed { opened_path: None, message: message.clone() },
        Session::Opened { root, .. } => root.clone(),
    };
    let opened_path = root.opened_path().to_string_lossy().into_owned();
    match root.load() {
        Ok(snapshot) => LoadResult::Loaded { opened_path, snapshot },
        Err(message) => LoadResult::Failed { opened_path: Some(opened_path), message },
    }
}

fn open_root(app: &AppHandle, path: &Path) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    let handle = app.clone();
    let opened = Session::open(path, move || {
        let _ = handle.emit(SOURCE_EVENT, SourceEvent::Changed);
    });
    let event = match app.state::<AppState>().0.lock().unwrap().switch_to(opened) {
        Ok(()) => SourceEvent::Changed,
        Err(message) => SourceEvent::OpenFailed { message },
    };
    let _ = app.emit(SOURCE_EVENT, event);
}

fn main() {
    let app = tauri::Builder::default()
        .manage(AppState(Mutex::new(Session::NothingOpened)))
        .invoke_handler(tauri::generate_handler![load_workspace])
        .setup(|app| {
            // .app を通さずに起動したとき（開発時）の引数
            if let Some(path) = std::env::args_os().nth(1).map(PathBuf::from) {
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
