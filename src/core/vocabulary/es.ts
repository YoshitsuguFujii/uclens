import type { Vocabulary } from './vocabulary';

export const es: Vocabulary = {
  fieldLabels: {
    level: ['nivel'],
    primaryActor: ['actor principal', 'actor primario'],
    secondaryActor: ['actor secundario', 'actores secundarios', 'actor de apoyo', 'actores de apoyo'],
    scope: ['alcance'],
    upperUseCase: ['caso de uso superior', 'caso de uso padre'],
    lowerUseCase: ['casos de uso inferiores', 'subcasos de uso'],
  },
  levelNames: {
    highSummary: ['resumen muy general'],
    summary: ['resumen', 'metas de resumen', 'nivel de resumen', 'objetivo de resumen'],
    userGoal: ['meta de usuario', 'metas de usuario', 'objetivo de usuario', 'objetivo del usuario'],
    subfunction: ['subfunción', 'subfunciones', 'objetivo de subfunción'],
    lowSubfunction: ['subfunción inferior', 'demasiado bajo'],
  },
  levelMetaphors: {
    highSummary: ['nube'],
    summary: ['cometa'],
    userGoal: ['nivel del mar'],
    subfunction: ['pez'],
    lowSubfunction: ['almeja'],
  },
  levelFillers: ['nivel'],
  levelConjunctions: ['o', 'u', 'y', 'e'],
  headings: {
    mainScenario: ['escenario principal de éxito', 'escenario principal', 'flujo básico', 'flujo principal', 'flujo normal'],
    extensions: ['extensiones', 'flujos alternativos'],
  },
  stepWords: ['paso', 'pasos'],
  extensionWords: ['extensión', 'extensiones'],
  ownerSuffixes: [],
  anyLaterUseCaseMayOwnNumber: true,
  referenceConjunctions: ['y', 'e', 'o', 'u'],
};
