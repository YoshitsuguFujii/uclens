import { describe, expect, it } from 'vitest';
import { LEVEL_ORDER, type Level } from '../model';
import { collectLinks } from '../references';
import { parseUseCase } from '../testing';
import { buildWorkspace } from '../workspace';
import { fieldRole, headingRole, JAPANESE_AND_ENGLISH, VOCABULARIES } from './vocabulary';

const levelWrittenAs = (text: string, label = 'Level') => parseUseCase(`# UC-010: 荷上げを頼む\n\n- 主アクター: 小屋番\n- ${label}: ${text}`, 'hut/UC-010.md').level;

describe.each([
  {
    language: '簡体字中国語',
    fields: ['级别：用户目标（海平面）', '主执行者：管理员', '辅助执行者：司机', '范围：山屋', '上级用例：[UC-001](./UC-001.md) 步骤 2'],
    headings: ['主成功场景', '扩展'],
    reference: '返回步骤2',
  },
  {
    language: '繁体字中国語',
    fields: ['層級：使用者目標（海平面）', '主要參與者：管理員', '次要參與者：司機', '範圍：山屋', '上層使用案例：[UC-001](./UC-001.md) 步驟 2'],
    headings: ['主要成功情節', '替代流程'],
    reference: '回到步驟2',
  },
  {
    language: '韓国語',
    fields: ['수준: 사용자 목표 (해수면)', '주요 액터: 관리인', '보조 액터: 운전사', '범위: 산장', '상위 유스케이스: [UC-001](./UC-001.md) 단계 2'],
    headings: ['주요 성공 시나리오', '확장'],
    reference: '단계 2로 돌아간다',
  },
  {
    language: 'スペイン語',
    fields: ['Nivel: Objetivo de usuario (nivel del mar)', 'Actor principal: Guarda', 'Actores de apoyo: Chófer', 'Alcance: Refugio', 'Caso de uso superior: [UC-001](./UC-001.md) paso 2'],
    headings: ['Escenario principal de éxito', 'Extensiones'],
    reference: 'Vuelve al paso 2.',
  },
  {
    language: 'フランス語',
    fields: ['Niveau : Objectif utilisateur (niveau de la mer)', 'Acteur principal : Gardien', 'Acteurs secondaires : Chauffeur', 'Portée : Refuge', 'Cas d’utilisation parent : [UC-001](./UC-001.md) étape 2'],
    headings: ['Scénario nominal', 'Extensions'],
    reference: 'Étape 2 à nouveau.',
  },
  {
    language: 'ドイツ語',
    fields: ['Ebene: Anwenderziel (Meeresspiegel)', 'Primärakteur: Hüttenwart', 'Unterstützende Akteure: Fahrer', 'Umfang: Hütte', 'Übergeordneter Use Case: [UC-001](./UC-001.md) Schritt 2'],
    headings: ['Standardablauf', 'Erweiterungen'],
    reference: 'Weiter mit Schritt 2.',
  },
  {
    language: 'ポルトガル語',
    fields: ['Nível: Objetivo do usuário (nível do mar)', 'Ator principal: Zelador', 'Atores secundários: Motorista', 'Escopo: Abrigo', 'Caso de uso superior: [UC-001](./UC-001.md) passo 2'],
    headings: ['Cenário de sucesso principal', 'Extensões'],
    reference: 'Volta ao passo 2.',
  },
])('$language で書いた UC', ({ fields, headings: [mainScenario, extensions], reference }) => {
  const text = (id: string, introduction: string) =>
    `# ${id}: A\n\n${introduction}\n\n## ${mainScenario}\n\n1. A\n2. B\n\n## ${extensions}\n\n2a. C:\n  2a1. ${reference}`;
  const files = [
    { path: 'UC-001.md', text: text('UC-001', '') },
    { path: 'UC-010.md', text: text('UC-010', fields.map((field) => `- ${field}`).join('\n')) },
  ];
  const { useCases, relations, index } = buildWorkspace({ rootPath: '/hut', coverage: 'directory', files, unloaded: [] });

  it('項目・レベル・ステップ・拡張を読む', () => {
    const useCase = useCases.find(({ id }) => id === 'UC-010');

    expect(useCase?.level).toBe('userGoal');
    expect(useCase?.sections).toMatchObject([
      { kind: 'fields', fields: ['level', 'primaryActor', 'secondaryActor', 'scope', 'upperUseCase'].map((role) => ({ role })) },
      { kind: 'steps', steps: [{ number: '1' }, { number: '2' }] },
      { kind: 'extensions', lines: [{ id: '2a' }, { id: '2a1' }] },
    ]);
  });

  it('上位の UC と、それを呼び出すステップを読む', () => {
    expect(relations).toContainEqual({ kind: 'hierarchy', upper: 'UC-001.md', lower: 'UC-010.md', evidence: 'stated', callingNumbers: ['2'] });
  });

  it('文中のステップの番号を参照にする', () => {
    const document = parseUseCase(files[1]?.text ?? '', 'UC-010.md');

    expect(collectLinks(reference, { document, index }).map(({ target }) => target)).toEqual([{ kind: 'step', path: 'UC-010.md', number: '2' }]);
  });
});

it('どの言語の項目名・見出し・レベルの名前とたとえも、同じ言語の項目名の欄なら、ほかの言語の語とぶつからず、その意味で読む', () => {
  const misread = VOCABULARIES.flatMap(({ fieldLabels, headings, levelNames, levelMetaphors }) => [
    ...entriesOf(fieldLabels).filter(([role, word]) => fieldRole(word) !== role),
    ...entriesOf(headings).filter(([role, word]) => headingRole(word) !== role),
    ...[...entriesOf(levelNames), ...entriesOf(levelMetaphors)].filter(([level, word]) => levelWrittenAs(word, fieldLabels.level[0]) !== level),
  ]);

  expect(misread).toEqual([]);
});

it('2 つの言語で並べた同じレベルの名前は、日本語と英語でない側の項目名の欄なら、どの言語の組でも 1 つのレベルと読む', () => {
  const misread = pairsOfLanguages().flatMap(({ first, second, label }) =>
    LEVEL_ORDER.map((level) => [`${first.levelNames[level][0]} / ${second.levelNames[level][0]}`, level] as const).filter(([text, level]) => levelWrittenAs(text, label) !== level),
  );

  expect(misread).toEqual([]);
});

it('2 つの言語の違う名前を並べ、隣のレベルのたとえを添えたものは、日本語と英語でない側の項目名の欄なら、隣のレベルと読む', () => {
  const misread = pairsOfLanguages().flatMap(({ first, second, label }) =>
    ([['summary', 'highSummary'], ['subfunction', 'lowSubfunction']] as const)
      .filter(([named]) => first.levelNames[named][0] !== second.levelNames[named][0])
      .map(([named, level]) => [`${first.levelNames[named][0]} / ${second.levelNames[named][0]} (${second.levelMetaphors[level][0]})`, level] as const)
      .filter(([text, level]) => levelWrittenAs(text, label) !== level),
  );

  expect(misread).toEqual([]);
});

/** 日本語と英語の項目名の欄では、ほかの言語の語を混ぜて読まないので、項目名はもう一方の言語で書く。 */
function pairsOfLanguages() {
  return VOCABULARIES.flatMap((first) =>
    VOCABULARIES.filter((second) => second !== first).map((second) => ({
      first,
      second,
      label: (JAPANESE_AND_ENGLISH.includes(second) ? first : second).fieldLabels.level[0],
    })),
  );
}

it.each<[string, Level | null]>([
  ['Subfunción inferior', 'lowSubfunction'],
  ['Resumen (nube)', 'highSummary'],
  ['Resumen / Resumen (nube)', null],
  ['Stratégique / Résumé (nuage)', null],
  ['子功能 / 子功能（蛤）', null],
  ['云朵和风筝', null],
  ['云服务的同步', null],
  ['구름 또는 연', null],
  ['연구 자료', null],
  ['요약 (구름 수준)', 'highSummary'],
  ['Wolkenkratzer', null],
  ['Anwenderziel oder Überblick', null],
  ['Objetivo de subfunción', 'subfunction'],
  ['Objetivo de resumen (nube)', 'highSummary'],
  ['Objetivo de negocio', null],
  ['Summary (US cloud)', 'summary'],
  ['Summary (EU cloud)', 'summary'],
  ['Summary (e-kite)', 'summary'],
  ['Summary (e-cloud)', 'summary'],
])('英語の項目名の欄が「%s」なら、レベルは %s', (text, level) => {
  expect(levelWrittenAs(text)).toBe(level);
});

it.each<[string, string, Level | null]>([
  ['レベル', 'ユーザー目的（概要）', 'userGoal'],
  ['Level', 'ユーザー目的（概要）', 'userGoal'],
  ['Goal level', '海面（概要）', 'userGoal'],
  ['Level', 'ユーザー目的\n  - 概要: 会員が本を借りる', 'userGoal'],
  ['Level', 'User goal\n  - Résumé: uploads a file', 'userGoal'],
  ['レベル', '概要', null],
  ['レベル', '要約また\n  はユーザー目的', null],
  ['レベル', '要約 / Resumen', 'summary'],
])('日本語か英語の項目名の欄「%s: %s」では、ほかの言語の語を混ぜず、レベルは %s', (label, text, level) => {
  expect(levelWrittenAs(text, label)).toBe(level);
});

it.each<[string, Level]>([
  ['Anwenderziel', 'userGoal'],
  ['用户目标', 'userGoal'],
])('英語の項目名の欄に、ほかの言語の名前だけを書いた「Level: %s」も、レベルは %s', (text, level) => {
  expect(levelWrittenAs(text, 'Level')).toBe(level);
});

it('英語の項目名の欄に書いた、日本語の普通の言葉でもある「概要」より、ディレクトリ名のレベルを優先する', () => {
  expect(parseUseCase('# UC-010: 荷上げを頼む\n\n- Level: 概要', 'hut/user-goal/UC-010.md').level).toBe('userGoal');
});

it('ほかの言語の項目名の欄のレベルは、ディレクトリ名より優先する', () => {
  expect(parseUseCase('# UC-010: A\n\n- Nivel: Resumen', 'hut/user-goal/UC-010.md').level).toBe('summary');
});

it('「ステップ」「拡張」に当たる語は、どの言語の語も、名前の出た UC の番号につながる', () => {
  const files = ['UC-001', 'UC-010'].map((id) => ({ path: `${id}.md`, text: `# ${id}: A\n\n## Basic flow\n\n1. A\n\n## Extensions\n\n1a. B` }));
  const { index } = buildWorkspace({ rootPath: '/hut', coverage: 'directory', files, unloaded: [] });
  const document = parseUseCase(files[1]?.text ?? '', 'UC-010.md');
  const unread = VOCABULARIES.flatMap(({ stepWords, extensionWords }) => [...stepWords.map((word) => `${word} 1`), ...extensionWords.map((word) => `${word} 1a`)]).filter(
    (reference) => collectLinks(`UC-001 ${reference}`, { document, index }).filter(({ target }) => 'path' in target && target.path === 'UC-001.md').length !== 2,
  );

  expect(unread).toEqual([]);
});

it('並べる語は、別の語の一部や複数形に見える文字には当てない', () => {
  expect(levelWrittenAs('Resumen (US nube)', 'Nivel')).toBe('summary');
});

it.each(['概要', 'resumen', '요약'])('ディレクトリ名 %s は、概要の資料を置く名前でもあるので、レベルとして読まない', (directory) => {
  expect(parseUseCase('# UC-010: A\n\n- Actor principal: Guarda', `hut/${directory}/UC-010.md`).level).toBeNull();
});

function entriesOf<Key extends string>(table: Record<Key, string[]>): [Key, string][] {
  return (Object.keys(table) as Key[]).flatMap((key) => table[key].map((word): [Key, string] => [key, word]));
}
