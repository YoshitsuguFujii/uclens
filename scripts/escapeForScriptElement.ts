import { Script } from 'node:vm';

export function escapeForScriptElement(code: string): string {
  // \x3C は、文字列でも、テンプレートでも、u の付いた正規表現でも「<」を表す。\/ や \! は、書ける場所が限られる
  const escaped = code.replaceAll(/<(?=!--|\/script)/gi, '\\x3C').replaceAll('\uFFFD', '\\uFFFD');
  // バンドラーの this.parse は、正規表現の中の誤りを見つけない
  new Script(escaped);
  return escaped;
}
