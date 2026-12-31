mod en;
mod ja;

/// 1 つの言語の文言。訳がそろっていない言語は、英語を元にして `Messages { 訳した項目, ..en::MESSAGES }` と書く。
#[derive(Debug)]
pub struct Messages {
    /// 言語タグの、地域より前の部分（ja-JP なら ja）。
    pub language: &'static str,

    pub nothing_opened: &'static str,
    pub not_found: &'static str,
    pub no_permission_to_read: &'static str,
    pub not_utf8: &'static str,
    pub not_regular_file: &'static str,
    pub cannot_read: fn(&str) -> String,
    pub not_markdown: &'static str,
    pub changed_after_opening: &'static str,
    pub cannot_watch: fn(&str) -> String,

    pub markdown_not_overwritten: &'static str,
    pub nothing_to_export: &'static str,
    pub no_output_directory: &'static str,
    pub no_permission_to_write: &'static str,
    pub output_is_directory: &'static str,
    pub cannot_write: fn(&str) -> String,
    pub omitted_as_unreadable: &'static str,
    pub omitted_as_outside_root: &'static str,
    pub export_arguments: &'static str,

    pub menu: MenuNames,
    pub exported_with_omissions: &'static str,
    pub export_failed: &'static str,
    pub and_more: fn(usize) -> String,
}

#[derive(Debug)]
pub struct MenuNames {
    pub about: &'static str,
    pub services: &'static str,
    pub hide: &'static str,
    pub hide_others: &'static str,
    pub quit: &'static str,
    pub file: &'static str,
    /// 上の帯のボタンの説明（src/messages の exportHtml）と、同じ文にする。
    pub export: &'static str,
    pub close_window: &'static str,
    pub edit: &'static str,
    pub undo: &'static str,
    pub redo: &'static str,
    pub cut: &'static str,
    pub copy: &'static str,
    pub paste: &'static str,
    pub select_all: &'static str,
    pub view: &'static str,
    pub full_screen: &'static str,
    pub window: &'static str,
    pub minimize: &'static str,
    pub zoom: &'static str,
    pub help: &'static str,
}

const ALL: [&Messages; 2] = [&en::MESSAGES, &ja::MESSAGES];

impl Messages {
    pub fn for_app() -> &'static Self {
        Self::pick(&os_languages())
    }

    /// cli/uclens と scripts/install.sh も、同じ順で決める。
    pub fn for_terminal() -> &'static Self {
        Self::from_environment(|name| std::env::var(name).ok()).unwrap_or_else(Self::for_app)
    }

    fn from_environment(variable: impl Fn(&str) -> Option<String>) -> Option<&'static Self> {
        let locale = ["LC_ALL", "LC_MESSAGES", "LANG"].into_iter().filter_map(variable).find(|value| !value.is_empty())?;
        Some(Self::pick(&[locale]))
    }

    /// preferred は、読みたい順に並んだ言語。
    fn pick(preferred: &[String]) -> &'static Self {
        let supported = |tag: &String| {
            let language = tag.split(['-', '_', '.', '@']).next().unwrap_or_default();
            ALL.into_iter().find(|messages| messages.language.eq_ignore_ascii_case(language))
        };
        preferred.iter().find_map(supported).unwrap_or(&en::MESSAGES)
    }
}

#[cfg(target_os = "macos")]
fn os_languages() -> Vec<String> {
    objc2_foundation::NSLocale::preferredLanguages().iter().map(|language| language.to_string()).collect()
}

#[cfg(not(target_os = "macos"))]
fn os_languages() -> Vec<String> {
    Vec::new()
}

#[cfg(test)]
pub use en::MESSAGES as EN;
#[cfg(test)]
pub use ja::MESSAGES as JA;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 読みたい順の言語から_対応している最初の言語を選び_無ければ英語にする() {
        for (preferred, language) in [
            (&["ja-JP", "en-JP"][..], "ja"),
            (&["en-US", "ja-JP"], "en"),
            (&["fr-FR", "ja-JP", "en-US"], "ja"),
            (&["JA-jp"], "ja"),
            (&["fr-FR", "zh-Hans-CN"], "en"),
            (&[], "en"),
        ] {
            let preferred: Vec<_> = preferred.iter().map(|tag| (*tag).to_owned()).collect();
            assert_eq!(Messages::pick(&preferred).language, language, "{preferred:?}");
        }
    }

    #[test]
    fn ターミナルの言語は_空でない最初のロケールの環境変数で決め_無ければ決めない() {
        for (variables, language) in [
            (&[("LANG", "ja_JP.UTF-8")][..], Some("ja")),
            (&[("LANG", "ja_JP.UTF-8"), ("LC_MESSAGES", "en_US.UTF-8")], Some("en")),
            (&[("LC_MESSAGES", "en_US.UTF-8"), ("LC_ALL", "ja_JP")], Some("ja")),
            (&[("LANG", "ja_JP.UTF-8"), ("LC_ALL", "")], Some("ja")),
            (&[("LANG", "C.UTF-8")], Some("en")),
            (&[("LANG", "ja")], Some("ja")),
            (&[("LC_CTYPE", "ja_JP.UTF-8")], None),
            (&[], None),
        ] {
            let variable = |name: &str| variables.iter().find(|(key, _)| *key == name).map(|(_, value)| (*value).to_owned());
            assert_eq!(Messages::from_environment(variable).map(|messages| messages.language), language, "{variables:?}");
        }
    }
}
