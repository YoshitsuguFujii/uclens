use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant};

use notify::event::{Event, EventKind, ModifyKind};
use notify::{RecommendedWatcher, RecursiveMode, Watcher};

use crate::failure::Failure;
use crate::workspace::{Root, is_markdown};

/// 1 回の保存で何度も届く通知を、まとめてから知らせる。
const QUIET: Duration = Duration::from_millis(120);
/// 書き込みが途切れないときも、この間隔では知らせる。
const LONGEST_WAIT: Duration = Duration::from_secs(1);

/// 範囲の中の変化を知らせる。戻り値を捨てると、監視も終わる。
pub fn watch(root: &Root, on_change: impl Fn() + Send + 'static) -> Result<RecommendedWatcher, Failure> {
    let (sender, receiver) = mpsc::channel();
    let mut filter = ChangeFilter::new(root.clone());
    let mut watcher = notify::recommended_watcher(move |event: notify::Result<Event>| {
        // エラーでは、何が変わったか分からないので読み直す
        if event.map_or(true, |event| filter.is_relevant(&event)) {
            let _ = sender.send(());
        }
    })
    .map_err(cannot_watch)?;
    let mode = match root {
        Root::Directory(_) => RecursiveMode::Recursive,
        Root::File { .. } => RecursiveMode::NonRecursive,
    };
    watcher.watch(root.directory(), mode).map_err(cannot_watch)?;

    thread::spawn(move || {
        while receiver.recv().is_ok() {
            let first = Instant::now();
            while first.elapsed() < LONGEST_WAIT && receiver.recv_timeout(QUIET).is_ok() {}
            on_change();
        }
    });
    Ok(watcher)
}

/// 読み直すと内容が変わりうる変化だけを選ぶ。
struct ChangeFilter {
    root: Root,
    known_files: HashSet<PathBuf>,
}

impl ChangeFilter {
    fn new(root: Root) -> Self {
        Self { root, known_files: HashSet::new() }
    }

    fn is_relevant(&mut self, event: &Event) -> bool {
        // 変化を取りこぼしたときの知らせ。macOS では、エラーではなくこの印で届く
        if event.need_rescan() {
            return true;
        }
        let is_write =
            matches!(event.kind, EventKind::Access(_) | EventKind::Modify(ModifyKind::Data(_) | ModifyKind::Metadata(_)));
        event
            .paths
            .iter()
            .any(|path| self.root.covers(path) && (is_markdown(path) || (!is_write && self.appears_or_disappears(path))))
    }

    /// macOS は、作られて間もないファイルへの書き込みを、作成としても知らせ続ける。
    fn appears_or_disappears(&mut self, path: &Path) -> bool {
        if path.symlink_metadata().is_ok_and(|metadata| metadata.is_file()) {
            return self.known_files.insert(path.to_path_buf());
        }
        self.known_files.remove(path);
        true
    }
}

fn cannot_watch(error: notify::Error) -> Failure {
    Failure::CannotWatch(error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use notify::event::{AccessKind, CreateKind, DataChange, Flag, MetadataKind, RemoveKind, RenameMode};
    use std::fs;
    use tempfile::TempDir;

    const CREATED: EventKind = EventKind::Create(CreateKind::Any);
    const REMOVED: EventKind = EventKind::Remove(RemoveKind::Any);
    const RENAMED: EventKind = EventKind::Modify(ModifyKind::Name(RenameMode::Any));
    const WRITTEN: EventKind = EventKind::Modify(ModifyKind::Data(DataChange::Content));
    const PERMISSION_CHANGED: EventKind = EventKind::Modify(ModifyKind::Metadata(MetadataKind::Permissions));

    struct Opened {
        directory: TempDir,
        filter: ChangeFilter,
    }

    impl Opened {
        fn new() -> Self {
            let directory = TempDir::new().unwrap();
            for name in ["UC-001.md", "a.log"] {
                fs::write(directory.path().join(name), "本文").unwrap();
            }
            let filter = ChangeFilter::new(Root::open(directory.path()).unwrap());
            Self { directory, filter }
        }

        fn is_relevant(&mut self, name: &str, kind: EventKind) -> bool {
            let path = self.filter.root.directory().join(name);
            self.filter.is_relevant(&Event::new(kind).add_path(path))
        }
    }

    #[test]
    fn markdown_は_書き込みと権限の変化でも知らせる() {
        for kind in [CREATED, REMOVED, RENAMED, WRITTEN, PERMISSION_CHANGED] {
            assert!(Opened::new().is_relevant("UC-001.md", kind), "{kind:?} を知らせない");
        }
        assert!(!Opened::new().is_relevant(".git/a.md", WRITTEN));
    }

    #[test]
    fn markdown_でないものは_作成_削除_改名だけを知らせる() {
        for kind in [CREATED, REMOVED, RENAMED] {
            assert!(Opened::new().is_relevant("a.log", kind), "{kind:?} を知らせない");
        }
        for kind in [WRITTEN, PERMISSION_CHANGED, EventKind::Access(AccessKind::Any)] {
            assert!(!Opened::new().is_relevant("a.log", kind), "{kind:?} まで知らせる");
        }
    }

    #[test]
    fn markdown_でないファイルの作成が繰り返し届いても_消えるまでは_1_回だけ知らせる() {
        let mut opened = Opened::new();

        assert!(opened.is_relevant("a.log", CREATED));
        assert!(!opened.is_relevant("a.log", CREATED));

        let file = opened.directory.path().join("a.log");
        fs::remove_file(&file).unwrap();
        assert!(opened.is_relevant("a.log", CREATED));
        fs::write(&file, "").unwrap();
        assert!(opened.is_relevant("a.log", CREATED));
    }

    #[test]
    fn ディレクトリの改名は_中の文書が入れ替わりうるので_毎回知らせる() {
        let mut opened = Opened::new();
        fs::create_dir(opened.directory.path().join("hut")).unwrap();

        assert!(opened.is_relevant("hut", RENAMED));
        assert!(opened.is_relevant("hut", RENAMED));
    }

    #[test]
    fn 変化を取りこぼした知らせは_ファイル_1_つを開いていても知らせる() {
        let opened = Opened::new();
        let mut filter = ChangeFilter::new(Root::open(&opened.directory.path().join("UC-001.md")).unwrap());
        let event = |kind| Event::new(kind).add_path(opened.directory.path().canonicalize().unwrap());

        assert!(filter.is_relevant(&event(EventKind::Other).set_flag(Flag::Rescan)));
        assert!(!filter.is_relevant(&event(EventKind::Other)));
    }
}
