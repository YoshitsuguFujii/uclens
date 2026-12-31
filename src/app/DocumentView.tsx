import type { PlainDocument } from '../core/model';
import { DocumentTags } from './DocumentTags';
import { Markdown, MarkdownWithTitle } from './Markdown';
import { ViewSwitch, type GraphDisclosure } from './ViewSwitch';

export function DocumentView({ document, localGraph }: { document: PlainDocument; localGraph: GraphDisclosure }) {
  return (
    <article className="reading reading-document">
      <div className="mb-3 print:hidden">
        <ViewSwitch graph={localGraph} />
      </div>
      {document.tags.length > 0 || localGraph.isOpen ? (
        <MarkdownWithTitle
          source={document.source}
          document={document}
          belowTitle={<DocumentTags document={document} />}
          hidesAfterTitleOnScreen={localGraph.isOpen}
        />
      ) : (
        <Markdown source={document.source} document={document} />
      )}
    </article>
  );
}
