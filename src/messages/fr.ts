import type { Messages } from './messages';
import { pluralIn } from './pluralIn';

const plural = pluralIn('fr');
const quoted = (text: string) => `«\u00a0${text}\u00a0»`;

export const fr: Messages = {
  useCases: 'Cas d’utilisation',
  supportingDocuments: 'Documents annexes',
  tags: 'Tags',
  close: 'Fermer',
  back: 'Précédent',
  forward: 'Suivant',

  inParentheses: (text) => ` (${text})`,
  list: (items) => items.join(', '),
  fieldLabel: (label) => `${label}\u00a0:`,
  withLocation: (text, location) => `${text}\u00a0: ${location}`,

  nothingOpened: {
    title: 'Aucun emplacement à lire n’a été indiqué',
    beforeCommand: 'Exécutez ',
    command: 'uclens <répertoire>',
    afterCommand: ' dans Terminal.',
  },
  loadFailed: 'Chargement impossible',
  openFailed: (reason) => `Impossible d’ouvrir l’emplacement indiqué. L’emplacement actuel reste affiché (${reason})`,
  reloadFailed: (reason) => `Impossible de charger le contenu le plus récent. Le contenu chargé précédemment est affiché (${reason})`,
  noMarkdown: 'Il n’y a aucun fichier Markdown',
  noReadableMarkdown: 'Aucun fichier Markdown n’a pu être lu',
  unreadablePaths: (paths) => `Lecture impossible\u00a0: ${paths}`,
  documentGone: (path) => `Ce fichier a été déplacé ou supprimé (${path}). Choisissez un autre document dans la liste de gauche.`,

  currentLocation: 'Emplacement actuel',
  exportHtml: 'Exporter au format HTML…',
  findUseCase: 'Rechercher un cas d’utilisation',
  findUseCaseHint: 'Rechercher un cas d’utilisation par numéro, nom ou tag',
  noUseCaseFound: 'Aucun cas d’utilisation ne correspond',

  findInDocument: 'Rechercher dans ce document',
  findQuery: 'Texte à rechercher',
  previousMatch: 'Résultat précédent',
  nextMatch: 'Résultat suivant',
  closeFind: 'Fermer la recherche',
  noMatch: 'Introuvable',
  matchCount: (count) => plural(count, 'résultat', 'résultats'),

  textSizeAndWidth: 'Taille et largeur du texte',
  textSize: 'Taille du texte',
  smallerText: 'Réduire le texte',
  largerText: 'Agrandir le texte',
  textWidth: 'Largeur du texte',
  measures: { narrow: 'Étroite', standard: 'Standard', wide: 'Large' },

  filterList: 'Filtrer la liste',
  filterListHint: 'Filtrer par numéro, nom ou tag',
  filterByKind: 'Filtrer par type',
  showOnlyKind: (kind) => `Afficher uniquement ${quoted(kind)} dans la liste`,
  stopShowingOnlyKind: (kind) => `Ne plus afficher uniquement ${quoted(kind)}`,
  kindNotPresent: (kind) => `Aucun élément ${quoted(kind)} dans l’emplacement ouvert`,
  filteredUseCases: (shown, all) => `${shown} cas d’utilisation sur ${all}`,
  filteredSupportingDocuments: (shown, all) => `${plural(shown, 'document annexe', 'documents annexes')} sur ${all}`,
  clearFilter: 'Effacer les filtres',
  selectedTags: 'Tags sélectionnés',
  nothingFound: 'Aucun résultat',
  useCasesAndSupportingDocuments: 'Cas d’utilisation et documents annexes',
  unreadable: 'Lecture impossible',

  findTag: 'Rechercher un tag par nom',
  noTagFound: 'Aucun tag ne correspond',
  filterByTag: (tag) => `Filtrer la liste par ${quoted(tag)}`,
  stopFilteringByTag: (tag) => `Ne plus filtrer par ${quoted(tag)}`,
  tagsUnder: (tag) => `Tags sous ${quoted(tag)}`,
  showMoreTags: (count) => `En afficher ${count} de plus`,
  showFewerTags: 'Afficher uniquement les plus utilisés',

  levels: {
    highSummary: { name: 'Résumé très général', metaphor: 'nuage' },
    summary: { name: 'Résumé', metaphor: 'cerf-volant' },
    userGoal: { name: 'Objectif utilisateur', metaphor: 'niveau de la mer' },
    subfunction: { name: 'Sous-fonction', metaphor: 'poisson' },
    lowSubfunction: { name: 'Sous-fonction basse', metaphor: 'palourde' },
  },
  unknownLevel: 'Niveau inconnu',

  scope: (name) => `Portée\u00a0: ${name}`,
  actorsAndBoundary: 'Acteurs et limite',
  showActorsAndBoundary: 'Afficher les acteurs et la limite dans un schéma',
  hideActorsAndBoundary: 'Masquer les acteurs et la limite',

  scenarioView: 'Affichage du scénario',
  flow: 'Flux',
  sourceOrder: 'Tel qu’écrit',
  atAnyStep: 'À n’importe quelle étape',
  shownAsWritten: (reason) => `Affiché tel qu’écrit, car l’affichage en branches est impossible (${reason})`,
  unparsedReason: (reason) => {
    switch (reason.kind) {
      case 'noSteps':
        return 'il n’y a pas d’étapes numérotées';
      case 'noExtensions':
        return 'il n’y a pas d’extensions numérotées';
      case 'repeatedStep':
        return `l’étape ${reason.number} apparaît plusieurs fois`;
      case 'repeatedExtension':
        return `${reason.id} apparaît plusieurs fois`;
      case 'missingBranch':
        return `l’extension ${reason.branch}, dont dépend ${reason.id}, est absente`;
      case 'unreadableNumber':
        return `une ligne porte le numéro ${quoted(reason.number)}, qui ne peut pas être interprété`;
      case 'paragraphBetweenNumbers':
        return 'un autre paragraphe se trouve entre les lignes numérotées';
      case 'commentInNumbers':
        return 'un commentaire se trouve entre les lignes numérotées';
      case 'unclosedCodeBlock':
        return 'impossible de déterminer le début et la fin d’un bloc de code';
    }
  },

  documentView: 'Basculer entre texte et figures',
  text: 'Texte',
  hierarchy: 'Hiérarchie',
  graph: 'Graphe',
  wholeGraph: 'Graphe complet',
  linksAmongDocuments: 'Liens entre les documents',
  linksOfDocument: 'Liens de ce document',
  wholeHierarchy: 'Hiérarchie complète',
  parentAndChild: 'Parent et enfant',
  reference: 'Référence',

  relations: 'Relations avec les autres documents',
  parentsAndChildren: 'Parents et enfants',
  referencedBy: 'Référencé par',
  reading: 'En lecture',
  inferredFromStep: 'déduit d’un lien dans une étape',
  callingNumbers: ({ steps, extensions }) =>
    [
      ...(steps.length > 0 ? [`${steps.length === 1 ? 'Étape' : 'Étapes'} ${steps.join(', ')}`] : []),
      ...(extensions.length > 0 ? [`Ext. ${extensions.join(', ')}`] : []),
    ].join('\u00a0; '),

  image: { before: '[Image\u00a0: ', after: ']' },
  blockedLinks: {
    outside: { label: 'En dehors', explanation: 'Le fichier est en dehors de l’emplacement chargé et ne peut donc pas être ouvert' },
    missing: { label: 'Lien rompu', explanation: 'Le fichier lié n’existe pas' },
    unverifiable: { label: 'Non inclus', explanation: 'Le fichier n’est pas inclus dans ce HTML ou le lien est un chemin absolu\u00a0; il ne peut donc pas être ouvert' },
    external: { label: 'Externe', explanation: 'Les pages externes ne sont pas ouvertes' },
  },
  unavailableLink: 'Non disponible',
  unavailableReasons: {
    notMarkdown: 'Ce n’est pas du Markdown\u00a0; ouverture impossible',
    directory: 'C’est un répertoire\u00a0; ouverture impossible',
    skippedDirectory: 'Le fichier est dans un répertoire qui n’est pas chargé et ne peut donc pas être ouvert',
    unreadable: 'Lecture impossible\u00a0: vous n’avez pas l’autorisation, ce n’est pas un document UTF-8 ou le fichier vers lequel il pointe n’existe pas',
  },
};
