import { createContext, use, useState } from 'react';
import { isFiltering, type DocumentFilter } from '../core/filter';
import { toggled } from './toggled';

export type GroupDisclosure = { isOpen: (id: string) => boolean; toggle: (id: string) => void };

export const GroupDisclosureContext = createContext<GroupDisclosure | null>(null);

export function useGroupDisclosure(): GroupDisclosure {
  const value = use(GroupDisclosureContext);
  if (!value) throw new Error('GroupDisclosureContext の外で使っています');
  return value;
}

/** 絞り込みで残ったものが閉じたまとまりに隠れないように、絞り込みの条件が変わるたびに、どのまとまりも開いた状態から始める。 */
export function useDisclosureUnderFilter(filter: DocumentFilter): GroupDisclosure {
  const [closedInFullList, setClosedInFullList] = useState(NONE);
  const [filtered, setFiltered] = useState({ filter, closed: NONE });
  if (!isFiltering(filter)) {
    return {
      isOpen: (id) => !closedInFullList.has(id),
      toggle: (id) => setClosedInFullList((closed) => toggled(closed, id)),
    };
  }
  const closed = filtered.filter === filter ? filtered.closed : NONE;
  return {
    isOpen: (id) => !closed.has(id),
    toggle: (id) => setFiltered({ filter, closed: toggled(closed, id) }),
  };
}

const NONE: ReadonlySet<string> = new Set();
