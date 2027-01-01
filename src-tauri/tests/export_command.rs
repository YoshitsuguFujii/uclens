use std::fs;
use std::os::unix::fs::symlink;
use std::path::Path;
use std::process::Command;

use tempfile::TempDir;

struct Finished {
    code: Option<i32>,
    stdout: String,
    stderr: String,
}

fn export(directory: &Path, arguments: &[&str]) -> Finished {
    export_in("ja_JP.UTF-8", directory, arguments)
}

fn export_in(locale: &str, directory: &Path, arguments: &[&str]) -> Finished {
    let output = Command::new(env!("CARGO_BIN_EXE_uclens"))
        .arg("--export")
        .args(arguments)
        .current_dir(directory)
        .env("LC_ALL", locale)
        .output()
        .unwrap();
    Finished {
        code: output.status.code(),
        stdout: String::from_utf8(output.stdout).unwrap(),
        stderr: String::from_utf8(output.stderr).unwrap(),
    }
}

fn hut() -> TempDir {
    let work = TempDir::new().unwrap();
    fs::create_dir(work.path().join("hut")).unwrap();
    fs::write(work.path().join("hut/UC-001.md"), "# UC-001: 小屋を開ける").unwrap();
    work
}

#[test]
fn 書き出せたら_書いたパスだけを標準出力に出して_0_で終わる() {
    let work = hut();

    let Finished { code, stdout, stderr } = export(work.path(), &["hut", "out.html"]);

    assert_eq!((code, stdout.as_str(), stderr.as_str()), (Some(0), "out.html\n", ""));
    assert!(fs::read_to_string(work.path().join("out.html")).unwrap().contains(r##"# UC-001: 小屋を開ける"##));
}

#[test]
fn 名前だけでファイルを渡しても_書き出す() {
    let work = hut();
    let directory = work.path().join("hut");

    assert_eq!(export(&directory, &["UC-001.md", "out.html"]).code, Some(0));

    assert!(fs::read_to_string(directory.join("out.html")).unwrap().contains(r#""coverage":"file""#));
}

#[test]
fn 読めない文書があっても_書き出し_その相対パスを標準エラーに出す() {
    let work = hut();
    fs::write(work.path().join("hut/壊れた文字.md"), b"\xff\xfe").unwrap();

    let Finished { code, stdout, stderr } = export(work.path(), &["hut", "out.html"]);

    assert_eq!((code, stdout.as_str()), (Some(0), "out.html\n"));
    assert_eq!(stderr, "uclens: 読めなかったため、HTML に入っていません: 壊れた文字.md\n");
}

#[test]
fn 場所の外を指すリンクがあっても_書き出し_その相対パスを標準エラーに出す() {
    let work = hut();
    fs::write(work.path().join("外.md"), "外の文書").unwrap();
    symlink(work.path().join("外.md"), work.path().join("hut/共有.md")).unwrap();

    let Finished { code, stdout, stderr } = export(work.path(), &["hut", "out.html"]);

    assert_eq!((code, stdout.as_str()), (Some(0), "out.html\n"));
    assert_eq!(stderr, "uclens: 開いた場所の外を指すリンクのため、HTML に入っていません: 共有.md\n");
}

#[test]
fn 書き出せなければ_理由を標準エラーに出して_1_で終わる() {
    let work = hut();

    let Finished { code, stdout, stderr } = export(work.path(), &["無い", "out.html"]);

    assert_eq!((code, stdout.as_str(), stderr.as_str()), (Some(1), "", "uclens: 見つかりません: 無い\n"));
    assert!(!work.path().join("out.html").exists());
}

#[test]
fn 英語のロケールでは_入らなかったものの知らせも_失敗の理由も_英語で出す() {
    let work = hut();
    fs::write(work.path().join("hut/壊れた文字.md"), b"\xff\xfe").unwrap();

    let stderr = |arguments: &[&str]| export_in("en_US.UTF-8", work.path(), arguments).stderr;

    assert_eq!(stderr(&["hut", "out.html"]), "uclens: Not included in the HTML because it could not be read: 壊れた文字.md\n");
    assert_eq!(stderr(&["missing", "out.html"]), "uclens: Not found: missing\n");
    assert_eq!(stderr(&["hut"]), "uclens: --export takes two arguments: the location to open and the output\n");
}

#[test]
fn 画面にはある言語でも_コマンドの案内に無ければ_失敗の理由を英語で出す() {
    let work = hut();

    assert_eq!(export_in("fr_FR.UTF-8", work.path(), &["missing", "out.html"]).stderr, "uclens: Not found: missing\n");
}

#[test]
fn 開く場所と出力の_2_つでなければ_何も書かずに_64_で終わる() {
    let work = hut();

    for arguments in [&[][..], &["hut"], &["hut", "out.html", "余分"]] {
        let Finished { code, stdout, stderr } = export(work.path(), arguments);

        assert_eq!((code, stdout.as_str()), (Some(64), ""), "{arguments:?}");
        assert!(stderr.starts_with("uclens: --export には"), "{stderr}");
    }
    assert!(!work.path().join("out.html").exists());
}
