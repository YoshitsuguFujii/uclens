use tauri::menu::{Menu, MenuEvent, MenuItem, MenuItemKind, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Manager, Wry};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

use crate::MAIN_WINDOW;
use crate::export;
use crate::workspace::Root;

const EXPORT_HTML: &str = "export-html";

pub fn build(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let menu = Menu::default(app)?;
    let export = MenuItem::with_id(app, EXPORT_HTML, "HTML として書き出す…", true, Some("Cmd+Shift+E"))?;
    match file_submenu(&menu)? {
        Some(submenu) => {
            submenu.set_text("ファイル")?;
            submenu.prepend_items(&[&export, &PredefinedMenuItem::separator(app)?])?;
        }
        // 書き出しの入口はこのメニューだけなので、既定のメニューの見出しが変わっても出す
        None => menu.insert(&Submenu::with_items(app, "ファイル", true, &[&export])?, 1)?,
    }
    Ok(menu)
}

fn file_submenu(menu: &Menu<Wry>) -> tauri::Result<Option<Submenu<Wry>>> {
    for item in menu.items()? {
        if let MenuItemKind::Submenu(submenu) = item
            && submenu.text()? == "File"
        {
            return Ok(Some(submenu));
        }
    }
    Ok(None)
}

pub fn is_export(event: &MenuEvent) -> bool {
    event.id() == EXPORT_HTML
}

/// 保存先を選ばせて書き出す。保存先のパスを画面から受け取らないように、ダイアログもここで出す。
pub fn export_html(app: &AppHandle, opened: Result<Root, String>) {
    let root = match opened {
        Ok(root) => root,
        Err(message) => return show_failure(app, message),
    };
    let handle = app.clone();
    app.dialog().file().set_file_name(default_file_name(&root)).add_filter("HTML", &["html"]).save_file(move |chosen| {
        let Some(chosen) = chosen else { return };
        let written = chosen.into_path().map_err(|error| error.to_string()).and_then(|output| export::write_html(&root, &output));
        if let Err(message) = written {
            show_failure(&handle, message);
        }
    });
}

fn default_file_name(root: &Root) -> String {
    let name = match root {
        Root::Directory(directory) => directory.file_name(),
        Root::File { file, .. } => file.file_stem(),
    };
    format!("{}.html", name.unwrap_or("uclens".as_ref()).to_string_lossy())
}

fn show_failure(app: &AppHandle, message: String) {
    let mut dialog = app.dialog().message(message).title("HTML に書き出せませんでした").kind(MessageDialogKind::Error);
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        dialog = dialog.parent(&window);
    }
    dialog.show(|_| {});
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[test]
    fn 書き出すファイルの名前の候補は_開いたディレクトリかファイルの名前から作る() {
        let directory = PathBuf::from("/work/use-cases.v2");
        let file = directory.join("UC-001.予約.md");

        assert_eq!(default_file_name(&Root::Directory(directory.clone())), "use-cases.v2.html");
        assert_eq!(default_file_name(&Root::File { directory, file }), "UC-001.予約.html");
        assert_eq!(default_file_name(&Root::Directory(PathBuf::from("/"))), "uclens.html");
    }
}
