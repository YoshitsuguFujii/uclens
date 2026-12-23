use std::path::Path;

use tauri::menu::{Menu, MenuEvent, MenuItem, MenuItemKind, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Manager, Wry};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

use crate::export;
use crate::workspace::Root;
use crate::{MAIN_WINDOW, escape_controls};

const EXPORT_HTML: &str = "export-html";

pub fn build(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let menu = Menu::default(app)?;
    // 名前とキーは、上の帯のボタンの説明にも出る。変えるときは TopBar.tsx も変える
    let export = MenuItem::with_id(app, EXPORT_HTML, "HTML として書き出す…", true, Some("Cmd+Shift+E"))?;
    match file_submenu(&menu)? {
        Some(submenu) => {
            submenu.set_text("ファイル")?;
            submenu.prepend_items(&[&export, &PredefinedMenuItem::separator(app)?])?;
        }
        // 書き出しのキーはこの項目が受けるので、既定のメニューの見出しが変わっても出す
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
        match written.map(|omitted| omission_message(&omitted.notices())) {
            Ok(None) => {}
            Ok(Some(message)) => {
                show_message(&handle, "書き出しましたが、HTML に入っていないものがあります", message, MessageDialogKind::Warning);
            }
            Err(message) => show_failure(&handle, message),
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
fn omission_message(notices: &[String]) -> Option<String> {
    let (shown, rest) = notices.split_at(notices.len().min(10));
    let mut message = shown.iter().map(|notice| escape_controls(notice)).collect::<Vec<_>>().join("\n");
    if !rest.is_empty() {
        message += &format!("\nほか {} 件", rest.len());
    }
    (!message.is_empty()).then_some(message)
}

fn show_failure(app: &AppHandle, message: String) {
    show_message(app, "HTML に書き出せませんでした", message, MessageDialogKind::Error);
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
    use std::fs;
    use tempfile::TempDir;

    #[test]
    fn 入らなかったものの知らせは_10_件までを並べ_残りは件数だけを出す() {
        let notices: Vec<String> = (1..=12).map(|number| format!("{number}.md")).collect();

        assert_eq!(omission_message(&[]), None);
        assert_eq!(omission_message(&notices[..2]).unwrap(), "1.md\n2.md");
        assert_eq!(omission_message(&notices[..10]).unwrap(), notices[..10].join("\n"));
        assert_eq!(omission_message(&notices).unwrap(), format!("{}\nほか 2 件", notices[..10].join("\n")));
    }

    #[test]
    fn 入らなかったものの知らせでは_ファイルの名前に入った改行を_見える書き方に変える() {
        assert_eq!(omission_message(&["a\n偽の行.md".to_owned()]).unwrap(), r"a\n偽の行.md");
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
