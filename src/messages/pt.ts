import type { Messages } from './messages';
import { pluralIn } from './pluralIn';

const plural = pluralIn('pt');

export const pt: Messages = {
  useCases: 'Casos de uso',
  supportingDocuments: 'Documentos de apoio',
  tags: 'Etiquetas',
  close: 'Fechar',
  back: 'Voltar',
  forward: 'Avançar',

  inParentheses: (text) => ` (${text})`,
  list: (items) => items.join(', '),
  fieldLabel: (label) => `${label}:`,
  withLocation: (text, location) => `${text}: ${location}`,

  nothingOpened: {
    title: 'Nenhum local para leitura foi informado',
    beforeCommand: 'Execute ',
    command: 'uclens <diretório>',
    afterCommand: ' no Terminal.',
  },
  loadFailed: 'Não foi possível carregar',
  openFailed: (reason) => `Não foi possível abrir o local informado. O local atual continua sendo exibido (${reason})`,
  reloadFailed: (reason) => `Não foi possível carregar o conteúdo mais recente. O conteúdo carregado antes está sendo exibido (${reason})`,
  noMarkdown: 'Não há arquivos Markdown',
  noReadableMarkdown: 'Nenhum arquivo Markdown pôde ser lido',
  unreadablePaths: (paths) => `Não foi possível ler: ${paths}`,
  documentGone: (path) => `Este arquivo foi movido ou apagado (${path}). Escolha outro documento na lista à esquerda.`,

  currentLocation: 'Local atual',
  exportHtml: 'Exportar como HTML…',
  findUseCase: 'Buscar caso de uso',
  findUseCaseHint: 'Buscar um caso de uso por número, nome ou etiqueta',
  noUseCaseFound: 'Nenhum caso de uso corresponde',

  findInDocument: 'Buscar neste documento',
  findQuery: 'Texto a buscar',
  previousMatch: 'Resultado anterior',
  nextMatch: 'Próximo resultado',
  closeFind: 'Fechar busca',
  noMatch: 'Não encontrado',
  matchCount: (count) => plural(count, 'resultado', 'resultados'),

  textSizeAndWidth: 'Tamanho e largura do texto',
  textSize: 'Tamanho do texto',
  smallerText: 'Diminuir o texto',
  largerText: 'Aumentar o texto',
  textWidth: 'Largura do texto',
  measures: { narrow: 'Estreita', standard: 'Padrão', wide: 'Larga' },

  filterList: 'Filtrar a lista',
  filterListHint: 'Filtrar por número, nome ou etiqueta',
  filterByKind: 'Filtrar por tipo',
  showOnlyKind: (kind) => `Mostrar apenas “${kind}” na lista`,
  stopShowingOnlyKind: (kind) => `Deixar de mostrar apenas “${kind}”`,
  kindNotPresent: (kind) => `Não há “${kind}” no local aberto`,
  filteredUseCases: (shown, all) => `${shown} de ${plural(all, 'caso de uso', 'casos de uso')}`,
  filteredSupportingDocuments: (shown, all) => `${shown} de ${plural(all, 'documento de apoio', 'documentos de apoio')}`,
  clearFilter: 'Limpar filtros',
  selectedTags: 'Etiquetas selecionadas',
  nothingFound: 'Nenhum resultado',
  useCasesAndSupportingDocuments: 'Casos de uso e documentos de apoio',
  unreadable: 'Não puderam ser lidos',

  findTag: 'Buscar etiqueta por nome',
  noTagFound: 'Nenhuma etiqueta corresponde',
  filterByTag: (tag) => `Filtrar a lista por “${tag}”`,
  stopFilteringByTag: (tag) => `Deixar de filtrar por “${tag}”`,
  tagsUnder: (tag) => `Etiquetas em “${tag}”`,
  showMoreTags: (count) => `Mostrar mais ${count}`,
  showFewerTags: 'Mostrar apenas as mais usadas',

  levels: {
    highSummary: { name: 'Resumo muito geral', metaphor: 'nuvem' },
    summary: { name: 'Resumo', metaphor: 'pipa' },
    userGoal: { name: 'Meta do usuário', metaphor: 'nível do mar' },
    subfunction: { name: 'Subfunção', metaphor: 'peixe' },
    lowSubfunction: { name: 'Subfunção inferior', metaphor: 'marisco' },
  },
  unknownLevel: 'Nível desconhecido',

  scope: (name) => `Escopo: ${name}`,
  actorsAndBoundary: 'Atores e fronteira',
  showActorsAndBoundary: 'Mostrar atores e fronteira em um diagrama',
  hideActorsAndBoundary: 'Ocultar atores e fronteira',

  scenarioView: 'Como mostrar o cenário',
  flow: 'Fluxo',
  sourceOrder: 'Como escrito',
  atAnyStep: 'Em qualquer passo',
  shownAsWritten: (reason) => `Exibido como escrito porque não é possível mostrar em ramos (${reason})`,
  unparsedReason: (reason) => {
    switch (reason.kind) {
      case 'noSteps':
        return 'não há passos numerados';
      case 'noExtensions':
        return 'não há extensões numeradas';
      case 'repeatedStep':
        return `o passo ${reason.number} aparece mais de uma vez`;
      case 'repeatedExtension':
        return `${reason.id} aparece mais de uma vez`;
      case 'missingBranch':
        return `falta ${reason.branch}, a que ${reason.id} pertence`;
      case 'unreadableNumber':
        return `uma linha tem o número “${reason.number}”, que não pode ser interpretado`;
      case 'paragraphBetweenNumbers':
        return 'há outro parágrafo entre as linhas numeradas';
      case 'commentInNumbers':
        return 'há um comentário entre as linhas numeradas';
      case 'unclosedCodeBlock':
        return 'não é possível determinar o início e o fim de um bloco de código';
    }
  },

  documentView: 'Alternar entre texto e figuras',
  text: 'Texto',
  hierarchy: 'Hierarquia',
  graph: 'Grafo',
  wholeGraph: 'Grafo completo',
  linksAmongDocuments: 'Links entre os documentos',
  linksOfDocument: 'Links deste documento',
  wholeHierarchy: 'Hierarquia completa',
  parentAndChild: 'Superior e inferior',
  reference: 'Referência',

  relations: 'Relações com outros documentos',
  parentsAndChildren: 'Superiores e inferiores',
  referencedBy: 'Referenciado por',
  reading: 'Lendo',
  inferredFromStep: 'deduzido de um link em um passo',
  callingNumbers: ({ steps, extensions }) =>
    [
      ...(steps.length > 0 ? [`${steps.length === 1 ? 'Passo' : 'Passos'} ${steps.join(', ')}`] : []),
      ...(extensions.length > 0 ? [`Ext. ${extensions.join(', ')}`] : []),
    ].join('; '),

  image: { before: '[Imagem: ', after: ']' },
  blockedLinks: {
    outside: { label: 'Fora', explanation: 'Está fora do local carregado, por isso não pode ser aberto' },
    missing: { label: 'Link quebrado', explanation: 'O arquivo do link não existe' },
    unverifiable: { label: 'Não incluído', explanation: 'Não está incluído neste HTML ou está escrito como caminho absoluto, por isso não pode ser aberto' },
    external: { label: 'Externo', explanation: 'Páginas externas não são abertas' },
  },
  unavailableLink: 'Indisponível',
  unavailableReasons: {
    notMarkdown: 'Não é Markdown, por isso não pode ser aberto',
    directory: 'É um diretório, por isso não pode ser aberto',
    skippedDirectory: 'Está em um diretório que não é carregado, por isso não pode ser aberto',
    unreadable: 'Não foi possível ler porque você não tem permissão, não é um documento UTF-8 ou o arquivo de destino do link não existe',
  },
};
