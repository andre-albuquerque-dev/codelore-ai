/**
 * Personal data that a document does not need to explain a product. It is taken out before anything is saved, so it
 * reaches neither git, nor the AI, nor the portal.
 */

/** Two check digits tell a CPF from any other number with eleven digits. */
function isCpf(digits: string): boolean {
  const check = (length: number) => {
    const sum = [...digits.slice(0, length)].reduce(
      (total, digit, i) => total + +digit * (length + 1 - i),
      0,
    );
    return ((sum * 10) % 11) % 10 === +digits[length]!;
  };
  return !/^(\d)\1+$/.test(digits) && check(9) && check(10);
}

/** E-mails, phones, Social Security and CPF numbers. An address keeps its domain, which says the company and not the person. */
export const withoutContacts = (text: string): string =>
  text
    .replace(
      /(?<![\w.+-])(?!git@)[\w.+-]{1,64}@(?=[\w-]{1,63}(?:\.[\w-]{1,63}){0,4}\.[a-z]{2,}(?![\w-]))/gi,
      '***@',
    )
    .replace(/(?<![\w.-])\d{3}\.\d{3}\.\d{3}-\d{2}(?![\w-])/g, '***')
    .replace(/(?<![\w.])\+1[ .-]?\(?[2-9]\d{2}\)?[ .-]?\d{3}[ .-]?\d{4}(?!\d)/g, '***')
    // `555-867-5309` and `123-45-6789`.
    .replace(/(?<![\w.,-])(?:1[ .-])?[2-9]\d{2}([ .-])\d{3}\1\d{4}(?![\w-])/g, '***')
    .replace(/(?<![\w.,-])(?!000|666|9)\d{3}-(?!00)\d{2}-(?!0000)\d{4}(?![\w-])/g, '***')
    .replace(/(?<![\w.,-])\d{11}(?![\w-])/g, (digits) =>
      isCpf(digits) || /^[1-9]{2}9/.test(digits) ? '***' : digits,
    )
    .replace(/\+\d{1,3}[ .-]?\(?\d{2,3}\)?[ .-]?\d{3,5}[ .-]?\d{4}(?!\d)/g, '***')
    .replace(/\(\d{2,3}\)[ .-]?\d{3,5}[ .-]?\d{4}(?!\d)/g, '***')
    .replace(/(?<![\w.,-])(?:\d{2}[ .-])?9\d{4}[ .-]\d{4}(?![\w-])/g, '***');

/** Rooms and speakers the program did not recognize. Their words are not the name of anyone. */
const NOT_A_PERSON =
  /\d|^(sala|room|speaker|palestrante|locutor|participante|usu[áa]rio|convidad[oa]|guest|unknown|desconhecid[oa]|meeting|reuni[ãa]o)(?!\p{L})/iu;
const fold = (word: string) => word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** `Person 1`, `Person 2`, in the order they speak, and the same names taken out of what is said. */
export function anonymous(speakers: string[]) {
  const labels = new Map(speakers.map((name, i) => [name, `Person ${i + 1}`]));
  /** Which speakers have this word in the name, and whether it is what people call them. */
  const words = new Map<string, { who: number[]; first: boolean }>();
  for (const [i, name] of speakers.entries()) {
    if (NOT_A_PERSON.test(name)) continue;
    // "Souza, Marina (Fornecedor)" is Marina Souza.
    const [family = '', given] = name.replace(/[([].*$/, '').split(',');
    const parts = `${given ?? ''} ${family}`.match(/\p{L}{3,}/gu) ?? [];
    for (const [at, part] of parts.filter((word) => !/^(d[aeo]s|van|von|del)$/i.test(word)).entries()) {
      const known = words.get(fold(part)) ?? { who: [], first: false };
      if (!known.who.includes(i + 1)) known.who.push(i + 1);
      known.first ||= at === 0;
      words.set(fold(part), known);
    }
  }
  const mark = ({ who }: { who: number[] }) => `\uE000${who.join(',')}\uE001`;
  const hide = (text: string) =>
    text
      .replace(/[\uE000\uE001]/g, '')
      .replace(/(?<![\p{L}\d])\p{Lu}\p{L}{2,}/gu, (word, at: number) => {
        const known = words.get(fold(word));
        if (!known) return word;
        // Every sentence starts with a capital, so there "Campos" may just be the word for fields.
        const starts = /(^|[.!?:]\s+)$/.test(text.slice(Math.max(0, at - 5), at));
        return known.first || !starts ? mark(known) : word;
      })
      .replace(/\uE000[\d,]+\uE001(?:\s+(?:d[aeo]s?\s+)?\uE000[\d,]+\uE001)*/g, (run) => {
        const each = [...run.matchAll(/\uE000([\d,]+)\uE001/g)].map(([, who]) => who!.split(','));
        const same = each.reduce((a, b) => a.filter((who) => b.includes(who)));
        return (same.length ? [same] : each).map((who) => `Person ${who.join(' or ')}`).join(' ');
      });
  return { labels, hide };
}
