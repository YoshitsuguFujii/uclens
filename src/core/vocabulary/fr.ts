import type { Vocabulary } from './vocabulary';

export const fr: Vocabulary = {
  fieldLabels: {
    level: ['niveau', "niveau d'objectif"],
    primaryActor: ['acteur principal', 'acteur primaire'],
    secondaryActor: ['acteur secondaire', 'acteurs secondaires', 'acteurs de soutien'],
    scope: ['portée', 'portée de conception'],
    upperUseCase: ["cas d'utilisation parent", "cas d'utilisation supérieur"],
    lowerUseCase: ["sous-cas d'utilisation"],
  },
  levelNames: {
    highSummary: ['résumé très général'],
    summary: ['stratégique', 'résumé'],
    userGoal: ['objectif utilisateur', 'utilisateur'],
    subfunction: ['sous-fonction'],
    lowSubfunction: ['trop détaillé', 'sous-fonction basse'],
  },
  levelMetaphors: {
    highSummary: ['nuage'],
    summary: ['cerf-volant'],
    userGoal: ['niveau de la mer'],
    subfunction: ['poisson', 'poisson sous la mer'],
    lowSubfunction: ['coquillage au fond de la mer', 'palourde'],
  },
  levelFillers: ['niveau'],
  levelConjunctions: ['ou', 'et'],
  headings: {
    mainScenario: ['scénario nominal', 'scénario principal'],
    extensions: ['extensions', 'scénario alternatif', 'scénarios alternatifs', 'enchaînements alternatifs'],
  },
  stepWords: ['étape', 'étapes'],
  extensionWords: ['extension', 'extensions'],
  ownerSuffixes: [],
  anyLaterUseCaseMayOwnNumber: true,
  referenceConjunctions: ['et', 'ou'],
};
