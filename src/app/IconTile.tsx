import { FolderClosed } from 'lucide-react';
import type { ReactNode } from 'react';
import type { PlainDocument, UseCase } from '../core/model';
import { DocumentIcon } from './icons';
import { LevelMark, LEVELS } from './level';

/** label は、アイコンだけが伝えていることの説明。すぐ隣の文字と同じことを言うだけなら付けない。 */
type IconTileProps = { look: string; label?: string; children: ReactNode };

function IconTile({ look, label, children }: IconTileProps) {
  const description = label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label, title: label };
  return (
    <span {...description} className={`grid size-[18px] flex-none place-items-center rounded-[5px] ${look}`}>
      {children}
    </span>
  );
}

export function DocumentTile({ document }: { document: UseCase | PlainDocument }) {
  if (document.kind === 'document') {
    return (
      <IconTile look="bg-document-surface text-document" label="補助資料">
        <DocumentIcon />
      </IconTile>
    );
  }
  const { level } = document;
  return (
    <IconTile look={level ? LEVELS[level].tile : 'bg-line text-faint'} label={level ? LEVELS[level].label : 'レベル不明'}>
      <LevelMark level={level} />
    </IconTile>
  );
}

export const FolderTile = () => (
  <IconTile look="bg-folder-surface text-folder">
    <FolderClosed size={13} />
  </IconTile>
);
