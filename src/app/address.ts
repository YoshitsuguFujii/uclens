import type { Figure, Place } from './history';

const FIGURES = new Map<string | null, Figure['kind']>([['graph', 'graph'], ['hierarchy', 'hierarchy'], ['whole-graph', 'wholeGraph']]);

/** 開いている場所を、URL の # の後ろに置く形にする。 */
export function addressOf(place: Place): string {
  const path = place.path.split('/').map(encodeURIComponent).join('/');
  const part = partOf(place);
  return part === null ? path : `${path}?${new URLSearchParams(part)}`;
}

export function placeAt(hash: string): Place | null {
  const [encodedPath = '', query = ''] = hash.replace(/^#/, '').split('?');
  const path = decoded(encodedPath);
  if (path === null || path === '') return null;
  const part = new URLSearchParams(query);
  const figure = FIGURES.get(part.get('view'));
  if (figure) return { kind: figure, path };
  const step = part.get('step');
  if (step !== null) return { kind: 'step', path, number: step };
  const extension = part.get('extension');
  if (extension !== null) return { kind: 'extension', path, id: extension };
  return { kind: 'document', path, fragment: part.get('heading') };
}

function partOf(place: Place): Record<string, string> | null {
  switch (place.kind) {
    case 'step':
      return { step: place.number };
    case 'extension':
      return { extension: place.id };
    case 'document':
      return place.fragment === null ? null : { heading: place.fragment };
    case 'graph':
    case 'hierarchy':
      return { view: place.kind };
    case 'wholeGraph':
      return { view: 'whole-graph' };
  }
}

// 手で書き換えた URL では、% の後ろが文字にならないことがある
function decoded(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}
