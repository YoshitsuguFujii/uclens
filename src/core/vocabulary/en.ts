import type { Vocabulary } from './vocabulary';

export const en: Vocabulary = {
  fieldLabels: {
    level: ['level', 'goal level'],
    primaryActor: ['primary actor'],
    secondaryActor: ['secondary actor', 'secondary actors', 'supporting actor', 'supporting actors'],
    scope: ['scope'],
    upperUseCase: ['parent use case'],
    lowerUseCase: ['child use cases'],
  },
  levelNames: {
    highSummary: ['very high summary', 'very high level summary'],
    summary: ['summary'],
    userGoal: ['user goal'],
    subfunction: ['subfunction'],
    lowSubfunction: ['lower subfunction', 'too low'],
  },
  levelMetaphors: { highSummary: ['cloud'], summary: ['kite'], userGoal: ['sea level'], subfunction: ['fish'], lowSubfunction: ['clam'] },
  levelFillers: ['level'],
  levelConjunctions: ['or', 'and'],
  headings: { mainScenario: ['main success scenario', 'basic flow'], extensions: ['extensions'] },
  stepWords: ['step', 'steps'],
  extensionWords: ['extension', 'extensions'],
  ownerSuffixes: [],
  anyLaterUseCaseMayOwnNumber: false,
  referenceConjunctions: [],
};
