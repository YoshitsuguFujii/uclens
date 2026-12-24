import { foldWidthAndCase } from './foldWidthAndCase';
import type { TagPath, UseCase } from './model';
import { byNaturalOrder } from './naturalOrder';

/** 空の部分は詰める。区切りと空白だけなら、部分の無い並びになる。 */
export function readTag(written: string): TagPath {
  return written
    .split(/[/／]/)
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

export function tagName(tag: TagPath): string {
  return tag.join('/');
}

/** 全角と半角、大文字と小文字だけが違うタグを、同じタグとみなすための値。 */
export function tagKey(tag: TagPath): string {
  return foldWidthAndCase(tagName(tag));
}

export function isSameTag(a: TagPath, b: TagPath): boolean {
  return tagKey(a) === tagKey(b);
}

/** 同じタグか、その下のタグか。名前の部分ごとに比べるので、「機能性」は「機能」の下にならない。 */
export function isTagWithin(tag: TagPath, ancestor: TagPath): boolean {
  return isSameTag(tag.slice(0, ancestor.length), ancestor);
}

/** 書かれた順のまま、同じタグは最初の書き方だけを残す。 */
export function withoutSameTags(tags: TagPath[]): TagPath[] {
  return tags.filter((tag, index) => tags.findIndex((earlier) => isSameTag(earlier, tag)) === index);
}

/** children は、1 つ下の階層のタグ。 */
export type TagNode = { tag: TagPath; count: number; children: TagNode[] };

/**
 * parent の 1 つ下の階層から組み立てる。count は、そのタグか、その下のタグを持つ UC の数。
 * 並びは UC の多い順で、同じ数なら名前の順。書き方が分かれているタグは、最初の UC の書き方で出す。
 */
export function buildTagTree(useCases: UseCase[], parent: TagPath = []): TagNode[] {
  const depth = parent.length + 1;
  const written = useCases.flatMap(({ tags }) => tags).filter((tag) => tag.length >= depth && isTagWithin(tag, parent));
  return withoutSameTags(written.map((tag) => tag.slice(0, depth)))
    .map((tag) => {
      const tagged = useCases.filter(({ tags }) => tags.some((candidate) => isTagWithin(candidate, tag)));
      return { tag, count: tagged.length, children: buildTagTree(tagged, tag) };
    })
    .sort((a, b) => b.count - a.count || byNaturalOrder(tagName(a.tag), tagName(b.tag)));
}

/** 名前が当てはまるタグと、その上と下のタグを残す。 */
export function searchTagTree(nodes: TagNode[], query: string): TagNode[] {
  return nodes.flatMap((node) => {
    const children = searchTagTree(node.children, query);
    return children.length > 0 || tagKey(node.tag).includes(tagKey(readTag(query))) ? [{ ...node, children }] : [];
  });
}

/** 親のすぐ後ろに、その下のタグが続く順に並べる。 */
export function flattenTagTree(nodes: TagNode[]): TagNode[] {
  return nodes.flatMap((node) => [node, ...flattenTagTree(node.children)]);
}
