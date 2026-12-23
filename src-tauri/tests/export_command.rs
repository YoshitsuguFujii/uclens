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

/// シェルで directory に入ってから実行したときと同じく、PWD に、リンクを解かないパスを入れる。
fn export(directory: &Path, arguments: &[&str]) -> Finished {
    let output = Command::new(env!("CARGO_BIN_EXE_uclens"))
        .arg("--export")
        .args(arguments)
        .current_dir(directory)
        .env("PWD", directory)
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
fn リンクから入った場所で_名前で終わらないパスやファイル名だけを渡すと_実体ではなくリンクの名前を入れる() {
    let work = TempDir::new().unwrap();
    fs::create_dir_all(work.path().join("買収計画X社/hut")).unwrap();
    fs::write(work.path().join("買収計画X社/UC-001.md"), "# UC-001: 小屋を開ける").unwrap();
    symlink("買収計画X社", work.path().join("docs")).unwrap();
    let output = work.path().join("out.html");

    for (entered, given) in
        [("docs", "."), ("docs", "UC-001.md"), ("docs", "hut/.."), ("docs/hut", ".."), ("docs/hut", "../UC-001.md")]
    {
        assert_eq!(export(&work.path().join(entered), &[given, output.to_str().unwrap()]).code, Some(0));

        let html = fs::read_to_string(&output).unwrap();
        assert!(html.contains(r#""rootPath":"docs""#), "{entered} で {given} を渡すと、リンクの名前が入らない");
        assert!(!html.contains("買収計画X社"), "{entered} で {given} を渡すと、実体の名前が入る");
    }
}

#[test]
fn リンクから入った場所で上の階層を渡すと_見えているパスの上ではなく_実際に書き出した場所の名前を入れる() {
    let work = TempDir::new().unwrap();
    fs::create_dir_all(work.path().join("project/use-cases")).unwrap();
    fs::write(work.path().join("project/UC-001.md"), "# UC-001: 小屋を開ける").unwrap();
    fs::create_dir(work.path().join("shared")).unwrap();
    symlink(work.path().join("project/use-cases"), work.path().join("shared/docs")).unwrap();
    let output = work.path().join("out.html");

    assert_eq!(export(&work.path().join("shared/docs"), &["..", output.to_str().unwrap()]).code, Some(0));

    assert!(fs::read_to_string(&output).unwrap().contains(r#""rootPath":"project""#));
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
