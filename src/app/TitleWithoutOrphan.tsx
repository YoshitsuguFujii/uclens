/**
 * 狭い幅で折り返した題名の、最後の 1 文字だけが次の行に落ちないようにする。
 * text-wrap: pretty は使わない。WebKit では行の長さをそろえる働きが強く、日本語の題名が語の途中の早い位置で折れる。
 */
export function TitleWithoutOrphan({ title }: { title: string }) {
  const characters = [...title];
  return (
    <>
      {characters.slice(0, -2).join('')}
      <span className="whitespace-nowrap">{characters.slice(-2).join('')}</span>
    </>
  );
}
