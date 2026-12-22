import type { PlainDocument } from '../core/model';
import { Markdown } from './Markdown';

export function DocumentView({ document }: { document: PlainDocument }) {
  return (
    <article className="reading reading-document">
      <Markdown source={document.source} document={document} />
    </article>
  );
}
