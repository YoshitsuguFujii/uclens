import type { Destination } from '../core/model';

/** 開いている場所を、URL の # の後ろに置く形にする。 */
export function addressOf(destination: Destination): string {
  const path = destination.path.split('/').map(encodeURIComponent).join('/');
  const part = partOf(destination);
  return part === null ? path : `${path}?${new URLSearchParams(part)}`;
}

/** 場所として読めなければ null。 */
export function destinationAt(hash: string): Destination | null {
  const [encodedPath = '', query = ''] = hash.replace(/^#/, '').split('?');
  const path = decoded(encodedPath);
  if (path === null || path === '') return null;
  const part = new URLSearchParams(query);
  const step = part.get('step');
  if (step !== null) return { kind: 'step', path, number: step };
  const extension = part.get('extension');
  if (extension !== null) return { kind: 'extension', path, id: extension };
  return { kind: 'document', path, fragment: part.get('heading') };
}

function partOf(destination: Destination): Record<string, string> | null {
  switch (destination.kind) {
    case 'step':
      return { step: destination.number };
    case 'extension':
      return { extension: destination.id };
    case 'document':
      return destination.fragment === null ? null : { heading: destination.fragment };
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
