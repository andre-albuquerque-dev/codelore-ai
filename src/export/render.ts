/** Turns atlas pages into Markdown. Each destination says how links, proof, diagrams and code look there. */
import { BLOCK_LINE, CONTRACT_TEXT, resolveBlock, type Block } from '../pages/blocks.ts';
import type { Atlas, Fact, Finding, Journey, Page, Recipe, Section } from '../model.ts';
import { codeLines } from '../pages/markdown.ts';
import { codeSpan, decoded, literal, oneLine, slug } from '../text.ts';

export const SECTION_TEXT: Record<Section, string> = {
  start: 'Comece aqui',
  features: 'Telas',
  architecture: 'Arquitetura',
  repos: 'Repositórios',
  tests: 'Testes',
  operation: 'Operação',
  meetings: 'Reuniões',
  library: 'Documentos que já existiam',
};

export interface Doc {
  /** File name without extension, unique and safe. */
  key: string;
  section: Section;
  title: string;
  summary: string;
  page?: Page;
  /** The two pages that are not in the atlas: every recipe, and the risks. */
  extra?: 'lab' | 'panel';
}

export interface Format {
  link(to: Doc, label: string, anchor?: string): string;
  /** Mark in the middle of the text. `n` is the number of the source in this page. */
  cite(n: number, place: string, url?: string): string;
  /** List at the end of the page. */
  sources(list: { n: number; place: string; url?: string }[]): string;
  diagram(nodes: string[], edges: Edge[], table: string): string;
  code(language: string, text: string, collapsed?: string): string;
  anchor(name: string): string;
}

export interface Edge {
  from: number;
  to: number;
  label: string;
}

/** Characters that XML does not accept, plus the private ones the Confluence export uses as placeholders. */
const ILLEGAL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uE000-\uF8FF\uFFFE\uFFFF]/g;
export const clean = <T>(value: T): T =>
  JSON.parse(JSON.stringify(value), (_, v) =>
    typeof v === 'string' ? v.replace(ILLEGAL, '').toWellFormed() : v,
  ) as T;

/** Every page of the export, in the order of the index. */
export function documents(atlas: Atlas): Doc[] {
  const used = new Set(['readme']);
  const unique = (wanted: string) => {
    const base = /^[\w-][\w.-]*$/.test(wanted) ? wanted : slug(wanted);
    let key = base;
    for (let i = 2; used.has(key.toLowerCase()); i++) key = `${base}-${i}`;
    used.add(key.toLowerCase());
    return key;
  };
  const extras: Doc[] = [
    {
      key: unique('laboratorio'),
      section: 'tests',
      title: 'Laboratório de defeitos',
      summary: 'Todos os defeitos que dá para simular, passo a passo.',
      extra: 'lab',
    },
    {
      key: unique('painel'),
      section: 'start',
      title: 'Painel de riscos',
      summary: 'O que está documentado e onde estão os riscos.',
      extra: 'panel',
    },
  ];
  const pages = atlas.pages.map((page): Doc => ({
    key: unique(page.id),
    section: page.section,
    title: page.title,
    summary: page.summary,
    page,
  }));
  const order = Object.keys(SECTION_TEXT);
  return [...pages, ...extras].sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section));
}

/** How a page was produced and who answers for it. No date of the run, so unchanged content stays unchanged. */
export function about({ page }: Doc): string[] {
  if (!page) return ['Gerado pelo CodeLore a partir do código.', 'Não passa por aprovação.'];
  if (page.section === 'library')
    return ['Documento do time, mostrado como foi escrito.', 'O CodeLore não conferiu o conteúdo.'];
  const meeting = page.section === 'meetings';
  const origin = {
    template: meeting ? 'Reunião ainda sem resumo.' : 'Gerado pelo CodeLore a partir do código, sem IA.',
    agent: `Texto escrito por IA e conferido contra ${meeting ? 'o que foi dito na reunião' : 'o código'} pelo CodeLore.`,
    human: 'Texto editado por uma pessoa.',
  }[page.author];
  const approval = page.approval
    ? `Aprovado por ${page.approval.by} em ${page.approval.at.slice(0, 10)}.`
    : 'Ainda não aprovado por ninguém.';
  return [
    origin,
    page.status === 'stale'
      ? `${approval} ${meeting ? 'O registro da reunião' : 'O código'} mudou depois deste texto: revise.`
      : approval,
    ...(page.waiting && !meeting
      ? ['Há reunião ou documento mais novo que esta página ainda não considera.']
      : []),
  ];
}

export function place(atlas: Atlas, fact: Fact): { place: string; url?: string } {
  const { file, line, endLine, place: told } = fact.evidence[0]!;
  if (told) return { place: told };
  const repo = atlas.repos.find((r) => r.id === fact.repo);
  const text = `${fact.repo} ${file}:${line}`;
  if (!repo?.url || !repo.commit || !/^https?:\/\//.test(repo.url)) return { place: text };
  const path = `${repo.folder ?? ''}${file}`
    .split('/')
    .map((part) => encodeURIComponent(part).replace(/\(/g, '%28').replace(/\)/g, '%29'))
    .join('/');
  const lines = endLine > line ? `L${line}-L${endLine}` : `L${line}`;
  return { place: text, url: `${repo.url.replace(/\/$/, '')}/blob/${repo.commit}/${path}#${lines}` };
}

/** Text from repositories must not turn into HTML. Code spans are already literal. */
export const inline = (text: string) =>
  text.replace(/(?<!`)(`+)(?!`).*?(?<!`)\1(?!`)|</g, (found) => (found === '<' ? '&lt;' : found));

const safeLine = (text: string) => inline(oneLine(text));

export function table(columns: string[], rows: string[][]): string {
  if (!rows.length) return '_Nada para mostrar._';
  const row = (cells: string[]) => `| ${cells.map((c) => safeLine(c).replace(/\|/g, '\\|')).join(' | ')} |`;
  return [row(columns), `|${' --- |'.repeat(columns.length)}`, ...rows.map(row)].join('\n');
}

export const recipeAnchor = (id: string) => `defeito-${slug(id)}-${hash(id)}`;
const hash = (text: string) =>
  [...text].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)!) >>> 0, 7).toString(36);

const VERDICT = { survived: 'resistiu', degraded: 'avisou', broke: 'quebrou' };
const SEVERITY = { high: 'Grave', medium: 'Médio', low: 'Leve' };
const NOTHING = '_Nada para mostrar._';

/** The body of one page, without title or header. */
export function renderDoc(atlas: Atlas, docs: Doc[], doc: Doc, format: Format): string {
  const facts = new Map(atlas.facts.map((fact) => [fact.id, fact]));
  const sources = new Map<string, { n: number; place: string; url?: string }>();
  const cite = (id: string) => {
    const fact = facts.get(id);
    if (!fact) return '';
    let source = sources.get(id);
    if (!source) sources.set(id, (source = { n: sources.size + 1, ...place(atlas, fact) }));
    return format.cite(source.n, source.place, source.url);
  };
  const byPage = (id: string) => docs.find((d) => d.page?.id === id);
  const extra = (kind: Doc['extra']) => docs.find((d) => d.extra === kind)!;
  const lab = extra('lab');

  const links = (text: string) =>
    text.replace(
      /\[((?:\\.|[^\]\\])*)\]\((page|view|recipe):((?:[^()\n]|\([^()\n]*\))*)\)/g,
      (_, label: string, scheme: string, target: string) => {
        if (scheme === 'recipe') return format.link(lab, label, recipeAnchor(decoded(target)));
        const to =
          scheme === 'page'
            ? byPage(target)
            : target === 'lab'
              ? lab
              : target === 'panel'
                ? extra('panel')
                : byPage('como-as-partes-conversam');
        return to ? format.link(to, label) : label;
      },
    );
  const prose = (text: string) => links(text).replace(/ ?\[\[([^\]\n]+)\]\]/g, (_, id: string) => cite(id));

  const recipeState = (r: Recipe) =>
    r.observed
      ? `Laboratório, em ${r.observed.url}: ${VERDICT[r.observed.verdict]}. ${r.observed.detail} ${r.caution ?? ''}`
      : `Pelo código: ${r.prediction.reason}`;

  const full = (r: Recipe) =>
    [
      `${format.anchor(recipeAnchor(r.id))}## ${safeLine(r.title)}`,
      safeLine(r.question),
      `**Tela:** ${codeSpan(r.route)}. **Repositórios:** ${inline(r.repos.join(', '))}.${r.facts.map(cite).join('')}`,
      `**O que se sabe:** ${safeLine(recipeState(r))}`,
      r.steps.map((step, i) => `${i + 1}. ${safeLine(step)}`).join('\n'),
      r.console ? format.code('js', r.console, 'Trecho para colar no console') : '',
      `**O que deveria acontecer:**\n\n${r.expected.map((e) => `- ${safeLine(e)}`).join('\n')}`,
      format.code('ts', r.playwright, 'Teste em Playwright'),
    ]
      .filter(Boolean)
      .join('\n\n');

  const findings = (list: Finding[]) =>
    list
      .map(
        (f) =>
          `- **${SEVERITY[f.severity]}: ${safeLine(f.title)}.** ${safeLine(f.why)} Como resolver: ${safeLine(f.fix)}${f.facts.slice(0, 3).map(cite).join('')}`,
      )
      .join('\n') || NOTHING;

  const map = () => {
    const names = atlas.repos.map((repo) => repo.id);
    const groups = Map.groupBy(
      atlas.contracts.filter((c) => names.includes(c.from) && names.includes(c.to ?? '')),
      (c) => JSON.stringify([c.from, c.to, c.kind]),
    );
    const edges = [...groups.values()].map((group): Edge => {
      const { from, to, kind } = group[0]!;
      const shown = group.slice(0, 3).map((c) => c.name);
      if (group.length > 3) shown.push(`e mais ${group.length - 3}`);
      return {
        from: names.indexOf(from),
        to: names.indexOf(to!),
        label: `${CONTRACT_TEXT[kind]}: ${shown.join(', ')}`,
      };
    });
    const rows = atlas.contracts.map((c) => [
      c.from,
      CONTRACT_TEXT[c.kind],
      codeSpan(c.name),
      c.to ?? 'Fora da análise',
    ]);
    return format.diagram(names, edges, table(['De', 'Tipo', 'Nome', 'Para'], rows));
  };

  const journey = ({ steps }: Journey) => {
    const edges: Edge[] = [];
    const rows = steps.map((step, i) => {
      const contract = atlas.contracts.find((c) => c.id === step.via);
      const kind = contract ? CONTRACT_TEXT[contract.kind] : '';
      if (i) {
        const other = contract && (contract.from === step.repo ? contract.to : contract.from);
        const origin = steps.slice(0, i).findLastIndex((s) => s.repo === other);
        const label = contract ? `${kind}: ${contract.name}` : '';
        edges.push({ from: origin < 0 ? i - 1 : origin, to: i, label });
      }
      return [
        String(i + 1),
        step.repo,
        codeSpan(step.file),
        contract ? `${kind} ${codeSpan(contract.name)}` : 'Começo',
      ];
    });
    return format.diagram(
      steps.map((step) => `${step.repo}\n${step.file}`),
      edges,
      table(['Passo', 'Repositório', 'Arquivo', 'Como chegou aqui'], rows),
    );
  };

  const block = (found: Block): string => {
    switch (found.type) {
      case 'table':
        return table(
          found.columns,
          found.rows.map((row) => row.map(links)),
        );
      case 'map':
        return map();
      case 'journey':
        return journey(found.journey);
      case 'recipes':
        return table(
          ['Defeito', 'O que responde', 'O que se sabe'],
          found.recipes.map((r) => [
            format.link(lab, literal(r.title), recipeAnchor(r.id)),
            r.question,
            recipeState(r),
          ]),
        );
      case 'findings':
        return findings(found.findings);
      case 'questions':
        return (
          found.questions
            .map((q) => `- **${safeLine(q.question)}** ${safeLine(q.answer ?? `Sem resposta. ${q.because}`)}`)
            .join('\n') || NOTHING
        );
    }
  };

  const body = () => {
    if (doc.extra === 'lab')
      return [
        'Nenhum servidor é alterado: o defeito acontece só no seu navegador.',
        ...atlas.recipes.map(full),
      ].join('\n\n');
    if (doc.extra === 'panel')
      return [
        '## Quem responde cada pergunta',
        block(resolveBlock(atlas, 'coverage')!),
        '## Pontos de atenção',
        findings(atlas.findings),
      ].join('\n\n');
    const page = doc.page!;
    const outside = page.section === 'library' ? outsideLinks(atlas, page) : undefined;
    const show = (line: string) => {
      // Documents people wrote have no citations nor blocks.
      if (outside) return outside(inline(line));
      const [, name, target] = BLOCK_LINE.exec(line.trim()) ?? [];
      if (!name) return prose(inline(line));
      const found = resolveBlock(atlas, name, target);
      return found ? block(found) : '';
    };
    const code = codeLines(page.body);
    return page.body
      .split('\n')
      .map((line, i) => (code.has(i) ? line : show(line)))
      .join('\n');
  };

  const text = body().trim();
  return sources.size ? `${text}\n\n${format.sources([...sources.values()])}` : text;
}

/** Links that only work inside a repository lead to it. */
function outsideLinks(atlas: Atlas, { source }: Page): (line: string) => string {
  const repo = atlas.repos.find((r) => r.id === source?.repo);
  const base = repo?.url && repo.commit ? `${repo.url}/blob/${repo.commit}/${repo.folder ?? ''}` : '';
  return (line) =>
    line.replace(
      /(!?)\[([^\]\n]*)\]\((?![a-z][a-z\d+.-]*:|#)([^)\s]+)[^)\n]*\)/gi,
      (_, image: string, label: string, target: string) => {
        if (!base) return label;
        try {
          return `${image}[${label}](${new URL(target, `${base}${source!.file}`).href}${image ? '?raw=true' : ''})`;
        } catch {
          return label;
        }
      },
    );
}
