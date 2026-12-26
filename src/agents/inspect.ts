import { redact } from '../files.ts';
import type { Atlas } from '../model.ts';
import { BLOCK_LINE, resolveBlock } from '../pages/blocks.ts';
import { citationsIn } from '../pages/cite.ts';
import { piecesOf } from '../pages/markdown.ts';
import { decoded } from '../text.ts';
import { claimsOf, type Draft } from './draft.ts';

const VIEWS = ['map', 'lab', 'panel', 'start', 'screens', 'contracts', 'repos', 'documents'];
const INLINE_CODE = /`([^`\n]+)`/g;
const EMPTY_WORDS =
  /\b(simplesmente|facilmente|obviamente|robust[oa]s?|poderos[oa]s?|vale (?:ressaltar|destacar|lembrar|notar)|é importante (?:notar|ressaltar|destacar|lembrar)|em resumo|neste documento|nesta página)\b/i;

/** Problems of any page, whoever wrote it. Code finds them without understanding the text. */
export function inspectPage(body: string, atlas: Atlas, isFact: (id: string) => boolean): string[] {
  const problems: string[] = [];
  const pages = new Set(atlas.pages.map((page) => page.id));
  const recipes = new Set(atlas.recipes.map((recipe) => recipe.id));
  const pieces = piecesOf(body);

  for (const id of citationsIn(body))
    if (!isFact(id))
      problems.push(
        `A citação [[${id}]] não leva a nenhuma prova. Use um identificador da ordem ou linhas que existam.`,
      );
  for (const line of body.split('\n').filter((text) => text.includes('{{'))) {
    const [, name, target] = BLOCK_LINE.exec(line.trim()) ?? [];
    if (!name || !resolveBlock(atlas, name, target))
      problems.push(`O bloco "${line.trim()}" não existe. Copie os blocos da versão atual, um por linha.`);
  }

  const leads = (href: string) => {
    const [, scheme, id = ''] = /^([a-z]+):(.*)$/s.exec(href) ?? [];
    if (scheme === 'page') return pages.has(decoded(id));
    if (scheme === 'recipe') return recipes.has(decoded(id));
    return scheme === 'view' ? VIEWS.includes(id) : /^https?$/.test(scheme ?? '');
  };
  const nowhere = (link: string) =>
    `O link "${link}" não leva a lugar nenhum. Use page:, view: ou recipe: com um destino que exista.`;
  for (const { kind, text, links } of pieces) {
    if (kind === 'code' || kind === 'block') continue;
    for (const { label, href, image } of links)
      if (image) problems.push(`Remova a imagem "${label || href}". As páginas não carregam imagens.`);
      else if (!leads(href)) problems.push(nowhere(`[${label}](${href})`));
    const loose = text.replace(INLINE_CODE, '');
    // What Markdown refuses to turn into a link stays on the page as text.
    const broken = /\[[^\]]*\]\([^)]*\)?/.exec(loose);
    if (broken) problems.push(nowhere(broken[0]));
    if (/<\/?[a-z!][^>]*>/i.test(loose)) problems.push('Remova o HTML. Use só Markdown.');
  }
  if (redact(body).secrets.length)
    problems.push('O texto contém algo que parece uma senha ou chave. Remova.');
  return [...new Set(problems)];
}

/** What a draft is compared with. */
export interface Shown {
  /** Everything its author read. */
  order: string;
  /** The version made by code. Its data blocks have to stay. */
  template: string;
  conclusions: string[];
  /** What a cited proof says. */
  says: (id: string) => string;
}

/** Extra rules for text written by AI: it may only name what it was shown, and must prove what it says. */
export function inspectDraft(draft: Draft, { order, template, conclusions, says }: Shown): string[] {
  const problems: string[] = [];
  const shown = flat(order);
  const pieces = piecesOf(draft.body);
  const claims = claimsOf(draft);
  const blocks = (markdown: string) =>
    new Set(piecesOf(markdown).flatMap(({ kind, text }) => (kind === 'block' ? text : [])));

  for (const block of blocks(template).difference(blocks(draft.body)))
    problems.push(`Falta o bloco ${block}. Ele traz os dados que o texto comenta.`);
  if (pieces.some(({ kind }) => kind === 'code'))
    problems.push(
      'Remova os blocos de código. Comandos vêm dos blocos {{...}} e o código aparece pelas citações.',
    );
  for (const { text } of claims)
    for (const [, name] of text.matchAll(INLINE_CODE))
      if (!shown.includes(flat(name!)))
        problems.push(`\`${name}\` não aparece na ordem. Só cite nomes que você viu.`);
  const outside = pieces.flatMap(({ links }) => links).find(({ href }) => /^https?:/.test(href))?.href;
  const address = outside ?? claims.find(({ text }) => ADDRESS.test(text.replace(INLINE_CODE, '')))?.text;
  if (address)
    problems.push(
      `Remova o endereço externo em "${start(address)}". O texto só leva a page:, view: e recipe:.`,
    );

  const general = amounts(conclusions.join('\n'));
  const told = new Map(claims.flatMap(({ proof }) => proof).map((id) => [id, amounts(says(id))]));
  for (const { text, proof } of claims)
    for (const number of amounts(text))
      if (
        number.length > 1 &&
        ![general, ...proof.map((id) => told.get(id)!)].some((set) => has(set, number))
      )
        problems.push(
          `O número ${number} em "${start(text)}" não aparece na prova citada ali nem nas conclusões. Cite a prova certa ou corte. Não estime.`,
        );

  const headings = pieces.filter(({ kind }) => kind === 'heading');
  if (headings.some(({ level }) => level === 1 || level > 3))
    problems.push('Use só títulos de nível 2 e 3. O título da página já aparece sozinho.');
  for (const [i, { kind, level, text }] of pieces.entries()) {
    const next = pieces[i + 1];
    if (kind === 'heading' && (!next || (next.kind === 'heading' && next.level <= level)))
      problems.push(`A seção "${text}" está vazia.`);
    if (kind === 'text' && text.search(INLINE_CODE) >= 0 && !pieces[i]!.proof.length)
      problems.push(
        `Falta a prova em: "${start(text)}". Cite o fato ou as linhas que sustentam a frase. Para o que o laboratório viu, use o link recipe: do defeito.`,
      );
  }

  for (const { text } of claims)
    if (text.split(/\s+/).length > 35) problems.push(`Frase longa demais, divida: "${start(text)}".`);
  const prose = claims.map(({ text }) => text).join('\n');
  if (/[—–]/.test(prose)) problems.push('Troque o travessão por vírgula, dois pontos ou ponto.');
  const empty = EMPTY_WORDS.exec(prose);
  if (empty) problems.push(`Corte "${empty[0]}": não acrescenta nada.`);
  const words = prose.split(/\s+/).length;
  if (words > 900)
    problems.push(`O texto tem ${words} palavras. Fique abaixo de 900: corte o que os blocos já mostram.`);
  return [...new Set(problems)];
}

const ADDRESS = /\b(https?:\/\/|www\.)/i;
const flat = (text: string) => text.replace(/\s+/g, ' ').trim();
const start = (text: string) => (text.length > 80 ? `${text.slice(0, 80).trimEnd()}…` : text);

/** Numbers of a text in one spelling: `5.000`, `5000` and `5_000` are the same. */
const amounts = (text: string) =>
  new Set(
    (text.replace(/(?<=\d)_(?=\d)/g, '').match(/\d+(?:[.,]\d+)*/g) ?? []).map((number) => {
      const plain = number.replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.');
      return Number.isNaN(Number(plain)) ? plain : String(Number(plain));
    }),
  );
/** Milliseconds, seconds, minutes, hours, days, cents and percent: the same amount told in another unit. */
const UNITS = [1, 60, 100, 1_000, 3_600, 60_000, 86_400, 3_600_000, 86_400_000, 0.01];
const has = (known: Set<string>, number: string) =>
  UNITS.some((unit) => {
    const same = String(Number((Number(number) * unit).toPrecision(12)));
    // A single digit is everywhere, so it proves nothing.
    return same.length > 1 && known.has(same);
  }) || known.has(number);
