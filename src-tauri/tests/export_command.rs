use std::fs;
use std::path::Path;
use std::process::Command;

use tempfile::TempDir;

struct Finished {
    code: Option<i32>,
    stdout: String,
    stderr: String,
}

fn export(directory: &Path, arguments: &[&str]) -> Finished {
    let output =
        Command::new(env!("CARGO_BIN_EXE_uclens")).arg("--export").args(arguments).current_dir(directory).output().unwrap();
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
    assert!(fs::read_to_string(work.path().join("out.html")).unwrap().contains(r#""rootPath":"hut""#));
}

#[test]
fn 名前だけでファイルを渡しても_書き出し_いまのディレクトリの名前を入れる() {
    let work = hut();
    let directory = work.path().join("hut");

    assert_eq!(export(&directory, &["UC-001.md", "out.html"]).code, Some(0));

    assert!(fs::read_to_string(directory.join("out.html")).unwrap().contains(r#""rootPath":"hut","coverage":"file""#));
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
fn 書き出せなければ_理由を標準エラーに出して_1_で終わる() {
    let work = hut();

    let Finished { code, stdout, stderr } = export(work.path(), &["無い", "out.html"]);

    assert_eq!((code, stdout.as_str(), stderr.as_str()), (Some(1), "", "uclens: 見つかりません: 無い\n"));
    assert!(!work.path().join("out.html").exists());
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
