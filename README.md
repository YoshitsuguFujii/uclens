# UC Lens

[日本語はこちら](README_jp.md)

A macOS desktop app for reading use cases written in Markdown, in the style of [Alistair Cockburn](https://link.amazon/B02pWa1gE).

![Extensions shown as branches under the steps of the main success scenario](docs/images/en/extensions.png)

- Shows each extension as a branch under the step it belongs to, and opens it in place
- Follows references in the text such as "Return to step 2" or "2b2", and links between documents
- Shows the parent and child use cases, and the documents that refer to the current one
- Groups use cases by business area, based on directories, and filters them by tag or text
- Updates the view when a file changes

It never modifies your Markdown and never connects to the network. The app reads use cases in English and Japanese, but its own buttons and labels are in Japanese only.

## Install

Requires macOS 15 or later. The prebuilt app is for Macs with Apple silicon.

```sh
curl -fsSL https://github.com/YoshitsuguFujii/uclens/releases/latest/download/install.sh | bash
```

This installs the app in `~/Applications` and the `uclens` command in `~/.local/bin`. Make sure `~/.local/bin` is on your `PATH`. Run the same command again to update.

The app is not notarized by Apple, so some macOS settings may block it.

To build it yourself, or to use it on an Intel Mac, install Node.js 24 or later and Rust, then run these commands in the repository:

```sh
npm ci
scripts/package-release.sh
scripts/install.sh "src-tauri/target/release/dist/uclens-macos-$(uname -m).zip"
```

### Try it

The repository includes [sample use cases](./examples/en/README.md) for a fictional library.

```sh
git clone https://github.com/YoshitsuguFujii/uclens.git
uclens uclens/examples/en
```

For a larger set, try Yamadomari, a booking service for a fictional mountain hut. It is written in Japanese. Some of its links have no target on purpose, so that you can see how UC Lens shows them.

```sh
uclens uclens/fixtures
uclens export uclens/fixtures -o yamadomari.html   # Export to HTML that opens in a browser
```

## Use

```sh
uclens docs/use-cases     # Read every Markdown file under the directory
uclens docs/UC-001.md     # Read a single file
```

If the app is already running, the same window switches to the new location.

| Key | Action |
|---|---|
| ⌘P | Find a use case by number, name, or tag |
| ⌘F | Find text in the current document (Ctrl+F when an exported HTML file is opened on Windows or Linux) |
| ⌘[ / ⌘] | Back / forward |
| ⌘+ / ⌘− / ⌘0 | Larger / smaller / default text |

In an exported HTML file, only the find key works. The browser keeps the other keys.

Directories that start with `.` and `node_modules` are skipped. Links that point outside the given location are marked as out of range and do not open.

### Export to HTML

You can share use cases with people who do not have UC Lens as a single HTML file. It opens in a browser with the same view as the app and never connects to the network.

```sh
uclens export docs/use-cases -o use-cases.html
```

In the app, click the export button at the top of the window, or choose 「ファイル > HTML として書き出す…」 (⇧⌘E) from the menu bar, to export the location that is open.

Printing the page prints the whole document, including the steps of collapsed extensions.

If some Markdown files or directories cannot be read because of their encoding or permissions, the rest is still exported. `uclens export` prints the relative path of each unreadable item to standard error. The app lists them in the sidebar and in a dialog after the export.

Targets of symbolic links that point outside the exported location are not read and are not in the HTML. `uclens export` prints the relative paths of such links to standard error when they are Markdown files or directories. The app lists them in a dialog after the export. When there are many, the dialog shows only the number of the rest; `uclens export` prints all of them. Links to a directory that cannot be found and links that point into a skipped directory are left out of the HTML without a message.

The file contains the full text of every Markdown file that was read, including front matter that is not shown on the page and files whose names start with `.`, so export only a location you are willing to share. The only location information the app adds is the relative paths of the Markdown files that were read. It adds no absolute paths from your Mac, no name of the opened directory, and no names of files that were not read. There is one exception: if you open a symbolic link to a Markdown file in the app and export it, the HTML contains the name of the file the link points to. Use `uclens export` to keep the name of the link instead. Use cases directly under the opened directory get the scope name 「ユースケース」 (use cases). Later changes to the Markdown are not reflected.

In the exported HTML, relative links that point to a file inside the exported location that is not in the HTML, and links written as absolute paths starting with `/`, are marked 「未収録」 (not included) and do not open. Absolute-path links do not open even when their target is in the HTML, and they are left out of the parent/child diagram and the list of referring documents. When a single file is exported, relative links to other files are marked 「範囲外」 (out of range). Relative links that leave the exported location and come back, such as `../use-cases/a.md` when `docs/use-cases` is exported, are also marked 「範囲外」 and do not open.

The exported HTML opens in Chrome 117, Safari 17.4, and Firefox 128 or later. Before Firefox 140, find shows the number of matches and moves between them but does not highlight them.

The copyright notices and license texts of UC Lens and of the packages inside the HTML are in a comment at the end of the file. They are not shown on the page.

## Screens

### Read a long use case

Stakeholders, preconditions, guarantees, and other fields appear in the order they were written. The right column shows the parent and child use cases and the documents that refer to this one.

![A use case with its parent and child use cases on the right](docs/images/en/use-case.png)

### Actors and the system boundary

Click the link next to the primary actor, 「アクターと境界を図で見る」, to see the primary and secondary actors in a diagram.

![Primary actor, system boundary, and secondary actors](docs/images/en/actors.png)

### Supporting documents

Markdown files that are not use cases open in the same window.

![A supporting document with a table](docs/images/en/supporting-document.png)

### Find a use case

Press ⌘P and type a number or part of a name or tag. Matches by number and name alone come before matches that need a tag.

![Finding a use case by name](docs/images/en/quick-open.png)

### Filter the list

Type a number, a name, or a tag in the field above the list on the left to filter it. A colored button below the field keeps only one goal level, or only the supporting documents. Click it again to clear that filter. Click a tag below the list, or below the title of a use case or a supporting document, to keep only the items that have it. If you select more than one tag, only the items that have all of them remain. The number next to a tag counts use cases, so it is 0 for a tag that only supporting documents have.

### Dark mode

The app follows the macOS appearance setting.

![Dark mode](docs/images/en/dark.png)

## What it reads

No special syntax is needed. See the [sample use cases](./examples/en/README.md).

| Item | How to write it |
|---|---|
| Number and name | A level 1 heading: `UC-003: Reserve a book` |
| Fields | A list under that heading: `- Level: User goal` |
| Steps | A numbered list under `## Main Success Scenario` |
| Extensions | Lines under `## Extensions` that start with `2a.`, `2a1.`, `2a1a.`, or `*a.` |
| Parent and child | `- Parent use case: [UC-001](…) step 2`. If it is missing, the relation is inferred from links in the parent's steps |
| Scope name | `` - `directory-name`: Name `` in the README. If it is missing, the directory name is used |
| Category | A directory below the scope directory that contains use cases, other than a level directory. Its directory name is shown as is |
| Tags | `tags` in the front matter at the top of the file |

Headings may be numbered, as in `## 3. Main Success Scenario`. A section that cannot be read is shown as plain Markdown together with the reason. The recognized labels and headings are listed in `src/core/vocabulary.ts`.

### Goal levels

UC Lens recognizes Cockburn's five goal levels. The `- Level:` field accepts any name in this table, at the start of the field. You can add a metaphor to the name: `Summary (cloud)` is a very high summary, and `Subfunction (clam)` is a lower subfunction. If the metaphor belongs to any other level, the name is used. Each paragraph or list item of the field is split at punctuation, colons, parentheses, and line breaks, and everything from the first part that contains another word is an explanation and is not read. After a punctuation mark, a colon, or a line break, if the text up to the next one contains another word outside parentheses, reading stops before that text. If the very first part of the field contains another word, only the first name is read; if a metaphor comes before the name, or there is no name, only the metaphors are read. If the field is missing or names no level, the level comes from a directory name such as `user-goal/`. A field that lists different levels, such as `Cloud, kite`, `Summary / User goal`, or `Summary / Summary (cloud)`, is left undecided and shown as an unknown level. The same applies if a use case has two level fields with different levels. The metaphors are not read from directory names, because they can also be the name of a business area.

| Level | Japanese | Metaphor |
|---|---|---|
| Very high summary | 非常に粗い要約 | Cloud, 雲, ☁️ |
| Summary | 要約 | Kite, 凧, 🪁 |
| User goal | ユーザー目的 | Sea level, 海面, 🌊 |
| Subfunction | サブ機能 | Fish, 魚, 🐟 |
| Lower subfunction, Too low | 下位のサブ機能, 細かすぎる | Clam, 貝, 🐚 |

### Categories

As the number of use cases grows, divide the scope directory into directories for business areas or features. Categories can be nested, and their names can be in any language.

```text
library/                    Scope
  summary/                  Level
  lending/                  Category
    user-goal/              Level
    overdue/                Category inside a category
      user-goal/
```

If there are categories, the list is grouped by them. A supporting document in a category directory appears inside that category. There are no level headings in this list. Use cases are ordered from the highest goal level down, and an icon shows the level.

The scope is the outermost directory, other than a level directory, that a README names. If none is named, it is the outermost directory that has use cases directly in it or in its level directories. So if no README names `library/` and it has no use cases in either place, directories below it, such as `lending/`, become separate scopes.

A README cannot change the name of the directory you open. If the directory that contains the README has a direct subdirectory with the given name, and there are Markdown files in it, the name applies only to that subdirectory. Otherwise, it applies to a directory with that name at a deeper level, or to the directory that contains the README.

### Tags

Use tags for words that cut across categories, or to group use cases that are not divided into directories. Write them in YAML at the top of a use case or a supporting document.

```markdown
---
tags:
  - front desk/lending
  - overdue
---

# UC-002: Borrow books
```

You can also write `tags: [front desk/lending, overdue]`. Tags that differ only in letter case or in full-width and half-width characters are treated as the same tag.

A `/` in a tag name makes a parent and a child. `front desk/lending` is a tag under `front desk`, and you can nest further, as in `a/b/c`. In the tag list, a child appears under its parent; click the parent to keep the items that have that tag or any tag under it. A full-width `／` also works as the separator. Spaces around each part and extra `/` characters are ignored.

The lines between `---` on the first line of the file and the next `---` are front matter if they are YAML in the form `key: value`. Keys other than `tags` are not used, and links in them do not count as references.

- Front matter that can be read is not shown in the text.
- If it is not valid YAML, or if `tags` has a value that is not a list of strings (an empty string counts as no value) or its list has an empty item, it is shown as written at the top of the text and the file has no tags. This includes a missing space after `tags:`, as in `tags:[overdue]`, and a word written right after `#`, as in `- #overdue` or `[overdue] #summer`, because YAML reads it as a comment. It also includes a value with a YAML tag (`!`) or anchor (`&`).
- If there is a blank line between the `---` lines, they are not front matter and are read as part of the text. This keeps the text visible when the closing `---` is missing.
- Even without a blank line, the same applies if there is a line of the form `# UC-001: ...` or `# BK-001 ...` (letters, a hyphen, a number, and then a colon, a period, or a space and a name; the hyphen is optional for `UC`), even when it was meant as a comment, such as `# TASK-12: ...` or `# UTF-8 only`, or a numbered list or a `+` list that starts at the beginning of a line. However, if a line in the form of a title is the only reason, the rest is valid `key: value` YAML, and a title of the same form also follows the closing `---`, the lines are shown as written at the top of the text, and the file is read as the use case with that later title.
- Any other line such as `# status` is read as a YAML comment. If there is nothing but comments, the lines are read as part of the text unless one of them is `# tags: ...`.

A one-line note between `---` lines, such as `Note: draft`, cannot be told apart from front matter and is not shown. To show it, put a blank line both before and after the note.

## Development

```sh
npm run dev                                  # Show the fictional data in fixtures/ in a browser
npm run tauri dev -- -- -- "$PWD/fixtures"  # Run as an app
npm run lint && npm run typecheck && npm test
npm run build:viewer                         # Build the base of the exported HTML. The app embeds it, so run this before cargo
(cd src-tauri && cargo clippy --all-targets && cargo test)
```

To release, raise `version` in `package.json` and push a tag such as `v0.1.0`. GitHub Actions creates a draft release; check it, then publish it.

```text
src/core/      Parses use cases and works out their relations. Depends on neither React nor Tauri
src/app/       The user interface
src/platform/  File sources (Tauri and in-memory)
src-tauri/     Reads and watches files, checks that they are in range, receives the location to open, exports HTML
cli/           The uclens command
scripts/       Builds the zip for release and installs it
examples/      Samples to try, in English and Japanese
fixtures/      Fictional use cases in Japanese, for tests, development, and trying the app
```

## License

[MIT](./LICENSE)

---

The link on Alistair Cockburn's name is an Amazon Associates link to the Japanese edition of *Writing Effective Use Cases*.
