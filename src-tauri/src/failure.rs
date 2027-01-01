use std::io;
use std::path::{Path, PathBuf};

use crate::messages::Messages;

#[derive(Clone, Debug, PartialEq)]
pub enum Failure {
    NothingOpened,
    Unreadable(PathBuf, ReadFailure),
    NotMarkdown(PathBuf),
    ChangedAfterOpening(PathBuf),
    CannotWatch(String),
    /// ダイアログで選ばれた保存先が、ファイルのパスではない。
    UnusableOutput(String),
    MarkdownNotOverwritten(PathBuf),
    NothingToExport(PathBuf),
    Unwritable(PathBuf, WriteFailure),
}

#[derive(Clone, Debug, PartialEq)]
pub enum ReadFailure {
    NotFound,
    NoPermission,
    NotUtf8,
    NotRegularFile,
    Other(String),
}

#[derive(Clone, Debug, PartialEq)]
pub enum WriteFailure {
    NoDirectory,
    NoPermission,
    IsDirectory,
    Other(String),
}

impl From<io::Error> for ReadFailure {
    fn from(error: io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::NotFound => Self::NotFound,
            io::ErrorKind::PermissionDenied => Self::NoPermission,
            io::ErrorKind::InvalidData => Self::NotUtf8,
            _ => Self::Other(error.to_string()),
        }
    }
}

impl From<io::Error> for WriteFailure {
    fn from(error: io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::NotFound => Self::NoDirectory,
            io::ErrorKind::PermissionDenied => Self::NoPermission,
            io::ErrorKind::IsADirectory => Self::IsDirectory,
            _ => Self::Other(error.to_string()),
        }
    }
}

impl Failure {
    pub fn describe(&self, messages: &Messages) -> String {
        let at = |reason: &str, path: &Path| (messages.with_location)(reason, &path.display().to_string());
        match self {
            Self::NothingOpened => messages.nothing_opened.to_owned(),
            Self::Unreadable(path, reason) => at(&reason.describe(messages), path),
            Self::NotMarkdown(path) => at(messages.not_markdown, path),
            Self::ChangedAfterOpening(path) => at(messages.changed_after_opening, path),
            Self::CannotWatch(reason) => (messages.cannot_watch)(reason),
            Self::UnusableOutput(reason) => reason.clone(),
            Self::MarkdownNotOverwritten(path) => at(messages.markdown_not_overwritten, path),
            Self::NothingToExport(path) => at(messages.nothing_to_export, path),
            Self::Unwritable(path, reason) => at(&reason.describe(messages), path),
        }
    }
}

impl ReadFailure {
    fn describe(&self, messages: &Messages) -> String {
        match self {
            Self::NotFound => messages.not_found.to_owned(),
            Self::NoPermission => messages.no_permission_to_read.to_owned(),
            Self::NotUtf8 => messages.not_utf8.to_owned(),
            Self::NotRegularFile => (messages.cannot_read)(messages.not_regular_file),
            Self::Other(reason) => (messages.cannot_read)(reason),
        }
    }
}

impl WriteFailure {
    fn describe(&self, messages: &Messages) -> String {
        match self {
            Self::NoDirectory => messages.no_output_directory.to_owned(),
            Self::NoPermission => messages.no_permission_to_write.to_owned(),
            Self::IsDirectory => messages.output_is_directory.to_owned(),
            Self::Other(reason) => (messages.cannot_write)(reason),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::messages::{EN, FR, JA, ZH_HANS, ZH_HANT};

    #[test]
    fn 失敗の理由を_それぞれの言語の文にし_場所があれば後ろに添える() {
        let path = || PathBuf::from("docs/a.md");
        for (failure, japanese, english) in [
            (
                Failure::NothingOpened,
                "何も開いていません。ターミナルで uclens <ディレクトリ> を実行してください",
                "Nothing is open. Run uclens <directory> in Terminal",
            ),
            (Failure::Unreadable(path(), ReadFailure::NotFound), "見つかりません: docs/a.md", "Not found: docs/a.md"),
            (
                Failure::Unreadable(path(), ReadFailure::NoPermission),
                "読む権限がありません: docs/a.md",
                "You do not have permission to read this: docs/a.md",
            ),
            (
                Failure::Unreadable(path(), ReadFailure::NotUtf8),
                "UTF-8 の文書ではありません: docs/a.md",
                "Not a UTF-8 document: docs/a.md",
            ),
            (
                Failure::Unreadable(path(), ReadFailure::NotRegularFile),
                "読み込めません（通常のファイルではありません）: docs/a.md",
                "Could not read this (not a regular file): docs/a.md",
            ),
            (
                Failure::Unreadable(path(), ReadFailure::Other("disk error".to_owned())),
                "読み込めません（disk error）: docs/a.md",
                "Could not read this (disk error): docs/a.md",
            ),
            (Failure::NotMarkdown(path()), "Markdown のファイルではありません: docs/a.md", "Not a Markdown file: docs/a.md"),
            (
                Failure::ChangedAfterOpening(path()),
                "開いた場所が、開いたあとに変わっています。開き直してください: docs/a.md",
                "This location has changed since it was opened. Open it again: docs/a.md",
            ),
            (
                Failure::CannotWatch("limit".to_owned()),
                "ファイルの変更を監視できません（limit）",
                "Could not watch for file changes (limit)",
            ),
            (Failure::UnusableOutput("bad URL".to_owned()), "bad URL", "bad URL"),
            (
                Failure::MarkdownNotOverwritten(path()),
                "Markdown のファイルには書き出しません: docs/a.md",
                "Cannot export over a Markdown file: docs/a.md",
            ),
            (
                Failure::NothingToExport(path()),
                "読み込めた Markdown のファイルがありません: docs/a.md",
                "No Markdown files could be read: docs/a.md",
            ),
            (
                Failure::Unwritable(path(), WriteFailure::NoDirectory),
                "書き出す先のディレクトリがありません: docs/a.md",
                "The output directory does not exist: docs/a.md",
            ),
            (
                Failure::Unwritable(path(), WriteFailure::NoPermission),
                "書き出す先に書く権限がありません: docs/a.md",
                "You do not have permission to write the output: docs/a.md",
            ),
            (
                Failure::Unwritable(path(), WriteFailure::IsDirectory),
                "書き出す先がディレクトリです: docs/a.md",
                "The output is a directory: docs/a.md",
            ),
            (
                Failure::Unwritable(path(), WriteFailure::Other("disk full".to_owned())),
                "書き出せません（disk full）: docs/a.md",
                "Could not write the output (disk full): docs/a.md",
            ),
        ] {
            assert_eq!(failure.describe(&JA), japanese);
            assert_eq!(failure.describe(&EN), english);
        }
    }

    #[test]
    fn フランス語と中国語では_理由と場所を_その言語の句読点でつなぐ() {
        let failure = Failure::NotMarkdown(PathBuf::from("docs/a.txt"));

        assert_eq!(failure.describe(&FR), "Ce n’est pas un fichier Markdown\u{a0}: docs/a.txt");
        assert_eq!(failure.describe(&ZH_HANS), "不是Markdown文件：docs/a.txt");
        assert_eq!(failure.describe(&ZH_HANT), "不是Markdown檔案：docs/a.txt");
    }
}
