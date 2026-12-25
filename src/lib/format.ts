export const num = (value: number) => value.toLocaleString("ja-JP");
export const yen = (value: number) => `${num(value)}円`;
export const signed = (value: number) => (value > 0 ? `+${num(value)}` : num(value));

const dateTime = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});
export const at = (iso: string) => dateTime.format(new Date(iso));
export const day = (iso: string) => iso.replaceAll("-", "/");
