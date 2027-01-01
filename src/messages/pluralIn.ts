/** 0 を単数で書くかどうかのような、言語ごとの決まりに合わせて、数と、それに合う形の語を並べる。 */
export function pluralIn(language: string) {
  const rules = new Intl.PluralRules(language);
  return (count: number, one: string, other: string) => `${count} ${rules.select(count) === 'one' ? one : other}`;
}
