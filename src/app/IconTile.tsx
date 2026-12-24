import type { ReactNode } from 'react';
import type { PlainDocument, UseCase } from '../core/model';
import { DocumentIcon, FolderIcon } from './icons';
import { LevelMark, LEVELS } from './level';

/** label は、アイコンだけが伝えていることの説明。すぐ隣の文字と同じことを言うだけなら付けない。 */
type IconTileProps = { color: string; label?: string; children: ReactNode };

function IconTile({ color, label, children }: IconTileProps) {
  const description = label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label, title: label };
  return (
    <span {...description} className={`grid size-[18px] flex-none place-items-center rounded-[5px] bg-current/20 ${color}`}>
      {children}
    </span>
  );
}

export function DocumentTile({ document }: { document: UseCase | PlainDocument }) {
  if (document.kind === 'document') {
    return (
      <IconTile color="text-document" label="補助資料">
        <DocumentIcon />
      </IconTile>
    );
  }
  const { level } = document;
  return (
    <IconTile color={level ? LEVELS[level].color : 'text-faint'} label={level ? LEVELS[level].label : 'レベル不明'}>
      <LevelMark level={level} />
    </IconTile>
  );
}

export const FolderTile = () => (
  <IconTile color="text-folder">
    <FolderIcon />
  </IconTile>
);
