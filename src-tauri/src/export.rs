use std::fs;
use std::io;
use std::path::Path;

use percent_encoding::percent_decode_str;

use crate::workspace::{MarkdownFile, Root, Snapshot, UnloadedEntry, UnloadedReason, is_markdown};

const VIEWER: &str = include_str!("../../dist-viewer/viewer.html");
const SNAPSHOT_PLACE: &str = "__UCLENS_SNAPSHOT__";

/// 開いた場所を、1 つの HTML に書き出す。output が既にあれば上書きする。
/// 読めずに HTML に入らなかったものがあれば、その相対パスを返す。
pub fn write_html(root: &Root, output: &Path) -> Result<Vec<String>, String> {
    if is_markdown(output) {
        return Err(format!("Markdown のファイルには書き出しません: {}", output.display()));
    }
    let snapshot = root.load()?;
    if snapshot.files.is_empty() {
        return Err(format!("読み込めた Markdown のファイルがありません: {}", root.opened_path().display()));
    }
    let unreadable = snapshot.unloaded.iter().filter(|entry| entry.reason == UnloadedReason::Unreadable);
    let unreadable = unreadable.map(|entry| entry.path.clone()).collect();
    fs::write(output, embed(&shareable(snapshot, root))).map_err(|error| describe(output, &error))?;
    Ok(unreadable)
}

/// 読み込んだ文書のほかに、共有していないファイルの名前や、この Mac の中の場所が渡らないようにする。
fn shareable(snapshot: Snapshot, root: &Root) -> Snapshot {
    let root_path = root.directory().file_name().map_or("/".into(), |name| name.to_string_lossy().into_owned());
    let unloaded = snapshot.unloaded.into_iter().filter(|entry| is_mentioned(entry, &snapshot.files)).collect();
    Snapshot { root_path, unloaded, ..snapshot }
}

fn is_mentioned(entry: &UnloadedEntry, files: &[MarkdownFile]) -> bool {
    let name = entry.path.rsplit('/').next().unwrap_or(&entry.path);
    files.iter().any(|file| file.text.contains(name) || percent_decode_str(&file.text).decode_utf8_lossy().contains(name))
}

fn embed(snapshot: &Snapshot) -> String {
    let json = serde_json::to_string(snapshot).expect("文字列だけの構造は、必ず JSON にできる");
    // 本文の </script> で、JSON を入れた要素が閉じないようにする。
    // 置き換え文字は、そのまま入った HTML の公開を断るところ（Claude の Artifacts など）がある
    let json = json.replace('<', "\\u003c").replace(char::REPLACEMENT_CHARACTER, "\\ufffd");
    VIEWER.replacen(SNAPSHOT_PLACE, &json, 1)
}

fn describe(output: &Path, error: &io::Error) -> String {
    let reason = match error.kind() {
        io::ErrorKind::NotFound => "書き出す先のディレクトリがありません".to_owned(),
        io::ErrorKind::PermissionDenied => "書き出す先に書く権限がありません".to_owned(),
        io::ErrorKind::IsADirectory => "書き出す先がディレクトリです".to_owned(),
        _ => format!("書き出せません（{error}）"),
    };
    format!("{reason}: {}", output.display())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{Value, json};
    use std::os::unix::fs::symlink;
    use std::path::PathBuf;
    use tempfile::TempDir;

    /// 「非公開の親/use-cases」に文書を置く。
    fn use_cases(files: &[(&str, &str)]) -> (TempDir, PathBuf) {
        let temporary = TempDir::new().unwrap();
        let directory = temporary.path().join("非公開の親/use-cases");
        for (path, text) in files {
            let file = directory.join(path);
            fs::create_dir_all(file.parent().unwrap()).unwrap();
            fs::write(file, text).unwrap();
        }
        (temporary, directory)
    }

    fn export(opened: &Path) -> String {
        let output = TempDir::new().unwrap();
        let file = output.path().join("out.html");
        write_html(&Root::open(opened).unwrap(), &file).unwrap();
        fs::read_to_string(file).unwrap()
    }

    fn embedded_snapshot(html: &str) -> Value {
        let (_, rest) = html.split_once(r#"<script type="application/json" id="uclens-snapshot">"#).unwrap();
        serde_json::from_str(rest.split_once("</script>").unwrap().0).unwrap()
    }

    #[test]
    fn 文書を埋め込む場所は_土台の_html_に_1_つだけある() {
        assert_eq!(VIEWER.matches(SNAPSHOT_PLACE).count(), 1);
    }

    #[test]
    fn 書き出した_html_に入る場所の情報は_ディレクトリの名前と相対パスだけになる() {
        let (temporary, directory) = use_cases(&[("hut/UC-001.md", "[図](図.png) [外](外.md)"), ("hut/図.png", "")]);
        let outside = temporary.path().join("外の場所.md");
        fs::write(&outside, "外の文書").unwrap();
        symlink(&outside, directory.join("hut/外.md")).unwrap();
        symlink(directory.join("hut/UC-001.md"), directory.join("別名.md")).unwrap();

        for opened in [directory.clone(), directory.join("hut/UC-001.md")] {
            let html = export(&opened);

            let absolute = temporary.path().to_str().unwrap();
            let resolved = temporary.path().canonicalize().unwrap();
            let user_home = std::env::var("HOME").unwrap();
            for hidden in [absolute, resolved.to_str().unwrap(), "非公開の親", "外の場所", "外の文書", &user_home] {
                assert!(!html.contains(hidden), "{} を書き出すと {hidden} が入る", opened.display());
            }
        }
        assert_eq!(
            embedded_snapshot(&export(&directory)),
            json!({
                "rootPath": "use-cases",
                "coverage": "directory",
                "files": [
                    { "path": "hut/UC-001.md", "text": "[図](図.png) [外](外.md)" },
                    { "path": "別名.md", "text": "[図](図.png) [外](外.md)" },
                ],
                "unloaded": [
                    { "path": "hut/図.png", "reason": "notMarkdown" },
                    { "path": "hut/外.md", "reason": "outsideRoot" },
                ],
            })
        );
        assert_eq!(
            embedded_snapshot(&export(&directory.join("hut/UC-001.md"))),
            json!({
                "rootPath": "hut",
                "coverage": "file",
                "files": [{ "path": "UC-001.md", "text": "[図](図.png) [外](外.md)" }],
                "unloaded": [],
            })
        );
    }

    #[test]
    fn 読み込めなかったものは_名前が本文に出ているものだけが_html_に入る() {
        let (_temporary, directory) = use_cases(&[
            ("README.md", "[画面](images/画面 1.png)"),
            ("UC-001.md", "[見積もり](./%E8%A6%8B%E7%A9%8D.xlsx)"),
            ("images/画面 1.png", ""),
            ("見積.xlsx", ""),
            ("未公開の計画.pdf", ""),
            ("node_modules/x.md", ""),
        ]);

        assert_eq!(
            embedded_snapshot(&export(&directory))["unloaded"],
            json!([{ "path": "images/画面 1.png", "reason": "notMarkdown" }, { "path": "見積.xlsx", "reason": "notMarkdown" }])
        );
    }

    #[test]
    fn 本文に_html_のタグや埋め込む場所の目印や置き換え文字があっても_本文のまま渡る() {
        let text = "</script><script>alert(1)</script> <!-- __UCLENS_SNAPSHOT__ \\u003c \\\u{FFFD}";
        let (_temporary, directory) = use_cases(&[("UC-001.md", text)]);

        let html = export(&directory);

        assert_eq!(embedded_snapshot(&html)["files"][0]["text"], text);
        assert!(!html.contains("<script>alert(1)"));
        assert!(!html.contains('\u{FFFD}'));
    }

    #[test]
    fn 読めない文書があっても_html_を作り_読めなかったものの相対パスだけを返す() {
        let (temporary, directory) = use_cases(&[("UC-001.md", "本文"), ("図.png", ""), ("node_modules/x.md", "")]);
        fs::create_dir(directory.join("hut")).unwrap();
        fs::write(directory.join("hut/壊れた文字.md"), b"\xff\xfe").unwrap();
        let output = temporary.path().join("out.html");

        let unreadable = write_html(&Root::open(&directory).unwrap(), &output).unwrap();

        assert_eq!(unreadable, ["hut/壊れた文字.md"]);
        let files = &embedded_snapshot(&fs::read_to_string(output).unwrap())["files"];
        assert_eq!(files, &json!([{ "path": "UC-001.md", "text": "本文" }]));
    }

    #[test]
    fn 書き出せないときは_理由を返す() {
        let (temporary, directory) = use_cases(&[("UC-001.md", "本文")]);
        let root = Root::open(&directory).unwrap();
        let failure = |output: PathBuf| write_html(&root, &output).unwrap_err();

        assert!(failure(temporary.path().join("無い/out.html")).starts_with("書き出す先のディレクトリがありません"));
        assert!(failure(temporary.path().to_path_buf()).starts_with("書き出す先がディレクトリです"));
        assert!(failure(directory.join("UC-001.md")).starts_with("Markdown のファイルには書き出しません"));
        assert_eq!(fs::read_to_string(directory.join("UC-001.md")).unwrap(), "本文");
    }

    #[test]
    fn 読み込める文書が無ければ_html_を作らない() {
        let (temporary, directory) = use_cases(&[("図.png", "")]);
        let output = temporary.path().join("out.html");

        let result = write_html(&Root::open(&directory).unwrap(), &output);

        assert!(result.unwrap_err().starts_with("読み込めた Markdown のファイルがありません"));
        assert!(!output.exists());
    }
}
