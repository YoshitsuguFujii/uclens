import { withoutComments } from './mdast';

export type NumberedLine = { id: string; text: string; detail: string };

export type NumberedBlock = { lead: string; items: NumberedLine[]; tail: string };

type Draft = { id: string; text: string[]; detail: string[] };

type LineReader = {
  match: (line: string) => { id: string; text: string } | null;
  /** match で読めない行が、番号らしく始まるときに、その番号の部分を返す。 */
  unreadable: (line: string) => string | null;
};

/** どの行がどの番号のものかを言い切れないときは、その理由を返す。 */
export function readNumberedLines(lines: string[], { match, unreadable }: LineReader): NumberedBlock | string {
  const lead: string[] = [];
  const tail: string[] = [];
  const drafts: Draft[] = [];
  let afterBlank = false;
  let inFence = false;

  for (const line of lines) {
    const current = drafts.at(-1);
    const isFence = isCodeFence(line);
    const isCode = inFence || isFence;
    const matched = isCode ? null : match(line);
    const unreadableId = isCode || matched ? null : unreadable(line);
    if ((matched || unreadableId !== null) && leavesCommentOpen(current ? tail : lead)) return COMMENT_IN_NUMBERS;
    if (unreadableId !== null) return `番号「${unreadableId}」を読み取れない行がある`;

    const startsTail = !inFence && afterBlank && /^\S/.test(line);
    const isInItem = matched !== null || (current !== undefined && tail.length === 0 && !startsTail);
    if (isInItem && !isCode && startsComment(line)) return COMMENT_IN_NUMBERS;

    if (matched) {
      if (tail.length > 0) return '番号の並びの途中に、別の段落がある';
      drafts.push({ id: matched.id, text: [matched.text], detail: [] });
    } else if (!current) {
      lead.push(line);
    } else if (!isInItem) {
      tail.push(line);
    } else if (current.detail.length === 0 && !startsBlock(line)) {
      current.text.push(line.trim());
    } else {
      current.detail.push(line);
    }
    if (isFence) inFence = !inFence;
    afterBlank = line.trim() === '';
  }
  if (inFence) return 'コードブロックの始まりと終わりを読み取れない';

  const items = drafts.map(({ id, text, detail }) => ({ id, text: text.join('\n'), detail: dedent(detail) }));
  return { lead: trimBlankLines(lead), items, tail: trimBlankLines(tail) };
}

const COMMENT_IN_NUMBERS = '番号の並びに、コメントが混ざっている';

export function startsComment(line: string): boolean {
  return line.includes('<!--');
}

export function leavesCommentOpen(lines: string[]): boolean {
  return startsComment(withoutComments(lines.join('\n')));
}

/** 前の行の文の続きにならない行か。 */
export function startsBlock(line: string): boolean {
  return line.trim() === '' || isCodeFence(line) || /^\s*(?:(?:[-+*]|\d+[.)]|#{1,6})\s|[>|])/.test(line);
}

export function isCodeFence(line: string): boolean {
  return /^\s*(```|~~~)/.test(line);
}

export function dedent(lines: string[]): string {
  return trimBlankLines(removeCommonIndent(lines));
}

export function removeCommonIndent(lines: string[]): string[] {
  const indents = lines.filter((line) => line.trim() !== '').map((line) => line.length - line.trimStart().length);
  const indent = Math.min(...indents);
  return lines.map((line) => line.slice(indent));
}

export function trimBlankLines(lines: string[]): string {
  return lines.join('\n').replace(/^(?:[ \t]*\n)+/, '').trimEnd();
}
