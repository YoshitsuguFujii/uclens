import { useMemo } from 'react';
import { surroundingsOf } from '../core/workspace';
import { useReader } from './ReaderContext';
import { RelationsRail } from './RelationsRail';
import { UseCaseView, type UseCaseViewProps } from './UseCaseView';

export function UseCasePage(props: UseCaseViewProps) {
  const { workspace } = useReader();
  const { path } = props.useCase;
  const surroundings = useMemo(() => surroundingsOf(workspace, path), [workspace, path]);
  const hasRelations = Object.values(surroundings).some((relations) => relations.length > 0);
  return (
    <div className="flex gap-8 max-xl:flex-col max-xl:items-center">
      <div className="reading reading-use-case xl:mx-auto">
        <UseCaseView {...props} />
      </div>
      {hasRelations && <RelationsRail useCase={props.useCase} surroundings={surroundings} isHidden={props.pane.shown !== 'text'} />}
    </div>
  );
}
