use super::Messages;

pub const MESSAGES: Messages = Messages {
    language: "en",

    nothing_opened: "Nothing is open. Run uclens <directory> in Terminal",
    not_found: "Not found",
    no_permission_to_read: "You do not have permission to read this",
    not_utf8: "Not a UTF-8 document",
    not_regular_file: "not a regular file",
    cannot_read: |reason| format!("Could not read this ({reason})"),
    not_markdown: "Not a Markdown file",
    changed_after_opening: "This location has changed since it was opened. Open it again",
    cannot_watch: |reason| format!("Could not watch for file changes ({reason})"),

    markdown_not_overwritten: "Cannot export over a Markdown file",
    nothing_to_export: "No Markdown files could be read",
    no_output_directory: "The output directory does not exist",
    no_permission_to_write: "You do not have permission to write the output",
    output_is_directory: "The output is a directory",
    cannot_write: |reason| format!("Could not write the output ({reason})"),
    omitted_as_unreadable: "Not included in the HTML because it could not be read",
    omitted_as_outside_root: "Not included in the HTML because it links outside the open location",
    export_arguments: "--export takes two arguments: the location to open and the output",

    export_menu_item: "Export to HTML…",
    default_menu_names: &[],
    exported_with_omissions: "Exported, but the HTML does not include everything",
    export_failed: "Could not export to HTML",
    and_more: |count| format!("and {count} more"),
};
