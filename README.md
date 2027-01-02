# UC Lens

[日本語はこちら](README_jp.md)

A macOS desktop app for reading use cases written in Markdown, in the style of [Alistair Cockburn](https://en.wikipedia.org/wiki/Alistair_Cockburn). For how to write them, see [*Writing Effective Use Cases*](https://link.amazon/B02pWa1gE) (Amazon Associates link to the Japanese edition).

![Extensions shown as branches under the steps of the main success scenario](docs/images/en/extensions.png)

- Shows each extension as a branch under the step it belongs to, and opens it in place
- Follows references in the text such as "Return to step 2" or "2b2", and links between documents
- Shows the parent and child use cases, and the documents that refer to the current one
- Shows all the documents and the links between them as a graph, and opens a document from its dot
- Groups use cases by business area, based on directories, and filters them by tag or text
- Updates the view when a file changes

It never modifies your Markdown and never connects to the network.

## Languages

UC Lens supports nine languages, both for its own buttons, menus, and messages and for the use cases it reads:

English, 日本語 (Japanese), 简体中文 (Simplified Chinese), 繁體中文 (Traditional Chinese), 한국어 (Korean), Español (Spanish), Français (French), Deutsch (German), Português (Portuguese)

The app follows the language set in macOS, and an exported HTML file follows the browser. Both pick the first of your preferred languages that they support, and use English when they support none of them. A use case is read in the language it is written in, whatever language the app is displayed in. See [What it reads](#what-it-reads).

The commands in the terminal are in English and Japanese only. They follow the locale (`LC_ALL`, `LC_MESSAGES`, then `LANG`), or macOS if no locale is set, and use English for any other locale.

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

![The sample opened in UC Lens, with the use cases on the left and the list of actors and goals on the right](docs/images/en/sample.png)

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
| ⌘[ / ⌘], or ⌘← / ⌘→ | Back / forward (also in the right-click menu and on the mouse's back and forward buttons) |
| ⌘+ / ⌘− / ⌘0 | Larger / smaller / default text |

In an exported HTML file, only the find key works. The browser keeps the other keys.

Directories that start with `.` and `node_modules` are skipped. Links that point outside the given location are marked as “Outside” and do not open.

### Export to HTML

Click the export button at the top of the window, or choose **File > Export to HTML…** (⇧⌘E) from the menu bar, to export the location that is open as a single HTML file.

When an exported HTML file is opened directly in a browser, the document that is open, and whether you are looking at its text, hierarchy, graph, or the whole graph, appear after the `#` in the URL. Share that URL with someone who can open the HTML at the same URL and they open the same document at the same text or figure. When the HTML is embedded in another page, the URL does not change. In both cases, the browser's back and forward buttons retrace the documents and views you visited.

The exported HTML opens in Chrome 117, Safari 17.4, and Firefox 128 or later. Before Firefox 140, find shows the number of matches and moves between them but does not highlight them.

If you use Claude Code, you can turn the exported HTML into an artifact to share it with other people.

You can also export from the command line.

```sh
uclens export docs/use-cases -o use-cases.html
```

## Screens

### Read a long use case

Stakeholders, preconditions, guarantees, and other fields appear in the order they were written. The right column shows the parent and child use cases and the documents that refer to this one.

![A use case with its parent and child use cases on the right](docs/images/en/use-case.png)

### Actors and the system boundary

Click **Show actors and boundary in a diagram** next to the primary actor to see the primary and secondary actors in a diagram.

![Primary actor, system boundary, and secondary actors](docs/images/en/actors.png)

### Supporting documents

Markdown files that are not use cases open in the same window.

![A supporting document with a table](docs/images/en/supporting-document.png)

### Whole graph

![Documents as dots, with lines for parent and child use cases and for references](docs/images/en/graph.png)

### Graph

![The current use case and the documents directly linked to it, as dots and lines](docs/images/en/local-graph.png)

### Hierarchy

![The whole hierarchy that contains the current use case, with higher goals at the top](docs/images/en/hierarchy.png)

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

Headings may be numbered, as in `## 3. Main Success Scenario`. A section that cannot be read is shown as plain Markdown together with the reason.

Labels, headings, and goal levels can be written in any of the [supported languages](#languages). One folder can mix use cases in different languages. The recognized words are listed in `src/core/vocabulary/`, one file per language. Text that uses other words is shown as written. Under the label `レベル`, only Japanese and English level names are read. Under `Level`, names in other languages are read only if neither the field in Japanese or English nor the directory name gives a level.

A step number in a sentence becomes a link when it follows the word for "step", as in `step 2`, `paso 2`, or `步骤2`. A number written before the word, as in `3단계`, does not become a link. Neither does a number after the word for "step" in Spanish, French, German, or Portuguese if another use case comes later in the same sentence, as in `paso 2 de UC-001`. In English, a number does not become a link when another use case follows it directly after `of` or `in`, as in `step 2 of UC-001`.

### Goal levels

Write any name from this table in the `- Level:` field, or put the file in a directory with a name such as `user-goal/`. The other languages have their own names for the levels and metaphors, such as `Nivel: Objetivo de usuario (nivel del mar)`. Those names are read only in the field, not in directory names.

| Level | Japanese | Metaphor |
|---|---|---|
| Very high summary | 非常に粗い要約 | Cloud, 雲, ☁️ |
| Summary | 要約 | Kite, 凧, 🪁 |
| User goal | ユーザー目的 | Sea level, 海面, 🌊 |
| Subfunction | サブ機能 | Fish, 魚, 🐟 |
| Lower subfunction, Too low | 下位のサブ機能, 細かすぎる | Clam, 貝, 🐚 |

### Categories and tags

Directories below the scope directory group the list into categories. Write tags at the top of the file, and use `/` to group them by category.

```markdown
---
tags:
  - Category A/Tag A
  - Category A/Tag B
---

# UC-002: Borrow books
```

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
src/messages/  Text shown in the user interface, one file per language
src/platform/  File sources (Tauri and in-memory)
src-tauri/     Reads and watches files, checks that they are in range, receives the location to open, exports HTML
cli/           The uclens command
scripts/       Builds the zip for release and installs it
examples/      Samples to try, in English and Japanese
fixtures/      Fictional use cases in Japanese, for tests and development
```

To add a display language, add a file with its text to `src/messages/` and to `src-tauri/src/messages/`. Then register it in `MESSAGES` in `src/messages/messages.ts`, in `ALL` in `src-tauri/src/messages/mod.rs`, and in `src-tauri/Info.plist`. For a language with characters that the Japanese font lacks, also add its font to `src/index.css`. The commands in the terminal (`cli/uclens`, `scripts/install.sh`, and `uclens export`) stay in English and Japanese.

## License

[MIT](./LICENSE)
