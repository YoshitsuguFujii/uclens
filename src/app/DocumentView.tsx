import type { PlainDocument } from '../core/model';
import { DocumentTags } from './DocumentTags';
import { Markdown, MarkdownWithTitle } from './Markdown';
import { ViewSwitch, type PaneChoice } from './ViewSwitch';

export function DocumentView({ document, pane }: { document: PlainDocument; pane: PaneChoice }) {
  return (
    <article className="reading reading-document">
      <div className="mb-3 print:hidden">
        <ViewSwitch choice={pane} />
      </div>
      {document.tags.length > 0 || pane.shown !== 'text' ? (
        <MarkdownWithTitle
          source={document.source}
          document={document}
          belowTitle={<DocumentTags document={document} />}
          hidesAfterTitleOnScreen={pane.shown !== 'text'}
        />
      ) : (
        <Markdown source={document.source} document={document} />
      )}
    </article>
  );
}
