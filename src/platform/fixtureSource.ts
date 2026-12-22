import { fixtureSnapshot } from '../../fixtures';
import { createMemorySource } from './memorySource';

export const fixtureSource = createMemorySource(fixtureSnapshot);

import.meta.hot?.accept('../../fixtures', (module) => {
  if (module) fixtureSource.replace(module.fixtureSnapshot);
});
