import type { Vocabulary } from './vocabulary';

export const de: Vocabulary = {
  fieldLabels: {
    level: ['Zielebene', 'Ebene'],
    primaryActor: ['Primärakteur', 'Primärer Akteur', 'Hauptakteur'],
    secondaryActor: ['Sekundäre Akteure', 'Unterstützender Akteur', 'Unterstützende Akteure'],
    scope: ['Umfang', 'Design-Umfang'],
    upperUseCase: ['Übergeordneter Use Case', 'Übergeordneter Anwendungsfall'],
    lowerUseCase: ['Untergeordnete Use Cases', 'Untergeordnete Anwendungsfälle', 'Nachgeordnete Use Cases'],
  },
  levelNames: {
    highSummary: ['Sehr grober Überblick'],
    summary: ['Überblick', 'Überblicksebene'],
    userGoal: ['Anwenderziel', 'Anwenderziele'],
    subfunction: ['Subfunktion', 'Subfunktionen'],
    lowSubfunction: ['Untere Subfunktion', 'Zu niedrig'],
  },
  levelMetaphors: {
    highSummary: ['Wolke'],
    summary: ['Drachen'],
    userGoal: ['Wellenebene', 'Meeresspiegel'],
    subfunction: ['Fisch'],
    lowSubfunction: ['Muschel'],
  },
  levelFillers: ['Ebene'],
  levelConjunctions: ['oder', 'und'],
  headings: {
    mainScenario: ['Standardablauf', 'Hauptszenario'],
    extensions: ['Erweiterungen', 'Alternativabläufe', 'Alternativszenarien', 'Alternative Szenarien', 'Alternative Ablaufschritte'],
  },
  stepWords: ['Schritt', 'Schritte', 'Schritten'],
  extensionWords: ['Erweiterung', 'Erweiterungen'],
  ownerSuffixes: [],
  anyLaterUseCaseMayOwnNumber: true,
  referenceConjunctions: ['und', 'oder'],
};
