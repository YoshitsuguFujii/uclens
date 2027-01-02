import type { Heading, Nodes, Root } from 'mdast';
import { readFrontMatter, bodySource } from './frontMatter';
import { readForeignLevelUnderEnglishLabel, readLevelField } from './levelField';
import { directoryOf } from './links';
import { parseInlineMarkdown, parseMarkdown, plainText, withoutComments } from './mdast';
import { fieldsOf, type Field, type Level, type ParsedDocument, type Section, type UnparsedReason } from './model';
import { describeExtensionId, END_OF_USE_CASE_ID, endOfNumber, EXTENSION_ID, hasInvalidRange, isAutoNumbered, unreadableNumber, USE_CASE_ID } from './numbering';
import {
  dedent,
  isCodeFence,
  leavesCommentOpen,
  readNumberedLines,
  removeCommonIndent,
  startsBlock,
  startsComment,
  trimBlankLines,
} from './numberedLines';
import type { MarkdownFile } from './snapshot';
import { fieldRole, headingRole, levelFromDirectory } from './vocabulary/vocabulary';

export function parseDocument({ path, text }: MarkdownFile): ParsedDocument {
  const written = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const frontMatter = readFrontMatter(written);
  const tags = frontMatter.kind === 'read' ? frontMatter.tags : [];
  const source = bodySource(written, frontMatter);
  const outline = readOutline(source);
  const fileName = path.split('/').at(-1) ?? path;
  const title = outline.title || fileName;
  const linkDefinitions = outline.linkDefinitions;

  const identity = readIdentity(outline.title, fileName);
  const sections = identity ? outline.parts.flatMap(parseSection) : [];
  if (!identity || !hasUseCaseStructure(sections)) return { kind: 'document', path, title, tags, source, linkDefinitions };

  return {
    kind: 'useCase',
    path,
    title: identity.title,
    tags,
    source,
    linkDefinitions,
    id: identity.id,
    level: readLevel(sections, path),
    sections,
    relationFields: outline.parts
      .flatMap(({ lines }) => listItems(withoutComments(lines.join('\n')).split('\n')).map(parseField))
      .filter(({ role }) => role === 'upperUseCase' || role === 'lowerUseCase'),
    stepNumbers: new Set(sections.flatMap((s) => (s.kind === 'steps' ? s.steps.map((step) => step.number) : []))),
    extensionIds: new Set(sections.flatMap((s) => (s.kind === 'extensions' ? s.lines.map((line) => line.id) : []))),
  };
}

type OutlinePart = { heading: string | null; lines: string[]; startLine: number };

function readOutline(source: string): { title: string; parts: OutlinePart[]; linkDefinitions: string } {
  const root = parseMarkdown(source);
  const lines = source.split('\n');
  const headings = root.children.filter((node): node is Heading => node.type === 'heading' && node.depth <= 2);
  const titleHeading = headings.find((heading) => heading.depth === 1);

  const parts: OutlinePart[] = [];
  const addPart = (heading: string | null, from: number, to: number) => {
    parts.push({ heading, lines: lines.slice(from, to), startLine: from + 1 });
  };
  addPart(null, 0, (startLineOf(headings[0]) ?? lines.length + 1) - 1);
  headings.forEach((heading, index) => {
    const end = (startLineOf(headings[index + 1]) ?? lines.length + 1) - 1;
    addPart(heading === titleHeading ? null : innerSource(heading, source), heading.position?.end.line ?? end, end);
  });

  return {
    title: titleHeading ? plainText(titleHeading) : '',
    parts,
    linkDefinitions: definitionSource(root, source),
  };
}

function startLineOf(heading: Heading | undefined): number | undefined {
  return heading?.position?.start.line;
}

function innerSource(heading: Heading, source: string): string {
  const start = heading.children[0]?.position?.start.offset;
  const end = heading.children.at(-1)?.position?.end.offset;
  return source.slice(start ?? 0, end ?? 0);
}

function definitionSource(root: Root, source: string): string {
  return root.children
    .filter((node) => node.type === 'definition')
    .map((node) => source.slice(node.position?.start.offset, node.position?.end.offset))
    .join('\n');
}

function readIdentity(title: string, fileName: string): { id: string; title: string } | null {
  const inTitle = new RegExp(String.raw`^(${USE_CASE_ID})${END_OF_USE_CASE_ID}(.+)$`, 's').exec(title);
  if (inTitle?.[1] && inTitle[2]) return { id: inTitle[1], title: inTitle[2] };
  const inFileName = /^(UC-?\d+)/i.exec(fileName);
  return inFileName?.[1] ? { id: inFileName[1], title: title || fileName } : null;
}

function hasUseCaseStructure(sections: Section[]): boolean {
  return sections.some(
    (section) =>
      section.kind === 'steps' ||
      (section.kind === 'markdown' && section.heading !== null && headingRole(section.heading) === 'mainScenario') ||
      (section.kind === 'fields' && section.fields.some(({ role }) => role === 'level' || role === 'primaryActor')),
  );
}

function readLevel(sections: Section[], path: string): Level | null {
  const fields = fieldsOf(sections)
    .filter(({ role }) => role === 'level')
    .map(({ label, text, detail }) => ({
      label: label ?? '',
      paragraphs: [plainText(parseInlineMarkdown(text)), ...paragraphsOf(parseMarkdown(detail))].filter((paragraph) => paragraph.trim() !== ''),
    }));
  const written = onlyLevel(fields.map(readLevelField));
  if (written !== null) return written === 'undecided' ? null : written;
  const inPath = directoryOf(path).split('/').reverse().map(levelFromDirectory).find((level) => level !== null);
  if (inPath) return inPath;
  const foreign = onlyLevel(fields.map(readForeignLevelUnderEnglishLabel));
  return foreign === 'undecided' ? null : foreign;
}

function onlyLevel(levels: (Level | 'undecided' | null)[]): Level | 'undecided' | null {
  const [level = null, ...others] = new Set(levels.filter((read) => read !== null));
  return others.length > 0 ? 'undecided' : level;
}

function paragraphsOf(node: Nodes): string[] {
  if (node.type === 'paragraph') return [plainText(node)];
  return 'children' in node ? node.children.flatMap(paragraphsOf) : [];
}

function parseSection(part: OutlinePart, index: number, parts: OutlinePart[]): Section[] {
  const { heading, lines } = part;
  if (heading === null) return parseIntroduction(lines);

  const role = headingRole(heading);
  const isFirstOfRole = parts.findIndex((other) => other.heading !== null && headingRole(other.heading) === role) === index;
  if (role && isFirstOfRole) {
    const result = role === 'mainScenario' ? parseSteps(heading, lines) : parseExtensions(heading, lines);
    if ('heading' in result) return [result];
    return [{ ...markdownSection(heading, lines), unparsed: { reason: result, line: part.startLine } }];
  }
  return parseOtherSection(heading, lines);
}

const STEP_LINE = new RegExp(String.raw`^(\s*)((\d+)${endOfNumber('.)', '．）')}\s*)(.*)$`);
const EXTENSION_LINE = new RegExp(String.raw`^\s*(?:[-+*]\s+)?\\?(${EXTENSION_ID})${endOfNumber('.):', '．）：')}\s*(.*)$`);
const CODE_INDENT = 4;

function widthOf(text: string): number {
  return text.replaceAll('\t', ' '.repeat(CODE_INDENT)).length;
}

function parseSteps(heading: string, lines: string[]): Section | UnparsedReason {
  // Markdown と同じく、前のステップの本文より左にある番号を、並んだステップとする
  let textColumn = CODE_INDENT;
  const block = readNumberedLines(lines, {
    match: (line) => {
      const [, indent = '', marker = '', id, text] = STEP_LINE.exec(line) ?? [];
      if (id === undefined || text === undefined || widthOf(indent) >= textColumn) return null;
      textColumn = widthOf(indent + marker);
      return { id, text };
    },
    unreadable: unreadableNumber,
  });
  if ('kind' in block) return block;
  if (block.items.length === 0) return { kind: 'noSteps' };

  const usesPosition = isAutoNumbered(block.items.map(({ id }) => id));
  const steps = block.items.map(({ id, text, detail }, index) => ({
    number: usesPosition ? String(index + 1) : id,
    text,
    detail,
  }));
  const duplicate = findDuplicate(steps.map(({ number }) => number));
  if (duplicate) return { kind: 'repeatedStep', number: duplicate };
  return { kind: 'steps', heading, lead: block.lead, steps, tail: block.tail };
}

function parseExtensions(heading: string, lines: string[]): Section | UnparsedReason {
  const block = readNumberedLines(lines, {
    match: (line) => {
      const [, id, text] = EXTENSION_LINE.exec(line) ?? [];
      return id !== undefined && text !== undefined && !hasInvalidRange(id) ? { id, text } : null;
    },
    unreadable: (line) => {
      if (!BULLET.test(line.trimStart())) return unreadableNumber(line);
      // 数字だけなら、「- 404: 見つからない」のような、番号でない項目と見分けられない
      const id = unreadableNumber(line.trimStart().replace(BULLET, ''));
      return id !== null && /[A-Za-z]/.test(id) ? id : null;
    },
  });
  if ('kind' in block) return block;
  if (block.items.length === 0) return { kind: 'noExtensions' };

  const ids = block.items.map(({ id }) => id);
  const duplicate = findDuplicate(ids);
  if (duplicate) return { kind: 'repeatedExtension', id: duplicate };
  const items = block.items.map((item) => ({ ...item, ...describeExtensionId(item.id) }));
  const orphan = items.find(({ branch }) => !ids.includes(branch));
  if (orphan) return { kind: 'missingBranch', id: orphan.id, branch: orphan.branch };
  return { kind: 'extensions', heading, lead: block.lead, lines: items, tail: block.tail };
}

function findDuplicate(ids: string[]): string | undefined {
  return ids.find((id, index) => ids.indexOf(id) !== index);
}

function parseIntroduction(lines: string[]): Section[] {
  const { before, items, after } = splitFirstList(lines);
  const fields = items.map(parseField);
  if (!fields.some(({ label }) => label !== null)) return markdownSections(null, lines);
  return [...markdownSections(null, before), { kind: 'fields', heading: null, fields }, ...markdownSections(null, after)];
}

function parseOtherSection(heading: string, lines: string[]): Section[] {
  const { before, items, after } = splitFirstList(lines);
  const fields = items.map(parseField);
  const isFieldList = fields.every(({ label }) => label !== null);
  if (items.length === 0 || !isFieldList || trimBlankLines(before) !== '') return [markdownSection(heading, lines)];
  return [{ kind: 'fields', heading, fields }, ...markdownSections(null, after)];
}

function markdownSections(heading: string | null, lines: string[]): Section[] {
  return trimBlankLines(lines) === '' ? [] : [markdownSection(heading, lines)];
}

function markdownSection(heading: string | null, lines: string[]) {
  return { kind: 'markdown' as const, heading, markdown: trimBlankLines(lines), unparsed: null };
}

const BULLET = /^[-+*]\s+/;

/** 一覧にコメントが混ざっていれば、どの行が有効かを言い切れないので、一覧が無いものとする。 */
function splitFirstList(lines: string[]): { before: string[]; items: string[][]; after: string[] } {
  const noList = { before: lines, items: [], after: [] };
  let inFence = false;
  const start = lines.findIndex((line) => {
    if (isCodeFence(line)) inFence = !inFence;
    return !inFence && BULLET.test(line);
  });
  if (start === -1 || leavesCommentOpen(lines.slice(0, start))) return noList;

  const items: string[][] = [];
  let index = start;
  for (; index < lines.length; index++) {
    const line = lines[index] ?? '';
    if (BULLET.test(line)) items.push([line]);
    else if (line.trim() === '' || /^\s/.test(line) || lines[index - 1]?.trim() !== '') items.at(-1)?.push(line);
    else break;
  }
  if (items.flat().some(startsComment)) return noList;
  return { before: lines.slice(0, start), items, after: lines.slice(index) };
}

function listItems(lines: string[]): string[][] {
  const { items, after } = splitFirstList(lines);
  return items.length === 0 ? [] : [...items, ...listItems(after)];
}

const COLON = String.raw`(?:：|:(?=\s|\*|$))`;
/** ラベルを囲む強調の記号は、コロンの前か後ろで閉じる。 */
const LABELED_ITEM = new RegExp(String.raw`^(\*\*|__|)([^:：*\`[\]]{1,40}?)(?:\1${COLON}|${COLON}\1)\s*(.*)$`);

function parseField([first = '', ...rest]: string[]): Field {
  const body = first.replace(BULLET, '');
  const [, , label, inline] = LABELED_ITEM.exec(body) ?? [];
  if (label === undefined || inline === undefined) {
    return { label: null, role: null, text: '', detail: trimBlankLines([body, dedent(rest)]) };
  }

  const following = removeCommonIndent(rest);
  const blockStart = following.findIndex(startsBlock);
  const textEnd = blockStart === -1 ? following.length : blockStart;
  return {
    label: label.trim(),
    role: fieldRole(label),
    text: [inline, ...following.slice(0, textEnd)].join('\n').trim(),
    detail: trimBlankLines(following.slice(textEnd)),
  };
}
