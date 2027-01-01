mod de;
mod en;
mod es;
mod fr;
mod ja;
mod ko;
mod pt;
mod zh_hans;
mod zh_hant;

/// 1 つの言語の文言。訳がそろっていない言語は、英語を元にして `Messages { 訳した項目, ..en::MESSAGES }` と書く。
#[derive(Debug)]
pub struct Messages {
    /// `language_of` が返す形の言語（ja-JP なら ja、zh-TW なら zh-Hant）。画面へも、この値を渡す。
    pub language: &'static str,

    pub with_location: fn(&str, &str) -> String,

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

const ALL: [&Messages; 9] = [
    &en::MESSAGES,
    &ja::MESSAGES,
    &zh_hans::MESSAGES,
    &zh_hant::MESSAGES,
    &ko::MESSAGES,
    &es::MESSAGES,
    &fr::MESSAGES,
    &de::MESSAGES,
    &pt::MESSAGES,
];

/// cli/uclens の案内と違う言語で失敗の理由を出さないように、案内がある言語だけから選ぶ。
const IN_TERMINAL: [&Messages; 2] = [&en::MESSAGES, &ja::MESSAGES];

impl Messages {
    pub fn for_app() -> &'static Self {
        Self::pick(&ALL, &os_languages())
    }

    /// cli/uclens と scripts/install.sh も、同じ順で決める。
    pub fn for_terminal() -> &'static Self {
        Self::pick(&IN_TERMINAL, &terminal_languages(|name| std::env::var(name).ok(), os_languages))
    }

    /// preferred は、読みたい順に並んだ言語。
    fn pick(supported: &[&'static Self], preferred: &[String]) -> &'static Self {
        let find = |tag: &String| supported.iter().copied().find(|messages| messages.language == language_of(tag));
        preferred.iter().find_map(find).unwrap_or(&en::MESSAGES)
    }
}

fn terminal_languages(variable: impl Fn(&str) -> Option<String>, os_languages: impl Fn() -> Vec<String>) -> Vec<String> {
    let locale = ["LC_ALL", "LC_MESSAGES", "LANG"].into_iter().filter_map(variable).find(|value| !value.is_empty());
    locale.map_or_else(os_languages, |locale| vec![locale])
}

/// 中国語は、文字の種類（無ければ地域）で、簡体字と繁体字に分ける。src/messages/messages.ts も、同じ決まりで選ぶ。
fn language_of(tag: &str) -> String {
    let subtags: Vec<_> = tag.split(['-', '_', '.', '@']).map(str::to_ascii_lowercase).collect();
    let has = |name: &str| subtags.iter().any(|subtag| subtag == name);
    match subtags[0].as_str() {
        "zh" if !has("hans") && ["hant", "tw", "hk", "mo"].into_iter().any(has) => "zh-Hant".to_owned(),
        "zh" => "zh-Hans".to_owned(),
        language => language.to_owned(),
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
pub use fr::MESSAGES as FR;
#[cfg(test)]
pub use ja::MESSAGES as JA;
#[cfg(test)]
pub use zh_hans::MESSAGES as ZH_HANS;
#[cfg(test)]
pub use zh_hant::MESSAGES as ZH_HANT;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 読みたい順の言語から_対応している最初の言語を選び_無ければ英語にする() {
        for (preferred, language) in [
            (&["ja-JP", "en-JP"][..], "ja"),
            (&["en-US", "ja-JP"], "en"),
            (&["it-IT", "ja-JP", "en-US"], "ja"),
            (&["JA-jp"], "ja"),
            (&["it-IT", "ru"], "en"),
            (&["zh-CN"], "zh-Hans"),
            (&["zh-SG"], "zh-Hans"),
            (&["zh"], "zh-Hans"),
            (&["zh-Hans-CN"], "zh-Hans"),
            (&["zh-Hans-HK"], "zh-Hans"),
            (&["zh-TW"], "zh-Hant"),
            (&["zh-HK"], "zh-Hant"),
            (&["zh-MO"], "zh-Hant"),
            (&["zh-Hant"], "zh-Hant"),
            (&["zh-Hant-TW"], "zh-Hant"),
            (&["zh-Hant-CN"], "zh-Hant"),
            (&["ko-KR"], "ko"),
            (&["es-MX"], "es"),
            (&["fr-CA"], "fr"),
            (&["de-DE"], "de"),
            (&["pt-BR"], "pt"),
            (&["pt-PT"], "pt"),
            (&[], "en"),
        ] {
            let preferred: Vec<_> = preferred.iter().map(|tag| (*tag).to_owned()).collect();
            assert_eq!(Messages::pick(&ALL, &preferred).language, language, "{preferred:?}");
        }
    }

    #[test]
    fn ターミナルの言語は_空でない最初のロケールの環境変数で決め_無ければ_os_の言語で決め_日本語と英語のほかは英語にする() {
        for (variables, os, language) in [
            (&[("LANG", "ja_JP.UTF-8")][..], &["en-US"][..], "ja"),
            (&[("LANG", "ja_JP.UTF-8"), ("LC_MESSAGES", "en_US.UTF-8")], &["ja-JP"], "en"),
            (&[("LC_MESSAGES", "en_US.UTF-8"), ("LC_ALL", "ja_JP")], &[], "ja"),
            (&[("LANG", "ja_JP.UTF-8"), ("LC_ALL", "")], &[], "ja"),
            (&[("LANG", "C.UTF-8")], &["ja-JP"], "en"),
            (&[("LANG", "ja")], &[], "ja"),
            (&[("LANG", "fr_FR.UTF-8")], &["ja-JP"], "en"),
            (&[("LC_CTYPE", "ja_JP.UTF-8")], &["en-US"], "en"),
            (&[], &["fr-FR", "ja-JP", "en-US"], "ja"),
            (&[], &["zh-Hant-TW"], "en"),
            (&[], &[], "en"),
        ] {
            let variable = |name: &str| variables.iter().find(|(key, _)| *key == name).map(|(_, value)| (*value).to_owned());
            let os_languages = || os.iter().map(|tag| (*tag).to_owned()).collect();
            let preferred = terminal_languages(variable, os_languages);
            assert_eq!(Messages::pick(&IN_TERMINAL, &preferred).language, language, "{variables:?} {os:?}");
        }
    }
}
