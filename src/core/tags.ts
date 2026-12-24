import { foldWidthAndCase } from './foldWidthAndCase';
import type { PlainDocument, TagPath, UseCase } from './model';
import { byNaturalOrder } from './naturalOrder';

/** 区切りと空白だけなら、部分の無い並びになる。 */
export function readTag(written: string): TagPath {
  return written
    .split(/[/／]/)
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

export function tagName(tag: TagPath): string {
  return tag.join('/');
}

/** 「℅」は、そろえると c/o になる。部分の区切りと見分けられるように、改行でつなぐ。 */
export function tagKey(tag: TagPath): string {
  return tag.map(foldWidthAndCase).join('\n');
}

export function isSameTag(a: TagPath, b: TagPath): boolean {
  return tagKey(a) === tagKey(b);
}

/** 名前の部分ごとに比べるので、「機能性」は「機能」の下にならない。 */
export function isTagWithin(tag: TagPath, ancestor: TagPath): boolean {
  return isSameTag(tag.slice(0, ancestor.length), ancestor);
}

export function withoutSameTags(tags: TagPath[]): TagPath[] {
  return tags.filter((tag, index) => tags.findIndex((earlier) => isSameTag(earlier, tag)) === index);
}

/** count は、そのタグか、その下のタグを持つ UC の数。 */
export type TagNode = { tag: TagPath; count: number; children: TagNode[] };

/** 書き方が分かれているタグは、最初の UC の書き方で出す。補助資料だけにあるタグは、count が 0 になる。 */
export function buildTagTree({ useCases, plainDocuments }: { useCases: UseCase[]; plainDocuments: PlainDocument[] }): TagNode[] {
  const roots: TagNode[] = [];
  const nodes = new Map<string, TagNode>();
  const nodeOf = (tag: TagPath): TagNode => {
    const key = tagKey(tag);
    const known = nodes.get(key);
    if (known) return known;
    const node: TagNode = { tag, count: 0, children: [] };
    nodes.set(key, node);
    (tag.length > 1 ? nodeOf(tag.slice(0, -1)).children : roots).push(node);
    return node;
  };
  for (const { tags } of useCases) {
    const tagged = new Set(tags.flatMap(withParents).map(nodeOf));
    for (const node of tagged) node.count += 1;
  }
  for (const { tags } of plainDocuments) tags.forEach((tag) => nodeOf(tag));
  return sortTagTree(roots);
}

function withParents(tag: TagPath): TagPath[] {
  return tag.map((_, index) => tag.slice(0, index + 1));
}

function sortTagTree(nodes: TagNode[]): TagNode[] {
  return nodes
    .map((node) => ({ ...node, children: sortTagTree(node.children) }))
    .sort((a, b) => b.count - a.count || byNaturalOrder(tagName(a.tag), tagName(b.tag)));
}

/** 名前が当てはまるタグと、その上と下のタグを残す。 */
export function searchTagTree(nodes: TagNode[], query: string): TagNode[] {
  return nodes.flatMap((node) => {
    const children = searchTagTree(node.children, query);
    return children.length > 0 || tagKey(node.tag).includes(tagKey(readTag(query))) ? [{ ...node, children }] : [];
  });
}

export function flattenTagTree(nodes: TagNode[]): TagNode[] {
  return nodes.flatMap((node) => [node, ...flattenTagTree(node.children)]);
}
