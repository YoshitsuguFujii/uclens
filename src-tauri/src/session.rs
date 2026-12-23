use std::path::Path;

use notify::RecommendedWatcher;

use crate::watch;
use crate::workspace::Root;

pub enum Session {
    NothingOpened,
    Failed(String),
    Opened { root: Root, _watcher: RecommendedWatcher },
}

impl Session {
    pub fn open(path: &Path, on_change: impl Fn() + Send + 'static) -> Result<Self, String> {
        let root = Root::open(path)?;
        let watcher = watch::watch(&root, on_change)?;
        Ok(Self::Opened { root, _watcher: watcher })
    }

    /// 開いている場所が無ければ、利用者に見せる理由を返す。
    pub fn opened_root(&self) -> Result<Root, String> {
        match self {
            Self::NothingOpened => Err("何も開いていません。ターミナルで uclens <ディレクトリ> を実行してください".to_owned()),
            Self::Failed(message) => Err(message.clone()),
            Self::Opened { root, .. } => Ok(root.clone()),
        }
    }

    /// 開けなかったとき、すでに開いている場所があれば、その場所と監視を保ったまま Err で理由を返す。
    pub fn switch_to(&mut self, opened: Result<Self, String>) -> Result<(), String> {
        match (opened, &self) {
            (Err(message), Self::Opened { .. }) => return Err(message),
            (Err(message), _) => *self = Self::Failed(message),
            (Ok(session), _) => *self = session,
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::sync::mpsc;
    use std::time::Duration;
    use tempfile::TempDir;

    #[test]
    fn 開いている最中に開けない場所を渡されても_元の場所を監視し続ける() {
        let directory = TempDir::new().unwrap();
        let (sender, receiver) = mpsc::channel();
        let mut session = Session::NothingOpened;
        let notify = move || {
            let _ = sender.send(());
        };
        session.switch_to(Session::open(directory.path(), notify)).unwrap();

        let result = session.switch_to(Session::open(&directory.path().join("無い"), || {}));

        assert!(result.unwrap_err().starts_with("見つかりません"));
        // ディレクトリを作ったときの通知を、書き込みの通知と取り違えないように、先に受け取っておく
        while receiver.recv_timeout(Duration::from_millis(500)).is_ok() {}
        fs::write(directory.path().join("UC-001.md"), "本文").unwrap();
        receiver.recv_timeout(Duration::from_secs(10)).expect("元の場所の変化が届かない");
        assert!(matches!(session, Session::Opened { root, .. } if root.directory() == directory.path().canonicalize().unwrap()));
    }

    #[test]
    fn 何も開いていないときに開けない場所を渡されたら_失敗として残す() {
        let mut session = Session::NothingOpened;

        session.switch_to(Err("見つかりません".to_owned())).unwrap();

        assert!(matches!(session, Session::Failed(message) if message == "見つかりません"));
    }

    #[test]
    fn 開けた場所に切り替える() {
        let (first, second) = (TempDir::new().unwrap(), TempDir::new().unwrap());
        let mut session = Session::open(first.path(), || {}).unwrap();

        session.switch_to(Session::open(second.path(), || {})).unwrap();

        assert!(matches!(session, Session::Opened { root, .. } if root.directory() == second.path().canonicalize().unwrap()));
    }

    #[test]
    fn 書き出す場所として_開いている場所を返し_無ければ理由を返す() {
        let directory = TempDir::new().unwrap();
        let opened = Session::open(directory.path(), || {}).unwrap();

        assert_eq!(opened.opened_root().unwrap().directory(), directory.path().canonicalize().unwrap());
        assert!(Session::NothingOpened.opened_root().unwrap_err().starts_with("何も開いていません"));
        assert_eq!(Session::Failed("見つかりません: docs".to_owned()).opened_root().unwrap_err(), "見つかりません: docs");
    }
}
