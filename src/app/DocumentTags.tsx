import type { ParsedDocument } from '../core/model';
import { tagKey } from '../core/tags';
import { TagChip } from './TagChip';

export function DocumentTags({ document }: { document: ParsedDocument }) {
  if (document.tags.length === 0) return null;
  return (
    <ul data-find-skip aria-label="タグ" className="mt-2 flex flex-wrap gap-1.5">
      {document.tags.map((tag) => (
        <li key={tagKey(tag)} className="flex max-w-full">
          <TagChip tag={tag} />
        </li>
      ))}
    </ul>
  );
}
