use std::path::Path;

use tauri::menu::{AboutMetadata, HELP_SUBMENU_ID, Menu, MenuEvent, MenuItem, PredefinedMenuItem, Submenu, WINDOW_SUBMENU_ID};
use tauri::{AppHandle, Manager, Wry};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

use crate::export;
use crate::failure::Failure;
use crate::messages::Messages;
use crate::workspace::Root;
use crate::{MAIN_WINDOW, escape_controls};

const EXPORT_HTML: &str = "export-html";

/// ファイルに書き出しの項目を足すほかは、並びと役割は Tauri の `Menu::default` と同じ。既定の名前は、起動のしかたで変わるアプリの名前を含むので、
/// 作ってから名前を見分けて訳すのではなく、訳した名前で作る。
pub fn build(app: &AppHandle, messages: &Messages) -> tauri::Result<Menu<Wry>> {
    let names = &messages.menu;
    let separator = || PredefinedMenuItem::separator(app);
    let about = AboutMetadata {
        name: Some(app.package_info().name.clone()),
        version: Some(app.package_info().version.to_string()),
        copyright: app.config().bundle.copyright.clone(),
        ..Default::default()
    };
    Menu::with_items(
        app,
        &[
            &Submenu::with_items(
                app,
                &app.package_info().name,
                true,
                &[
                    &PredefinedMenuItem::about(app, Some(names.about), Some(about))?,
                    &separator()?,
                    &PredefinedMenuItem::services(app, Some(names.services))?,
                    &separator()?,
                    &PredefinedMenuItem::hide(app, Some(names.hide))?,
                    &PredefinedMenuItem::hide_others(app, Some(names.hide_others))?,
                    &separator()?,
                    &PredefinedMenuItem::quit(app, Some(names.quit))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                names.file,
                true,
                &[
                    // キーは、上の帯のボタンの説明にも出る。変えるときは TopBar.tsx も変える
                    &MenuItem::with_id(app, EXPORT_HTML, names.export, true, Some("Cmd+Shift+E"))?,
                    &separator()?,
                    &PredefinedMenuItem::close_window(app, Some(names.close_window))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                names.edit,
                true,
                &[
                    &PredefinedMenuItem::undo(app, Some(names.undo))?,
                    &PredefinedMenuItem::redo(app, Some(names.redo))?,
                    &separator()?,
                    &PredefinedMenuItem::cut(app, Some(names.cut))?,
                    &PredefinedMenuItem::copy(app, Some(names.copy))?,
                    &PredefinedMenuItem::paste(app, Some(names.paste))?,
                    &PredefinedMenuItem::select_all(app, Some(names.select_all))?,
                ],
            )?,
            &Submenu::with_items(app, names.view, true, &[&PredefinedMenuItem::fullscreen(app, Some(names.full_screen))?])?,
            &Submenu::with_id_and_items(
                app,
                WINDOW_SUBMENU_ID,
                names.window,
                true,
                &[
                    &PredefinedMenuItem::minimize(app, Some(names.minimize))?,
                    &PredefinedMenuItem::maximize(app, Some(names.zoom))?,
                    &separator()?,
                    &PredefinedMenuItem::close_window(app, Some(names.close_window))?,
                ],
            )?,
            &Submenu::with_id_and_items(app, HELP_SUBMENU_ID, names.help, true, &[])?,
        ],
    )
}

pub fn is_export(event: &MenuEvent) -> bool {
    event.id() == EXPORT_HTML
}

/// 保存先を選ばせて書き出す。保存先のパスを画面から受け取らないように、ダイアログもここで出す。
pub fn export_html(app: &AppHandle, messages: &'static Messages, opened: Result<Root, Failure>) {
    let root = match opened {
        Ok(root) => root,
        Err(failure) => return show_failure(app, messages, &failure),
    };
    let handle = app.clone();
    app.dialog().file().set_file_name(default_file_name(&root)).add_filter("HTML", &["html"]).save_file(move |chosen| {
        let Some(chosen) = chosen else { return };
        let written = chosen
            .into_path()
            .map_err(|error| Failure::UnusableOutput(error.to_string()))
            .and_then(|output| export::write_html(&root, &output));
        match written.map(|omitted| omission_message(&omitted.notices(messages), messages)) {
            Ok(None) => {}
            Ok(Some(message)) => {
                show_message(&handle, messages.exported_with_omissions, message, MessageDialogKind::Warning);
            }
            Err(failure) => show_failure(&handle, messages, &failure),
        }
    });
}

/// ディレクトリの名前は使わない。ファイルの名前から、共有していない名前が渡る。
fn default_file_name(root: &Root) -> String {
    let name = match root {
        Root::Directory(_) => None,
        Root::File { name, .. } => Path::new(name).file_stem(),
    };
    format!("{}.html", name.unwrap_or("use-cases".as_ref()).to_string_lossy())
}

/// ダイアログはスクロールできないので、多いときは残りの件数だけを出す。
fn omission_message(notices: &[String], messages: &Messages) -> Option<String> {
    let (shown, rest) = notices.split_at(notices.len().min(10));
    let mut message = shown.iter().map(|notice| escape_controls(notice)).collect::<Vec<_>>().join("\n");
    if !rest.is_empty() {
        message += &format!("\n{}", (messages.and_more)(rest.len()));
    }
    (!message.is_empty()).then_some(message)
}

fn show_failure(app: &AppHandle, messages: &Messages, failure: &Failure) {
    show_message(app, messages.export_failed, failure.describe(messages), MessageDialogKind::Error);
}

fn show_message(app: &AppHandle, title: &str, message: String, kind: MessageDialogKind) {
    let mut dialog = app.dialog().message(message).title(title).kind(kind);
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        dialog = dialog.parent(&window);
    }
    dialog.show(|_| {});
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::messages::{EN, JA};
    use std::fs;
    use tempfile::TempDir;

    #[test]
    fn 入らなかったものの知らせは_10_件までを並べ_残りは件数だけを出す() {
        let notices: Vec<String> = (1..=12).map(|number| format!("{number}.md")).collect();

        assert_eq!(omission_message(&[], &JA), None);
        assert_eq!(omission_message(&notices[..2], &JA).unwrap(), "1.md\n2.md");
        assert_eq!(omission_message(&notices[..10], &JA).unwrap(), notices[..10].join("\n"));
        assert_eq!(omission_message(&notices, &JA).unwrap(), format!("{}\nほか 2 件", notices[..10].join("\n")));
        assert_eq!(omission_message(&notices, &EN).unwrap(), format!("{}\nand 2 more", notices[..10].join("\n")));
    }

    #[test]
    fn 入らなかったものの知らせでは_ファイルの名前に入った改行を_見える書き方に変える() {
        assert_eq!(omission_message(&["a\n偽の行.md".to_owned()], &JA).unwrap(), r"a\n偽の行.md");
    }

    #[test]
    fn 書き出すファイルの名前の候補は_文書を_1_つ開いていればその名前から作り_ディレクトリなら決まった名前にする() {
        let temporary = TempDir::new().unwrap();
        fs::write(temporary.path().join("UC-001.予約.md"), "本文").unwrap();
        let default_name = |path: &Path| default_file_name(&Root::open(path).unwrap());

        assert_eq!(default_name(temporary.path()), "use-cases.html");
        assert_eq!(default_name(&temporary.path().join("UC-001.予約.md")), "UC-001.予約.html");
    }
}
