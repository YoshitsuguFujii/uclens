import { fieldsOf, type Field, type ParsedUseCase } from './model';

/** 名前は text に、下に続く箇条書きなどで書かれたものは、まとめて detail に入る。 */
export type Actor = Pick<Field, 'text' | 'detail'>;
export type Actors = { primary: Actor[]; secondary: Actor[] };

export function actorsOf(useCase: ParsedUseCase): Actors {
  const actorsIn = (role: 'primaryActor' | 'secondaryActor') =>
    fieldsOf(useCase.sections)
      .filter((field) => field.role === role)
      .flatMap(({ text, detail }) => [...splitNames(text).map((name) => ({ text: name, detail: '' })), { text: '', detail }])
      .filter(({ text, detail }) => text !== '' || detail !== '');
  return { primary: actorsIn('primaryActor'), secondary: actorsIn('secondaryActor') };
}

/**
 * かっこやリンクの文字の中の読点やカンマは、1 つの名前か補足の一部なので区切りにしない。
 * 強調・打ち消し線・コードの途中で切ると記号が文字として出るので、その記号があれば分けない。
 */
function splitNames(text: string): string[] {
  if (/[*_`~]/.test(text)) return [text];
  const names = [''];
  let depth = 0;
  for (const token of text.match(/, |./gsu) ?? []) {
    if (/\p{Ps}/u.test(token)) depth += 1;
    else if (/\p{Pe}/u.test(token)) depth -= 1;
    if ((token === '、' || token === ', ') && depth === 0) names.push('');
    else names[names.length - 1] += token;
  }
  return depth === 0 ? names.map((name) => name.trim()) : [text];
}
