import type { Messages } from './messages';
import { pluralIn } from './pluralIn';

const plural = pluralIn('es');

export const es: Messages = {
  useCases: 'Casos de uso',
  supportingDocuments: 'Documentos de apoyo',
  tags: 'Etiquetas',
  close: 'Cerrar',
  back: 'Atrás',
  forward: 'Adelante',

  inParentheses: (text) => ` (${text})`,
  list: (items) => items.join(', '),
  fieldLabel: (label) => `${label}:`,
  withLocation: (text, location) => `${text}: ${location}`,

  nothingOpened: {
    title: 'No se ha indicado ninguna ubicación para leer',
    beforeCommand: 'Ejecuta ',
    command: 'uclens <directorio>',
    afterCommand: ' en Terminal.',
  },
  loadFailed: 'No se ha podido cargar',
  openFailed: (reason) => `No se ha podido abrir la ubicación indicada. Se sigue mostrando la ubicación actual (${reason})`,
  reloadFailed: (reason) => `No se ha podido cargar el contenido más reciente. Se muestra el contenido cargado antes (${reason})`,
  noMarkdown: 'No hay archivos Markdown',
  noReadableMarkdown: 'No se ha podido leer ningún archivo Markdown',
  unreadablePaths: (paths) => `No se ha podido leer: ${paths}`,
  documentGone: (path) => `Este archivo se ha movido o eliminado (${path}). Elige otro documento en la lista de la izquierda.`,

  currentLocation: 'Ubicación actual',
  exportHtml: 'Exportar como HTML…',
  findUseCase: 'Buscar caso de uso',
  findUseCaseHint: 'Buscar un caso de uso por número, nombre o etiqueta',
  noUseCaseFound: 'Ningún caso de uso coincide',

  findInDocument: 'Buscar en este documento',
  findQuery: 'Texto que buscar',
  previousMatch: 'Coincidencia anterior',
  nextMatch: 'Coincidencia siguiente',
  closeFind: 'Cerrar la búsqueda',
  noMatch: 'No encontrado',
  matchCount: (count) => plural(count, 'coincidencia', 'coincidencias'),

  textSizeAndWidth: 'Tamaño y ancho del texto',
  textSize: 'Tamaño del texto',
  smallerText: 'Reducir el texto',
  largerText: 'Ampliar el texto',
  textWidth: 'Ancho del texto',
  measures: { narrow: 'Estrecho', standard: 'Estándar', wide: 'Ancho' },

  filterList: 'Filtrar la lista',
  filterListHint: 'Filtrar por número, nombre o etiqueta',
  filterByKind: 'Filtrar por tipo',
  showOnlyKind: (kind) => `Mostrar solo “${kind}” en la lista`,
  stopShowingOnlyKind: (kind) => `Dejar de mostrar solo “${kind}”`,
  kindNotPresent: (kind) => `En la ubicación abierta no hay “${kind}”`,
  filteredUseCases: (shown, all) => `${shown} de ${plural(all, 'caso de uso', 'casos de uso')}`,
  filteredSupportingDocuments: (shown, all) => `${shown} de ${plural(all, 'documento de apoyo', 'documentos de apoyo')}`,
  clearFilter: 'Borrar filtros',
  selectedTags: 'Etiquetas seleccionadas',
  nothingFound: 'No hay coincidencias',
  useCasesAndSupportingDocuments: 'Casos de uso y documentos de apoyo',
  unreadable: 'No se han podido leer',

  findTag: 'Buscar etiqueta por nombre',
  noTagFound: 'Ninguna etiqueta coincide',
  filterByTag: (tag) => `Filtrar la lista por “${tag}”`,
  stopFilteringByTag: (tag) => `Dejar de filtrar por “${tag}”`,
  tagsUnder: (tag) => `Etiquetas dentro de “${tag}”`,
  showMoreTags: (count) => `Mostrar ${count} más`,
  showFewerTags: 'Mostrar solo las más usadas',

  levels: {
    highSummary: { name: 'Resumen muy general', metaphor: 'nube' },
    summary: { name: 'Resumen', metaphor: 'cometa' },
    userGoal: { name: 'Meta de usuario', metaphor: 'nivel del mar' },
    subfunction: { name: 'Subfunción', metaphor: 'pez' },
    lowSubfunction: { name: 'Subfunción inferior', metaphor: 'almeja' },
  },
  unknownLevel: 'Nivel desconocido',

  scope: (name) => `Alcance: ${name}`,
  actorsAndBoundary: 'Actores y límite',
  showActorsAndBoundary: 'Mostrar los actores y el límite en un diagrama',
  hideActorsAndBoundary: 'Ocultar los actores y el límite',

  scenarioView: 'Cómo mostrar el escenario',
  flow: 'Flujo',
  sourceOrder: 'Como está escrito',
  atAnyStep: 'En cualquier paso',
  shownAsWritten: (reason) => `Se muestra como está escrito porque no se puede mostrar en ramas (${reason})`,
  unparsedReason: (reason) => {
    switch (reason.kind) {
      case 'noSteps':
        return 'no hay pasos numerados';
      case 'noExtensions':
        return 'no hay extensiones numeradas';
      case 'repeatedStep':
        return `el paso ${reason.number} aparece más de una vez`;
      case 'repeatedExtension':
        return `${reason.id} aparece más de una vez`;
      case 'missingBranch':
        return `falta ${reason.branch}, a la que pertenece ${reason.id}`;
      case 'unreadableNumber':
        return `una línea tiene el número “${reason.number}”, que no se puede interpretar`;
      case 'paragraphBetweenNumbers':
        return 'hay otro párrafo entre las líneas numeradas';
      case 'commentInNumbers':
        return 'hay un comentario entre las líneas numeradas';
      case 'unclosedCodeBlock':
        return 'no se puede determinar dónde empieza y termina un bloque de código';
    }
  },

  documentView: 'Cambiar entre texto y figuras',
  text: 'Texto',
  hierarchy: 'Jerarquía',
  graph: 'Grafo',
  wholeGraph: 'Grafo completo',
  linksAmongDocuments: 'Enlaces entre los documentos',
  linksOfDocument: 'Enlaces de este documento',
  wholeHierarchy: 'Jerarquía completa',
  parentAndChild: 'Superior e inferior',
  reference: 'Referencia',

  relations: 'Relaciones con otros documentos',
  parentsAndChildren: 'Superiores e inferiores',
  referencedBy: 'Referenciado por',
  reading: 'Leyendo',
  inferredFromStep: 'deducido de un enlace en un paso',
  callingNumbers: ({ steps, extensions }) =>
    [
      ...(steps.length > 0 ? [`${steps.length === 1 ? 'Paso' : 'Pasos'} ${steps.join(', ')}`] : []),
      ...(extensions.length > 0 ? [`Ext. ${extensions.join(', ')}`] : []),
    ].join('; '),

  image: { before: '[Imagen: ', after: ']' },
  blockedLinks: {
    outside: { label: 'Fuera', explanation: 'Está fuera de la ubicación cargada, así que no se puede abrir' },
    missing: { label: 'Enlace roto', explanation: 'El archivo enlazado no existe' },
    unverifiable: { label: 'No incluido', explanation: 'No está incluido en este HTML o está escrito como ruta absoluta, así que no se puede abrir' },
    external: { label: 'Externo', explanation: 'Las páginas externas no se abren' },
  },
  unavailableLink: 'No disponible',
  unavailableReasons: {
    notMarkdown: 'No es Markdown, así que no se puede abrir',
    directory: 'Es un directorio, así que no se puede abrir',
    skippedDirectory: 'Está en un directorio que no se carga, así que no se puede abrir',
    unreadable: 'No se ha podido leer porque no tienes permiso, no es un documento UTF-8 o el archivo al que enlaza no existe',
  },
};
