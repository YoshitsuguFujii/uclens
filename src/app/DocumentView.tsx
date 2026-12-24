import type { PlainDocument } from '../core/model';
import { DocumentTags } from './DocumentTags';
import { Markdown, MarkdownWithTitle } from './Markdown';

export function DocumentView({ document }: { document: PlainDocument }) {
  return (
    <article className="reading reading-document">
      {document.tags.length > 0 ? (
        <MarkdownWithTitle source={document.source} document={document} belowTitle={<DocumentTags document={document} />} />
      ) : (
        <Markdown source={document.source} document={document} />
      )}
    </article>
  );
}
