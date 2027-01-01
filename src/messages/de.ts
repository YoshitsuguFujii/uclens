import type { Messages } from './messages';
import { pluralIn } from './pluralIn';

const plural = pluralIn('de');

export const de: Messages = {
  useCases: 'Use Cases',
  supportingDocuments: 'Begleitdokumente',
  tags: 'Tags',
  close: 'Schließen',
  back: 'Zurück',
  forward: 'Vorwärts',

  inParentheses: (text) => ` (${text})`,
  list: (items) => items.join(', '),
  fieldLabel: (label) => `${label}:`,
  withLocation: (text, location) => `${text}: ${location}`,

  nothingOpened: {
    title: 'Es wurde kein Ort zum Lesen angegeben',
    beforeCommand: 'Führe im Terminal ',
    command: 'uclens <Verzeichnis>',
    afterCommand: ' aus.',
  },
  loadFailed: 'Laden nicht möglich',
  openFailed: (reason) => `Der angegebene Ort konnte nicht geöffnet werden. Der aktuelle Ort wird weiterhin angezeigt (${reason})`,
  reloadFailed: (reason) => `Der neueste Inhalt konnte nicht geladen werden. Der zuvor geladene Inhalt wird angezeigt (${reason})`,
  noMarkdown: 'Keine Markdown-Dateien vorhanden',
  noReadableMarkdown: 'Keine der Markdown-Dateien konnte gelesen werden',
  unreadablePaths: (paths) => `Nicht lesbar: ${paths}`,
  documentGone: (path) => `Diese Datei wurde bewegt oder gelöscht (${path}). Wähle links in der Liste ein anderes Dokument aus.`,

  currentLocation: 'Aktueller Ort',
  exportHtml: 'Als HTML exportieren\u00a0…',
  findUseCase: 'Use Case suchen',
  findUseCaseHint: 'Use Case nach Nummer, Name oder Tag suchen',
  noUseCaseFound: 'Keine passenden Use Cases',

  findInDocument: 'In diesem Dokument suchen',
  findQuery: 'Suchtext',
  previousMatch: 'Vorheriger Treffer',
  nextMatch: 'Nächster Treffer',
  closeFind: 'Suche schließen',
  noMatch: 'Nicht gefunden',
  matchCount: (count) => `${count} Treffer`,

  textSizeAndWidth: 'Textgröße und -breite',
  textSize: 'Textgröße',
  smallerText: 'Text verkleinern',
  largerText: 'Text vergrößern',
  textWidth: 'Textbreite',
  measures: { narrow: 'Schmal', standard: 'Standard', wide: 'Breit' },

  filterList: 'Liste filtern',
  filterListHint: 'Nach Nummer, Name oder Tag filtern',
  filterByKind: 'Nach Art filtern',
  showOnlyKind: (kind) => `Nur „${kind}“ in der Liste anzeigen`,
  stopShowingOnlyKind: (kind) => `Nicht mehr nur „${kind}“ anzeigen`,
  kindNotPresent: (kind) => `„${kind}“ ist am geöffneten Ort nicht vorhanden`,
  filteredUseCases: (shown, all) => `${shown} von ${plural(all, 'Use Case', 'Use Cases')}`,
  filteredSupportingDocuments: (shown, all) => `${shown} von ${plural(all, 'Begleitdokument', 'Begleitdokumenten')}`,
  clearFilter: 'Filter löschen',
  selectedTags: 'Ausgewählte Tags',
  nothingFound: 'Keine Treffer',
  useCasesAndSupportingDocuments: 'Use Cases und Begleitdokumente',
  unreadable: 'Nicht lesbar',

  findTag: 'Tag nach Name suchen',
  noTagFound: 'Keine passenden Tags',
  filterByTag: (tag) => `Liste nach „${tag}“ filtern`,
  stopFilteringByTag: (tag) => `Nicht mehr nach „${tag}“ filtern`,
  tagsUnder: (tag) => `Tags unter „${tag}“`,
  showMoreTags: (count) => `${plural(count, 'weiteres', 'weitere')} anzeigen`,
  showFewerTags: 'Nur die häufigsten anzeigen',

  levels: {
    highSummary: { name: 'Sehr grober Überblick', metaphor: 'Wolke' },
    summary: { name: 'Überblick', metaphor: 'Drachen' },
    userGoal: { name: 'Anwenderziel', metaphor: 'Meeresspiegel' },
    subfunction: { name: 'Subfunktion', metaphor: 'Fisch' },
    lowSubfunction: { name: 'Untere Subfunktion', metaphor: 'Muschel' },
  },
  unknownLevel: 'Unbekannte Ebene',

  scope: (name) => `Umfang: ${name}`,
  actorsAndBoundary: 'Akteure und Grenze',
  showActorsAndBoundary: 'Akteure und Grenze im Diagramm anzeigen',
  hideActorsAndBoundary: 'Akteure und Grenze ausblenden',

  scenarioView: 'Darstellung des Szenarios',
  flow: 'Ablauf',
  sourceOrder: 'Wie geschrieben',
  atAnyStep: 'In einem beliebigen Schritt',
  shownAsWritten: (reason) => `Wird wie geschrieben angezeigt, da keine Darstellung als Verzweigung möglich ist (${reason})`,
  unparsedReason: (reason) => {
    switch (reason.kind) {
      case 'noSteps':
        return 'es gibt keine nummerierten Schritte';
      case 'noExtensions':
        return 'es gibt keine nummerierten Erweiterungen';
      case 'repeatedStep':
        return `Schritt ${reason.number} kommt mehrmals vor`;
      case 'repeatedExtension':
        return `${reason.id} kommt mehrmals vor`;
      case 'missingBranch':
        return `die Erweiterung ${reason.branch}, zu der ${reason.id} gehört, fehlt`;
      case 'unreadableNumber':
        return `eine Zeile hat die Nummer „${reason.number}“, die nicht gelesen werden kann`;
      case 'paragraphBetweenNumbers':
        return 'zwischen den nummerierten Zeilen steht ein anderer Absatz';
      case 'commentInNumbers':
        return 'zwischen den nummerierten Zeilen steht ein Kommentar';
      case 'unclosedCodeBlock':
        return 'Anfang und Ende eines Codeblocks sind nicht erkennbar';
    }
  },

  documentView: 'Zwischen Text und Abbildungen wechseln',
  text: 'Text',
  hierarchy: 'Hierarchie',
  graph: 'Graph',
  wholeGraph: 'Gesamtgraph',
  linksAmongDocuments: 'Verbindungen zwischen den Dokumenten',
  linksOfDocument: 'Verbindungen dieses Dokuments',
  wholeHierarchy: 'Gesamte Hierarchie',
  parentAndChild: 'Über- und untergeordnet',
  reference: 'Verweis',

  relations: 'Beziehungen zu anderen Dokumenten',
  parentsAndChildren: 'Über- und untergeordnet',
  referencedBy: 'Verweise hierher',
  reading: 'Geöffnet',
  inferredFromStep: 'aus einem Link in einem Schritt abgeleitet',
  callingNumbers: ({ steps, extensions }) =>
    [
      ...(steps.length > 0 ? [`${steps.length === 1 ? 'Schritt' : 'Schritte'} ${steps.join(', ')}`] : []),
      ...(extensions.length > 0 ? [`Erw. ${extensions.join(', ')}`] : []),
    ].join('; '),

  image: { before: '[Bild: ', after: ']' },
  blockedLinks: {
    outside: { label: 'Außerhalb', explanation: 'Liegt außerhalb des geladenen Orts und kann daher nicht geöffnet werden' },
    missing: { label: 'Defekter Link', explanation: 'Die verlinkte Datei existiert nicht' },
    unverifiable: { label: 'Nicht enthalten', explanation: 'Ist als absoluter Pfad angegeben oder nicht in diesem HTML enthalten und kann daher nicht geöffnet werden' },
    external: { label: 'Extern', explanation: 'Externe Seiten werden nicht geöffnet' },
  },
  unavailableLink: 'Nicht verfügbar',
  unavailableReasons: {
    notMarkdown: 'Ist kein Markdown und kann daher nicht geöffnet werden',
    directory: 'Ist ein Verzeichnis und kann daher nicht geöffnet werden',
    skippedDirectory: 'Liegt in einem Verzeichnis, das nicht geladen wird, und kann daher nicht geöffnet werden',
    unreadable: 'Konnte nicht gelesen werden, da die Zugriffsrechte fehlen, es kein UTF-8-Dokument ist oder die verlinkte Datei nicht existiert',
  },
};
