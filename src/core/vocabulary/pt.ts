import type { Vocabulary } from './vocabulary';

export const pt: Vocabulary = {
  fieldLabels: {
    level: ['nível', 'níveis de objetivos'],
    primaryActor: ['ator principal', 'ator primário'],
    secondaryActor: ['ator secundário', 'atores secundários', 'ator de apoio', 'atores de apoio'],
    scope: ['escopo'],
    upperUseCase: ['caso de uso superior', 'caso de uso pai'],
    lowerUseCase: ['subcasos de uso', 'casos de uso filhos'],
  },
  levelNames: {
    highSummary: ['resumo muito geral'],
    summary: ['resumo', 'nível de resumo', 'objetivo de resumo'],
    userGoal: ['objetivo do usuário', 'objetivos do usuário', 'meta do usuário', 'usuário'],
    subfunction: ['subfunção', 'subfunções', 'objetivo de subfunção'],
    lowSubfunction: ['subfunção inferior', 'baixo demais'],
  },
  levelMetaphors: {
    highSummary: ['nuvem'],
    summary: ['pipa'],
    userGoal: ['nível do mar'],
    subfunction: ['peixe'],
    lowSubfunction: ['marisco'],
  },
  levelFillers: ['nível'],
  levelConjunctions: ['ou', 'e'],
  headings: {
    mainScenario: ['cenário de sucesso principal', 'cenário principal', 'fluxo básico', 'fluxo principal'],
    extensions: ['extensões', 'fluxos alternativos', 'cenários alternativos'],
  },
  stepWords: ['passo', 'passos'],
  extensionWords: ['extensão', 'extensões'],
  ownerSuffixes: [],
  anyLaterUseCaseMayOwnNumber: true,
  referenceConjunctions: ['e', 'ou'],
};
