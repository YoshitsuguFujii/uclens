use std::fs::{self, File};
use std::io::{self, Write};
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::failure::{Failure, WriteFailure};
use crate::messages::Messages;
use crate::workspace::{Root, Snapshot, UnloadedEntry, UnloadedReason, is_document, is_markdown, is_skipped_directory};

const VIEWER: &str = include_str!("../../dist-viewer/viewer.html");
const SNAPSHOT_PLACE: &str = "__UCLENS_SNAPSHOT__";

/// HTML に入らなかった Markdown とディレクトリの、開いた場所からの相対パス。種類を確かめられなかったものも入る。
#[derive(Debug, PartialEq)]
pub struct Omitted {
    pub unreadable: Vec<String>,
    pub outside_root: Vec<String>,
}

impl Omitted {
    /// アプリのダイアログは途中で切るので、サイドバーに出ない outside_root を先に並べる。
    pub fn notices(&self, messages: &Messages) -> Vec<String> {
        let unreadable = self.unreadable.iter().map(|path| (messages.with_location)(messages.omitted_as_unreadable, path));
        let outside_root = self.outside_root.iter().map(|path| (messages.with_location)(messages.omitted_as_outside_root, path));
        outside_root.chain(unreadable).collect()
    }
}

/// 開いた場所を、1 つの HTML に書き出す。output が既にあれば置き換える。
pub fn write_html(root: &Root, output: &Path) -> Result<Omitted, Failure> {
    if is_markdown(output) {
        return Err(Failure::MarkdownNotOverwritten(output.to_path_buf()));
    }
    let snapshot = root.load()?;
    if snapshot.files.is_empty() {
        return Err(Failure::NothingToExport(root.opened_path().to_path_buf()));
    }
    let omitted = omitted(&snapshot.unloaded, root);
    replace_file(output, &embed(&shareable(snapshot, root)))
        .map_err(|error| Failure::Unwritable(output.to_path_buf(), WriteFailure::from(error)))?;
    Ok(omitted)
}

fn omitted(unloaded: &[UnloadedEntry], root: &Root) -> Omitted {
    let paths =
        |reason: UnloadedReason| unloaded.iter().filter(move |entry| entry.reason == reason).map(|entry| entry.path.clone());
    let would_be_read = |path: &String| {
        let relative = Path::new(path);
        is_document(relative) || (!is_skipped_directory(relative) && root.directory().join(relative).is_dir())
    };
    Omitted {
        unreadable: paths(UnloadedReason::Unreadable).collect(),
        outside_root: paths(UnloadedReason::OutsideRoot).filter(would_be_read).collect(),
    }
}

/// 読み込んだ文書のほかに、共有していないファイルの名前や、この Mac の中の場所が渡らないようにする。
fn shareable(snapshot: Snapshot, root: &Root) -> Snapshot {
    // 項目を足したときに、渡してよいかを決めるまでコンパイルが通らないように、「..」でまとめない
    let Snapshot { root_path: _, coverage, mut files, unloaded: _ } = snapshot;
    if let (Root::File { name, .. }, [opened]) = (root, &mut files[..]) {
        opened.path.clone_from(name);
    }
    Snapshot { root_path: None, coverage, files, unloaded: Vec::new() }
}

fn embed(snapshot: &Snapshot) -> String {
    let json = serde_json::to_string(snapshot).expect("文字列だけの構造は、必ず JSON にできる");
    // 本文の </script> で、JSON を入れた要素が閉じないようにする。
    // 置き換え文字は、文字化けと見分けが付かないので、HTML にそのまま入れない
    let json = json.replace('<', "\\u003c").replace(char::REPLACEMENT_CHARACTER, "\\ufffd");
    VIEWER.replacen(SNAPSHOT_PLACE, &json, 1)
}

/// そのまま書くと、書き出す先が原本へのリンクのときに、原本を上書きする。別のファイルに書いてから、名前を付け替える。
fn replace_file(output: &Path, text: &str) -> io::Result<()> {
    if output.is_dir() {
        return Err(io::ErrorKind::IsADirectory.into());
    }
    let existing = fs::symlink_metadata(output).ok().filter(|metadata| metadata.is_file());
    // 強制終了で残ったファイルと、プロセスの番号が重なることがある
    let since_epoch = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default();
    let temporary = output.with_file_name(format!(".uclens-{}-{}.tmp", std::process::id(), since_epoch.as_nanos()));
    let mut file = File::create_new(&temporary)?;
    let result = existing
        .map_or(Ok(()), |metadata| file.set_permissions(metadata.permissions()))
        .and_then(|()| file.write_all(text.as_bytes()))
        .and_then(|()| fs::rename(&temporary, output));
    if result.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::messages::{EN, FR, JA, ZH_HANS};
    use serde_json::{Value, json};
    use std::os::unix::fs::{PermissionsExt, symlink};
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

    fn names_in(directory: &Path) -> Vec<String> {
        let mut names: Vec<_> =
            fs::read_dir(directory).unwrap().map(|entry| entry.unwrap().file_name().into_string().unwrap()).collect();
        names.sort();
        names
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
    fn 書き出した_html_に入る場所の情報は_読み込んだ文書の相対パスだけになる() {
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
            for hidden in [absolute, resolved.to_str().unwrap(), "非公開の親", "use-cases", "外の場所", "外の文書", &user_home]
            {
                assert!(!html.contains(hidden), "{} を書き出すと {hidden} が入る", opened.display());
            }
        }
        assert_eq!(
            embedded_snapshot(&export(&directory)),
            json!({
                "rootPath": null,
                "coverage": "directory",
                "files": [
                    { "path": "hut/UC-001.md", "text": "[図](図.png) [外](外.md)" },
                    { "path": "別名.md", "text": "[図](図.png) [外](外.md)" },
                ],
                "unloaded": [],
            })
        );
        assert_eq!(
            embedded_snapshot(&export(&directory.join("hut/UC-001.md"))),
            json!({
                "rootPath": null,
                "coverage": "file",
                "files": [{ "path": "UC-001.md", "text": "[図](図.png) [外](外.md)" }],
                "unloaded": [],
            })
        );
    }

    #[test]
    fn シンボリックリンクを開いて書き出しても_実体の名前は_html_に入らない() {
        let (temporary, directory) = use_cases(&[("買収計画X社/買収計画X社.md", "本文")]);
        let shared = temporary.path().join("shared");
        fs::create_dir(&shared).unwrap();
        symlink(directory.join("買収計画X社"), shared.join("docs")).unwrap();
        symlink(directory.join("買収計画X社/買収計画X社.md"), shared.join("予約.md")).unwrap();

        assert_eq!(embedded_snapshot(&export(&shared.join("docs")))["rootPath"], Value::Null);
        let html = export(&shared.join("予約.md"));
        assert_eq!(embedded_snapshot(&html)["files"][0]["path"], "予約.md");
        assert!(!html.contains("買収計画X社"));
    }

    #[test]
    fn 読み込んでいないものの名前は_本文に出ている名前と重なっても_html_に入らない() {
        let (_temporary, directory) = use_cases(&[
            ("UC-001.md", "[見積](images/a.png) [表](./%E8%A6%8B%E7%A9%8D.xlsx)"),
            ("images/a.png", ""),
            ("見積.xlsx", ""),
            ("買収計画X社/a.png", ""),
            ("a", ""),
            ("node_modules/x.md", ""),
        ]);
        fs::write(directory.join("買収計画X社/壊れた文字.md"), b"\xff\xfe").unwrap();

        let html = export(&directory);

        assert_eq!(embedded_snapshot(&html)["unloaded"], json!([]));
        assert!(!html.contains("買収計画X社"));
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
    fn 読めない文書があっても_html_を作り_その相対パスを返す() {
        let (temporary, directory) = use_cases(&[("UC-001.md", "本文"), ("図.png", ""), ("node_modules/x.md", "")]);
        fs::create_dir(directory.join("hut")).unwrap();
        fs::write(directory.join("hut/壊れた文字.md"), b"\xff\xfe").unwrap();
        let output = temporary.path().join("out.html");

        let omitted = write_html(&Root::open(&directory).unwrap(), &output).unwrap();

        assert_eq!(omitted, Omitted { unreadable: vec!["hut/壊れた文字.md".to_owned()], outside_root: vec![] });
        let files = &embedded_snapshot(&fs::read_to_string(output).unwrap())["files"];
        assert_eq!(files, &json!([{ "path": "UC-001.md", "text": "本文" }]));
    }

    #[test]
    fn 場所の外を指すリンクは_markdown_とディレクトリだけを返し_名前も中身も_html_に入れない() {
        let (temporary, directory) = use_cases(&[("hut/UC-001.md", "本文")]);
        let outside = temporary.path().join("外");
        fs::create_dir(&outside).unwrap();
        for name in ["文書.md", "図.png"] {
            fs::write(outside.join(name), "外の中身").unwrap();
        }
        for (target, link) in
            [("文書.md", "hut/共有.md"), ("", "共有の場所"), ("図.png", "図.png"), ("", "node_modules"), ("", ".cache")]
        {
            symlink(outside.join(target), directory.join(link)).unwrap();
        }
        let output = temporary.path().join("out.html");

        let omitted = write_html(&Root::open(&directory).unwrap(), &output).unwrap();

        let outside_root = vec!["hut/共有.md".to_owned(), "共有の場所".to_owned()];
        assert_eq!(omitted, Omitted { unreadable: vec![], outside_root });
        let html = fs::read_to_string(output).unwrap();
        assert!(!html.contains("外の中身") && !html.contains("共有"));
    }

    #[test]
    fn 知らせは_場所の外を指すリンクを先に並べる() {
        let omitted = Omitted { unreadable: vec!["壊れた.md".to_owned()], outside_root: vec!["共有.md".to_owned()] };

        assert_eq!(
            omitted.notices(&JA),
            [
                "開いた場所の外を指すリンクのため、HTML に入っていません: 共有.md",
                "読めなかったため、HTML に入っていません: 壊れた.md"
            ]
        );
        assert_eq!(
            omitted.notices(&EN),
            [
                "Not included in the HTML because it links outside the open location: 共有.md",
                "Not included in the HTML because it could not be read: 壊れた.md"
            ]
        );
    }

    #[test]
    fn 知らせは_フランス語と中国語では_理由と場所を_その言語の句読点でつなぐ() {
        let omitted = Omitted { unreadable: vec!["a.md".to_owned()], outside_root: vec!["b.md".to_owned()] };

        assert_eq!(
            omitted.notices(&FR),
            [
                "Non inclus dans le HTML, car le lien mène en dehors de l’emplacement ouvert\u{a0}: b.md",
                "Non inclus dans le HTML, car la lecture a échoué\u{a0}: a.md"
            ]
        );
        assert_eq!(
            omitted.notices(&ZH_HANS),
            ["链接指向打开的位置之外，因此未收录在HTML中：b.md", "无法读取，因此未收录在HTML中：a.md"]
        );
    }

    #[test]
    fn 書き出せないときは_理由を返す() {
        let (temporary, directory) = use_cases(&[("UC-001.md", "本文")]);
        let root = Root::open(&directory).unwrap();
        let failure = |output: PathBuf| write_html(&root, &output).unwrap_err();

        let unwritable = |path: &Path, reason| Failure::Unwritable(path.to_path_buf(), reason);
        let without_directory = temporary.path().join("無い/out.html");
        assert_eq!(failure(without_directory.clone()), unwritable(&without_directory, WriteFailure::NoDirectory));
        assert_eq!(failure(temporary.path().to_path_buf()), unwritable(temporary.path(), WriteFailure::IsDirectory));
        assert_eq!(failure(directory.join("UC-001.md")), Failure::MarkdownNotOverwritten(directory.join("UC-001.md")));
        let link = temporary.path().join("link.html");
        symlink(&directory, &link).unwrap();
        assert_eq!(failure(link.clone()), unwritable(&link, WriteFailure::IsDirectory));
        assert!(link.is_symlink());
        assert_eq!(fs::read_to_string(directory.join("UC-001.md")).unwrap(), "本文");
    }

    #[test]
    fn 書き出す先が原本へのリンクなら_原本を変えずに_リンクを_html_のファイルに置き換える() {
        let (temporary, directory) = use_cases(&[("UC-001.md", "本文")]);
        let original = directory.join("UC-001.md");
        let outputs = temporary.path().join("書き出す先");
        fs::create_dir(&outputs).unwrap();
        symlink(&original, outputs.join("symbolic.html")).unwrap();
        fs::hard_link(&original, outputs.join("hard.html")).unwrap();

        for name in ["symbolic.html", "hard.html"] {
            write_html(&Root::open(&directory).unwrap(), &outputs.join(name)).unwrap();

            assert_eq!(fs::read_to_string(&original).unwrap(), "本文", "{name} に書き出すと、原本が変わる");
            assert!(outputs.join(name).symlink_metadata().unwrap().is_file());
            assert!(fs::read_to_string(outputs.join(name)).unwrap().starts_with("<!doctype html>"));
        }
        assert_eq!(names_in(&outputs), ["hard.html", "symbolic.html"]);
    }

    #[test]
    fn 書き出す先のファイルがロックされていれば_書きかけのファイルを残さずに_理由を返す() {
        let (temporary, directory) = use_cases(&[("UC-001.md", "本文")]);
        let outputs = temporary.path().join("書き出す先");
        fs::create_dir(&outputs).unwrap();
        let locked = outputs.join("locked.html");
        fs::write(&locked, "前の HTML").unwrap();
        let set_flag =
            |flag: &str| assert!(std::process::Command::new("chflags").arg(flag).arg(&locked).status().unwrap().success());

        set_flag("uchg");
        let result = write_html(&Root::open(&directory).unwrap(), &locked);
        set_flag("nouchg");

        assert_eq!(result.unwrap_err(), Failure::Unwritable(locked.clone(), WriteFailure::NoPermission));
        assert_eq!(fs::read_to_string(&locked).unwrap(), "前の HTML");
        assert_eq!(names_in(&outputs), ["locked.html"]);
    }

    #[test]
    fn 書き出したファイルの権限は_前の_html_があればそれを引き継ぎ_無いかリンクなら_普通に作ったファイルと同じになる() {
        let (temporary, directory) = use_cases(&[("UC-001.md", "本文")]);
        let at = |name: &str| temporary.path().join(name);
        fs::write(at("ordinary.html"), "").unwrap();
        fs::write(at("private.html"), "前の HTML").unwrap();
        fs::set_permissions(at("private.html"), fs::Permissions::from_mode(0o600)).unwrap();
        fs::write(at("link-target.html"), "").unwrap();
        fs::set_permissions(at("link-target.html"), fs::Permissions::from_mode(0o600)).unwrap();
        symlink(at("link-target.html"), at("link.html")).unwrap();
        let mode = |name: &str| at(name).metadata().unwrap().permissions().mode() & 0o777;

        for name in ["new.html", "private.html", "link.html"] {
            write_html(&Root::open(&directory).unwrap(), &at(name)).unwrap();
        }

        assert_eq!(mode("private.html"), 0o600);
        assert_eq!(mode("new.html"), mode("ordinary.html"));
        assert_eq!(mode("link.html"), mode("ordinary.html"));
    }

    #[test]
    fn 読み込める文書が無ければ_html_を作らない() {
        let (temporary, directory) = use_cases(&[("図.png", "")]);
        let output = temporary.path().join("out.html");

        let result = write_html(&Root::open(&directory).unwrap(), &output);

        assert_eq!(result.unwrap_err(), Failure::NothingToExport(directory.canonicalize().unwrap()));
        assert!(!output.exists());
    }
}
