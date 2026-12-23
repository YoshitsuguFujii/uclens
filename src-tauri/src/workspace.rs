use std::env;
use std::fs;
use std::io;
use std::path::{Component, Path, PathBuf};

use serde::Serialize;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub root_path: String,
    pub coverage: CoverageKind,
    pub files: Vec<MarkdownFile>,
    /// None は、一覧を渡さないこと。
    pub unloaded: Option<Vec<UnloadedEntry>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum CoverageKind {
    Directory,
    File,
}

#[derive(Debug, Serialize)]
pub struct MarkdownFile {
    pub path: String,
    pub text: String,
}

#[derive(Debug, Serialize)]
pub struct UnloadedEntry {
    pub path: String,
    pub reason: UnloadedReason,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum UnloadedReason {
    NotMarkdown,
    SkippedDirectory,
    OutsideRoot,
    Unreadable,
}

#[derive(Default)]
struct Contents {
    files: Vec<MarkdownFile>,
    unloaded: Vec<UnloadedEntry>,
}

/// name は、利用者が渡したパスの末尾の名前。real の名前と違うことがあり、「/」では無い。
#[derive(Clone, Debug)]
pub struct Place {
    /// シンボリックリンクを解いた絶対パス。
    pub real: PathBuf,
    pub name: Option<String>,
}

impl Place {
    fn find(given: &Path) -> io::Result<Self> {
        let real = given.canonicalize()?;
        let seen = path_seen_in_shell(given, &real);
        let name = given.file_name().or(seen.as_deref().unwrap_or(&real).file_name());
        let name = name.map(|name| name.to_string_lossy().into_owned());
        Ok(Self { real, name })
    }
}

/// 「.」や「..」で終わるパスの、利用者のシェルに見えている形。シンボリックリンクから入った場所では、実体のパスと違う。
fn path_seen_in_shell(given: &Path, real: &Path) -> Option<PathBuf> {
    let mut seen = PathBuf::from(env::var_os("PWD")?);
    for component in given.components() {
        if component == Component::ParentDir {
            seen.pop();
        } else {
            seen.push(component);
        }
    }
    // PWD が古いときや、リンクの先から上へ戻ったときは、ほかの場所のパスになる
    seen.canonicalize().is_ok_and(|resolved| resolved == real).then_some(seen)
}

/// 読み込んでよい範囲。
#[derive(Clone, Debug)]
pub enum Root {
    Directory(Place),
    /// ファイルがシンボリックリンクなら、directory の real は実体のあるディレクトリ、name は渡されたパスのもの。
    File {
        directory: Place,
        file: Place,
    },
}

impl Root {
    pub fn open(path: &Path) -> Result<Self, String> {
        let place = Place::find(path).map_err(|error| describe(path, &error))?;
        if place.real.is_dir() {
            fs::read_dir(&place.real).map_err(|error| describe(path, &error))?;
            return Ok(Self::Directory(place));
        }
        if !is_markdown(&place.real) {
            return Err(format!("Markdown のファイルではありません: {}", path.display()));
        }
        read_document(&place.real).map_err(|error| describe(path, &error))?;
        let given_directory = Path::new(".").join(path.parent().unwrap_or(Path::new("/")));
        let name = Place::find(&given_directory).map_err(|error| describe(path, &error))?.name;
        let real = place.real.parent().unwrap_or(Path::new("/")).to_path_buf();
        Ok(Self::File { directory: Place { real, name }, file: place })
    }

    pub fn directory(&self) -> &Path {
        match self {
            Self::Directory(directory) | Self::File { directory, .. } => &directory.real,
        }
    }

    pub fn opened_path(&self) -> &Path {
        match self {
            Self::Directory(place) | Self::File { file: place, .. } => &place.real,
        }
    }

    /// このパスの変化が、読み込む内容に関わりうるか。
    pub fn covers(&self, path: &Path) -> bool {
        match self {
            Self::Directory(directory) => {
                path.strip_prefix(&directory.real).is_ok_and(|relative| is_document(relative) || !is_skipped_directory(relative))
            }
            Self::File { file, .. } => path == file.real,
        }
    }

    pub fn load(&self) -> Result<Snapshot, String> {
        let mut contents = Contents::default();
        let coverage = match self {
            Self::Directory(Place { real: directory, .. }) => {
                let mut ancestors = vec![directory.clone()];
                read_directory(directory, &mut ancestors, "", &mut contents).map_err(|error| describe(directory, &error))?;
                CoverageKind::Directory
            }
            Self::File { directory: Place { real: directory, .. }, file: Place { real: file, .. } } => {
                let path = file.strip_prefix(directory).unwrap_or(file).to_string_lossy().into_owned();
                let text = read_document(file).map_err(|error| describe(file, &error))?;
                contents.files.push(MarkdownFile { path, text });
                CoverageKind::File
            }
        };
        Ok(Snapshot {
            root_path: self.directory().to_string_lossy().into_owned(),
            coverage,
            files: contents.files,
            unloaded: Some(contents.unloaded),
        })
    }
}

/// ancestors は、ルートから directory までの実体のパス。シンボリックリンクの循環を見つけるために持つ。
fn read_directory(directory: &Path, ancestors: &mut Vec<PathBuf>, prefix: &str, contents: &mut Contents) -> io::Result<()> {
    let mut names: Vec<_> = fs::read_dir(directory)?.filter_map(|entry| Some(entry.ok()?.file_name())).collect();
    names.sort();
    for name in names {
        let path = format!("{prefix}{}", name.to_string_lossy());
        if let Err(reason) = read_entry(&directory.join(&name), &path, ancestors, contents) {
            contents.unloaded.push(UnloadedEntry { path, reason });
        }
    }
    Ok(())
}

fn read_entry(entry: &Path, path: &str, ancestors: &mut Vec<PathBuf>, contents: &mut Contents) -> Result<(), UnloadedReason> {
    let canonical = entry
        .canonicalize()
        .map_err(|_| if is_markdown(entry) { UnloadedReason::Unreadable } else { UnloadedReason::NotMarkdown })?;
    // シンボリックリンクの先の変化は、実体のパスで届く。実体の場所でも除外を決めないと、読んだのに監視しない文書ができる
    let real = canonical.strip_prefix(&ancestors[0]).map_err(|_| UnloadedReason::OutsideRoot)?;
    if canonical.is_dir() {
        if is_skipped_directory(Path::new(path)) || is_skipped_directory(real) || ancestors.contains(&canonical) {
            return Err(UnloadedReason::SkippedDirectory);
        }
        ancestors.push(canonical.clone());
        let result = read_directory(&canonical, ancestors, &format!("{path}/"), contents);
        ancestors.pop();
        return result.map_err(|_| UnloadedReason::Unreadable);
    }
    // 実体が Markdown でなければ、その書き換えを監視しない
    if !is_markdown(entry) || !is_markdown(real) {
        return Err(UnloadedReason::NotMarkdown);
    }
    if is_in_skipped_directory(real) {
        return Err(UnloadedReason::SkippedDirectory);
    }
    let text = read_document(&canonical).map_err(|_| UnloadedReason::Unreadable)?;
    contents.files.push(MarkdownFile { path: path.to_owned(), text });
    Ok(())
}

fn read_document(file: &Path) -> io::Result<String> {
    // 名前付きパイプは、書き手が現れるまで読み終わらない
    if !file.metadata()?.is_file() {
        return Err(io::Error::other("通常のファイルではありません"));
    }
    fs::read_to_string(file)
}

/// ルートからの相対パスだけで決める。消えたファイルの通知でも、同じ判定を使えるようにするため。
fn is_document(relative: &Path) -> bool {
    is_markdown(relative) && !is_in_skipped_directory(relative)
}

/// ファイルは、名前が `.` で始まっていても、除外する場所に無ければ読む。
fn is_in_skipped_directory(relative: &Path) -> bool {
    relative.parent().is_some_and(is_skipped_directory)
}

pub fn is_markdown(path: &Path) -> bool {
    path.extension().is_some_and(|extension| extension.eq_ignore_ascii_case("md") || extension.eq_ignore_ascii_case("markdown"))
}

fn is_skipped_directory(relative: &Path) -> bool {
    relative.iter().any(|name| name == "node_modules" || name.to_string_lossy().starts_with('.'))
}

fn describe(path: &Path, error: &io::Error) -> String {
    let reason = match error.kind() {
        io::ErrorKind::NotFound => "見つかりません".to_owned(),
        io::ErrorKind::PermissionDenied => "読む権限がありません".to_owned(),
        io::ErrorKind::InvalidData => "UTF-8 の文書ではありません".to_owned(),
        _ => format!("読み込めません（{error}）"),
    };
    format!("{reason}: {}", path.display())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::fs::{PermissionsExt, symlink};
    use tempfile::TempDir;

    fn directory_with(files: &[(&str, &str)]) -> TempDir {
        let directory = TempDir::new().unwrap();
        for (path, text) in files {
            let file = directory.path().join(path);
            fs::create_dir_all(file.parent().unwrap()).unwrap();
            fs::write(file, text).unwrap();
        }
        directory
    }

    fn load(path: &Path) -> Snapshot {
        Root::open(path).unwrap().load().unwrap()
    }

    fn files(snapshot: &Snapshot) -> Vec<(&str, &str)> {
        snapshot.files.iter().map(|file| (file.path.as_str(), file.text.as_str())).collect()
    }

    fn unloaded(snapshot: &Snapshot) -> Vec<(&str, &UnloadedReason)> {
        snapshot.unloaded.iter().flatten().map(|entry| (entry.path.as_str(), &entry.reason)).collect()
    }

    #[test]
    fn 下の階層の_markdown_だけを読み_ほかは理由とともに挙げる() {
        let root = directory_with(&[
            ("README.md", "一覧"),
            ("hut/summary/UC-001.MD", "本文"),
            ("hut/図.png", ""),
            (".git/a.md", ""),
            ("node_modules/x/README.md", ""),
            (".下書き.md", "隠しファイル"),
            ("hut/一覧.markdown", "一覧"),
        ]);
        fs::write(root.path().join("壊れた文字.md"), [0xff, 0xfe]).unwrap();

        let snapshot = load(root.path());

        assert_eq!(
            files(&snapshot),
            [
                (".下書き.md", "隠しファイル"),
                ("README.md", "一覧"),
                ("hut/summary/UC-001.MD", "本文"),
                ("hut/一覧.markdown", "一覧"),
            ]
        );
        assert_eq!(
            unloaded(&snapshot),
            [
                (".git", &UnloadedReason::SkippedDirectory),
                ("hut/図.png", &UnloadedReason::NotMarkdown),
                ("node_modules", &UnloadedReason::SkippedDirectory),
                ("壊れた文字.md", &UnloadedReason::Unreadable),
            ]
        );
    }

    #[test]
    fn ルートの外を指すシンボリックリンクの先は読まない() {
        let outside = directory_with(&[("secret.md", "外の文書"), ("nested/secret.md", "外の文書")]);
        let root = directory_with(&[("inside.md", "中の文書")]);
        symlink(outside.path().join("secret.md"), root.path().join("file.md")).unwrap();
        symlink(outside.path().join("nested"), root.path().join("directory")).unwrap();
        symlink(root.path().join("inside.md"), root.path().join("same.md")).unwrap();

        let snapshot = load(root.path());

        assert_eq!(files(&snapshot), [("inside.md", "中の文書"), ("same.md", "中の文書")]);
        assert_eq!(unloaded(&snapshot), [("directory", &UnloadedReason::OutsideRoot), ("file.md", &UnloadedReason::OutsideRoot)]);
    }

    #[test]
    fn 上の階層へ戻るシンボリックリンクがあっても_同じ文書を繰り返し読まない() {
        let root = directory_with(&[("hut/UC-001.md", "本文")]);
        symlink(root.path(), root.path().join("hut/loop")).unwrap();

        assert_eq!(files(&load(root.path())), [("hut/UC-001.md", "本文")]);
    }

    #[test]
    fn 除外するディレクトリの中を指すシンボリックリンクの先は読まない() {
        let root = directory_with(&[(".notes/x.md", "隠した文書"), (".notes/hut/y.md", "隠した文書"), ("hut/z.md", "文書")]);
        symlink(root.path().join(".notes/x.md"), root.path().join("x.md")).unwrap();
        symlink(root.path().join(".notes/hut"), root.path().join("notes")).unwrap();
        symlink(root.path().join(".notes"), root.path().join("all")).unwrap();

        let snapshot = load(root.path());

        assert_eq!(files(&snapshot), [("hut/z.md", "文書")]);
        assert_eq!(unloaded(&snapshot), [".notes", "all", "notes", "x.md"].map(|path| (path, &UnloadedReason::SkippedDirectory)));
    }

    #[test]
    fn 除外するディレクトリの名前を付けたシンボリックリンクの先は読まない() {
        let root = directory_with(&[("hut/z.md", "文書")]);
        symlink(root.path().join("hut"), root.path().join("node_modules")).unwrap();

        let snapshot = load(root.path());

        assert_eq!(files(&snapshot), [("hut/z.md", "文書")]);
        assert_eq!(unloaded(&snapshot), [("node_modules", &UnloadedReason::SkippedDirectory)]);
    }

    #[test]
    fn リンク先の無いシンボリックリンクは_markdown_だけを読めないものとして挙げる() {
        let root = directory_with(&[]);
        for name in ["result", "図.png", "UC-001.md"] {
            symlink(root.path().join("無い"), root.path().join(name)).unwrap();
        }

        assert_eq!(
            unloaded(&load(root.path())),
            [
                ("UC-001.md", &UnloadedReason::Unreadable),
                ("result", &UnloadedReason::NotMarkdown),
                ("図.png", &UnloadedReason::NotMarkdown)
            ]
        );
    }

    #[test]
    fn markdown_でないファイルを指すシンボリックリンクは_名前が_markdown_でも読まない() {
        let root = directory_with(&[("メモ.txt", "メモ")]);
        symlink(root.path().join("メモ.txt"), root.path().join("UC-001.md")).unwrap();

        let snapshot = load(root.path());

        assert!(files(&snapshot).is_empty());
        assert_eq!(
            unloaded(&snapshot),
            [("UC-001.md", &UnloadedReason::NotMarkdown), ("メモ.txt", &UnloadedReason::NotMarkdown)]
        );
    }

    #[test]
    fn 名前付きパイプは_読めないものとして挙げる() {
        let root = directory_with(&[("UC-001.md", "本文")]);
        assert!(std::process::Command::new("mkfifo").arg(root.path().join("pipe.md")).status().unwrap().success());
        let (sender, receiver) = std::sync::mpsc::channel();
        let path = root.path().to_path_buf();
        std::thread::spawn(move || sender.send(load(&path)));

        let snapshot = receiver.recv_timeout(std::time::Duration::from_secs(5)).expect("読み込みが返らない");

        assert_eq!(files(&snapshot), [("UC-001.md", "本文")]);
        assert_eq!(unloaded(&snapshot), [("pipe.md", &UnloadedReason::Unreadable)]);
    }

    #[test]
    fn 名前付きパイプを直接渡されたら_読まずに断る() {
        let root = directory_with(&[]);
        let pipe = root.path().join("pipe.md");
        assert!(std::process::Command::new("mkfifo").arg(&pipe).status().unwrap().success());
        let (sender, receiver) = std::sync::mpsc::channel();
        std::thread::spawn(move || sender.send(Root::open(&pipe).map(|_| ())));

        let result = receiver.recv_timeout(std::time::Duration::from_secs(5)).expect("開く処理が返らない");

        assert!(result.unwrap_err().starts_with("読み込めません（通常のファイルではありません）"));
    }

    #[test]
    fn ディレクトリを開いたとき_読む文書と_リンク先になるものの変化を監視する() {
        let directory = directory_with(&[]);
        let root = Root::open(directory.path()).unwrap();
        let covers = |path: &str| root.covers(&root.directory().join(path));

        for path in ["UC-001.md", "hut/UC-001.markdown", ".下書き.md", "hut/.下書き.md", "hut", "hut/図.png"] {
            assert!(covers(path), "{path} の変化を監視しない");
        }
        for path in [".git", ".git/a.md", "hut/.cache/a.md", "node_modules", "node_modules/x/README.md", ".DS_Store"] {
            assert!(!covers(path), "{path} の変化まで監視する");
        }
        assert!(!root.covers(&root.directory().with_file_name("ほかの場所.md")));
    }

    #[test]
    fn ファイルを開いたとき_そのファイルの変化だけを監視する() {
        let directory = directory_with(&[("UC-001.md", "本文")]);
        let root = Root::open(&directory.path().join("UC-001.md")).unwrap();

        assert!(root.covers(&root.directory().join("UC-001.md")));
        assert!(!root.covers(&root.directory().join("UC-002.md")));
    }

    #[test]
    fn ファイルを指定すると_そのファイルだけを読む() {
        let root = directory_with(&[("UC-001.md", "本文"), ("UC-002.md", "ほかの文書")]);

        let snapshot = load(&root.path().join("UC-001.md"));

        assert_eq!(files(&snapshot), [("UC-001.md", "本文")]);
        assert!(matches!(snapshot.coverage, CoverageKind::File));
        assert_eq!(snapshot.root_path, root.path().canonicalize().unwrap().to_string_lossy());
    }

    #[test]
    fn 無いパス_markdown_でないファイル_読めないものは開けない() {
        let root = directory_with(&[("図.png", ""), ("鍵/UC-001.md", "")]);
        let locked = root.path().join("鍵");
        fs::set_permissions(&locked, fs::Permissions::from_mode(0o000)).unwrap();
        let opened_locked = Root::open(&locked);
        fs::set_permissions(&locked, fs::Permissions::from_mode(0o700)).unwrap();
        fs::write(root.path().join("壊れた文字.md"), [0xff, 0xfe]).unwrap();

        assert!(opened_locked.unwrap_err().starts_with("読む権限がありません"));
        assert!(Root::open(&root.path().join("無い")).unwrap_err().starts_with("見つかりません"));
        assert!(Root::open(&root.path().join("図.png")).unwrap_err().starts_with("Markdown のファイルではありません"));
        assert!(Root::open(&root.path().join("壊れた文字.md")).unwrap_err().starts_with("UTF-8 の文書ではありません"));
    }
}
