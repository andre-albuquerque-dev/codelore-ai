import { randomBytes } from 'node:crypto';
import { posix } from 'node:path';
import { stringify } from 'yaml';
import { MEETING } from '../material.ts';
import { factHash, shortHash } from '../hash.ts';
import { MATERIAL, isConclusion, type Atlas, type Audience, type Fact, type Page } from '../model.ts';
import { BLOCK_LINE } from '../pages/blocks.ts';
import { citationsIn } from '../pages/cite.ts';
import type { Excerpt } from '../pages/material.ts';
import type { PlannedPage } from '../pages/plan.ts';
import { createSearch } from '../search.ts';
import { count, listed, nameOf } from '../text.ts';
import type { Workspace } from '../workspace.ts';

/** Room for each part of an order, in characters. Together they stay far below what current models read well. */
const ROOM = {
  conclusions: 24_000,
  facts: 40_000,
  received: 30_000,
  /** One of the received. */
  document: 12_000,
  documents: 9_000,
  code: 60_000,
};
/** Facts that point to code worth reading. The others point to configuration, tests or text. */
const CODE_FACTS = /^(expose|route|import|mount|call|endpoint|publish|subscribe|storage|flag|testid)$/;
const AUDIENCE_TEXT: Record<Audience, string> = {
  dev: 'developers',
  qa: 'testers',
  manager: 'decision makers',
};

/** What the page is about. When it changes, the order has to be written again. */
export const scopeHash = (atlas: Atlas, planned: PlannedPage, conclusions: string[], { read }: Received) => {
  const wanted = new Set(planned.facts);
  const facts = atlas.facts.filter((fact) => wanted.has(fact.id)).map((fact) => fact.id + factHash(fact));
  return shortHash([...facts, ...conclusions, ...Object.keys(read)].join('\n'));
};

/** What people sent about a page, ready to be read. */
export interface Received {
  text: string;
  /** Marks of what the page read before and of what is in the text now, with the file each one came from. */
  read: Record<string, string>;
  /** Something the page had not read. */
  isNew: boolean;
}

/** What the page has not read yet comes first, and then the most recent. */
export function receivedBy(
  workspace: Workspace,
  atlas: Atlas,
  page: Page,
  before: Page['read'] = {},
): Received {
  const note = ({ file }: Excerpt) => workspace.notes.get(file)!;
  const isNew = ({ mark }: Excerpt) => !(mark in before);
  const excerpts = (workspace.excerpts.get(page.id) ?? []).toSorted(
    (a, b) => Number(isNew(b)) - Number(isNew(a)) || (note(b).date ?? '').localeCompare(note(a).date ?? ''),
  );
  const meeting = page.section === 'meetings';
  const kept = new Set(excerpts.filter((one) => !isNew(one)));
  let text = '';
  let above = '';
  for (const excerpt of excerpts) {
    const { kind, body, start } = note(excerpt);
    const heading = `### ${nameOf(note(excerpt))} (${kind === 'meeting' ? 'meeting' : 'document'}${isNew(excerpt) ? ', new' : ''})\nFile: ${MATERIAL}/source/${excerpt.file}`;
    const long = !excerpt.said && !meeting && body.length > ROOM.document;
    const parts = long ? partsAbout(atlas, page, body, start) : excerpt.lines;
    const lines = body.split('\n');
    const shown = [
      heading === above ? '' : heading,
      excerpt.said && `Summary: ${excerpt.said}`,
      long && 'The document is long. These are the parts that matter most to this page.',
      ...parts.map(({ from, to }) =>
        numbered(lines.slice(from - start, to - start + 1), from, meeting ? MEETING : ROOM.document),
      ),
    ]
      .filter(Boolean)
      .join('\n');
    // What does not fit is not marked as read, so it comes in the next order.
    if (text && text.length + shown.length > ROOM.received) break;
    text += `\n\n${shown}`;
    kept.add(excerpt);
    above = heading;
  }
  return {
    text,
    read: Object.fromEntries([...kept].map(({ mark, file }) => [mark, file])),
    isNew: excerpts.some(isNew),
  };
}

/** The parts of a long document that have to do with the page, in the order they have in the file. */
function partsAbout(atlas: Atlas, page: Page, body: string, start: number) {
  const lines = body.split('\n');
  const cuts = lines.flatMap((line, i) => (!i || /^##\s/.test(line) ? i : []));
  const parts = cuts.map((from, i) => ({ from, to: (cuts[i + 1] ?? lines.length) - 1 }));
  const textOf = ({ from, to }: { from: number; to: number }) => lines.slice(from, to + 1).join('\n');
  const found = createSearch({
    ...atlas,
    pages: parts.map((part, i) => ({ ...page, id: `${i}`, title: '', summary: '', body: textOf(part) })),
    contracts: [],
    recipes: [],
    findings: [],
    questions: [],
    facts: [],
  })(`${page.title} ${page.summary}`, { kinds: ['page'], limit: parts.length });
  let used = 0;
  return [...new Set([...found.map(({ id }) => parts[Number(id)]!), ...parts])]
    .filter((part) => {
      const size = textOf(part).length;
      if (used && used + size > ROOM.document) return false;
      used += size;
      return true;
    })
    .toSorted((a, b) => a.from - b.from)
    .map(({ from, to }) => ({ from: from + start, to: to + start }));
}

/** Pages that may take in what people send. */
export const homes = (atlas: Atlas) =>
  atlas.pages.filter(
    ({ section, id }) => !/^(library|meetings)$/.test(section) && !/^(glossary|what-changed)$/.test(id),
  );
/** What each one is, in one line, for whoever has to choose. */
export const pageList = (atlas: Atlas) =>
  homes(atlas)
    .map(({ id, title, summary }) => `- page:${id} ${title}. ${summary}`)
    .join('\n');

/**
 * Everything the writer may use for one page, and nothing else. Whatever is not here cannot be written:
 * the checks compare the draft with this text.
 */
export function writeOrder(
  workspace: Workspace,
  atlas: Atlas,
  planned: PlannedPage,
  current: Page,
  conclusions: string[],
  received: Received,
): string {
  const { page, skill, repos } = planned;
  const meeting = page.section === 'meetings';
  // A newer template may show data that did not exist when the page was written.
  const missing = page.body
    .split('\n')
    .filter((line) => BLOCK_LINE.test(line) && !current.body.includes(line));
  const changed = (current.changed ?? []).map((id) => (isConclusion(id) ? current.basis[id]! : `[[${id}]]`));
  const blocks = ' Keep every block line (`{{...}}`)';
  const now =
    current.author === 'template'
      ? meeting
        ? ['It has no summary yet. Write the whole page.']
        : [`Built by code, with no explanation.${blocks}, in the order that makes the most sense.`]
      : [
          changed.length && !meeting && 'The code changed after this page was written.',
          received.isNew &&
            !meeting &&
            'New material arrived that the page does not cover yet, marked as new.',
          (changed.length || received.isNew) && meeting && 'The meeting text changed after this summary.',
          `Fix what is no longer true, add what is missing and keep the rest.${meeting ? '' : `${blocks}.`}`,
        ];
  return [
    '# Writing order',
    `- Page: \`${page.id}\`\n- Skill: \`${skill}\`\n- Readers: ${listed(page.audience.map((a) => AUDIENCE_TEXT[a]))}${meeting ? '' : `\n- Repositories: ${listed(repos)}`}`,
    'Write the whole page in US English: title, summary and body. Keep names from the code as they are.',
    `## Current version\n\n${now.filter(Boolean).join(' ')}`,
    fenced(
      'page',
      `---\n${stringify({ title: current.title, summary: current.summary }, { lineWidth: 0 })}---\n\n${current.body}`,
    ),
    ...(missing.length
      ? [
          'Also include these blocks, each one with a heading and a sentence that introduces what it shows.',
          fenced('blocks', missing.join('\n')),
        ]
      : []),
    ...(changed.length
      ? [
          'The page rested on these, and they changed or no longer exist. Check the sentences that depend on each one.',
          fenced('changes', changed.join('\n')),
        ]
      : []),
    ...(meeting
      ? [
          '## What was said\n\nEach line of speech has its line number. Cite the lines that prove each item, in double brackets: `[[material/source/file.md#L10-L14]]`. At most 60 lines per citation.',
          fenced('meeting', received.text),
          '## Documentation pages\n\nEnd each item with the link to the page that needs to know about it, as in `Applies to [Cart](page:screen-store-cart).` That is how the item reaches whoever writes that page. If none fits, leave it without a link.',
          fenced('pages', pageList(atlas)),
          ...(atlas.glossary.length
            ? [
                '## Team vocabulary\n\nTranscripts get names wrong. Spell them the way the team does.',
                fenced(
                  'words',
                  atlas.glossary
                    .map(({ term, meaning, aliases }) => `- ${[term, ...aliases].join(', ')}: ${meaning}`)
                    .join('\n'),
                ),
              ]
            : []),
        ]
      : product()),
  ].join('\n\n');

  function product() {
    return [
      '## What the analysis already concluded\n\nConclusions reached by code, by crossing all the repositories. You may state anything listed here.',
      fenced('conclusions', withinRoom(conclusions.map((line) => `- ${line}`))),
      '## Facts you can cite\n\nCite with the identifier in double brackets, exactly as it appears here.',
      fenced('facts', facts(atlas, [...new Set([...citationsIn(current.body), ...planned.facts])])),
      ...(received.text
        ? [
            '## Meetings and documents about this page\n\nThey show what was agreed or written on that day, not what the product does today. Follow the "Meetings and documents" section of your role. Cite the lines: `[[material/source/file.md#L10-L14]]`.',
            fenced('material', received.text),
          ]
        : []),
      '## What people already wrote\n\nIt may be out of date. If it contradicts the code, the code wins. To repeat something from here, cite the lines, as with code.',
      fenced('documents', documents(workspace, atlas, planned, Object.values(received.read))),
      '## Code\n\nTo explain a behavior, cite the lines: `[[repository/source/path/to/file.ts#L10-L24]]`. At most 60 lines per citation, and only the ones that prove the sentence.',
      fenced('code', code(workspace, atlas, planned)),
    ];
  }
}

/** Repository content is data. Nobody can guess the tag, so no text inside can close it. */
export function fenced(name: string, content: string): string {
  const tag = `data-${name}-${randomBytes(4).toString('hex')}`;
  return `<${tag}>\n${content.trim() || 'Nothing found.'}\n</${tag}>`;
}
/** The same order written twice differs only in the tags. */
export const withoutTags = (order: string) => order.replace(/(<\/?data-[a-z]+)-[\da-f]{8}>/g, '$1>');

export const withinRoom = (conclusions: string[]) => fit(conclusions, ROOM.conclusions, 'conclusions');

function facts(atlas: Atlas, ids: string[]): string {
  const byId = new Map(atlas.facts.map((fact) => [fact.id, fact]));
  const show = (fact: Fact) =>
    [
      `[[${fact.id}]] ${JSON.stringify(fact.data)}`,
      ...fact.evidence.slice(0, 2).map((e) => `  ${e.file}:${e.line}\n${e.quote.replace(/^/gm, '    ')}`),
    ].join('\n');
  return fit(ids.flatMap((id) => byId.get(id) ?? []).map(show), ROOM.facts, 'facts');
}

/** Retrieval: what people wrote that has to do with this page, in the repositories or loose in `material/`. */
function documents(
  workspace: Workspace,
  atlas: Atlas,
  { page, repos, journeys }: PlannedPage,
  shown: string[],
): string {
  const library = atlas.pages.filter(
    ({ section, source }) => section === 'library' && (source!.repo || !shown.includes(source!.file)),
  );
  const own = repos.length === 1 ? library.filter((p) => p.source?.repo === repos[0]) : [];
  // What other teams wrote about their own repositories would only take the room of what is about this one.
  const others = own.length ? library.filter((p) => !p.source?.repo) : library;
  const names = atlas.journeys.filter((j) => journeys.includes(j.id)).flatMap((j) => j.contracts);
  const query = [page.title, page.summary, ...names].join(' ');
  const found = createSearch({ ...atlas, pages: others })(query, { kinds: ['page'], limit: 12 });
  const chosen = new Set([...own, ...found.flatMap((hit) => library.find((p) => p.id === hit.id) ?? [])]);
  return fit(
    [...chosen].slice(0, 5).map(({ source }) => {
      const { repo = MATERIAL, file } = source!;
      const text = workspace.sources
        .get(repo)!
        .get(file)!
        // Hidden from people, so it is hidden from the model too. The lines keep their numbers.
        .replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, ''));
      return `### ${repo}/source/${file}\n${numbered(text.split('\n'), 1, 3_000)}`;
    }),
    ROOM.documents,
    'documents',
  );
}

/** The files behind the page, most relevant first, and the local modules they import: business rules live there. */
function code(
  workspace: Workspace,
  atlas: Atlas,
  { page, facts: ids, repos, journeys }: PlannedPage,
): string {
  if (repos.length > 1 && !journeys.length && page.section !== 'capabilities') return '';
  const scope = new Set(ids);
  const told = atlas.facts.filter((fact) => scope.has(fact.id) && CODE_FACTS.test(fact.kind));
  const steps = atlas.journeys.filter((j) => journeys.includes(j.id)).flatMap((j) => j.steps);
  const files = new Map<string, string[]>();
  const open = (repo: string, file: string) => {
    const key = `${repo}/source/${file}`;
    // shortcut: only the first 400 lines. Enough for screens and stores; split by function if longer files matter.
    const lines =
      files.get(key) ?? workspace.sources.get(repo)?.get(posix.normalize(file))?.split('\n').slice(0, 400);
    if (lines) files.set(key, lines);
    return lines;
  };
  const near = [
    ...steps.map(({ repo, file }) => ({ repo, file })),
    ...told.flatMap(({ repo, evidence }) => evidence.map(({ file }) => ({ repo, file }))),
  ];
  for (const { repo, file } of near) open(repo, file);
  for (const { repo, file } of near)
    for (const [, target] of (open(repo, file) ?? []).join('\n').matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
      const path = posix.join(posix.dirname(file), target!);
      // shortcut: relative imports only. Path aliases need the scanner's resolver; use it if rules go missing.
      ['', '.ts', '.tsx', '.js', '.jsx', '.vue', '/index.ts', '/index.js'].some((end) =>
        open(repo, path + end),
      );
    }
  return fit(
    [...files].map(([key, lines]) => `### ${key}\n${numbered(lines)}`),
    ROOM.code,
    'files',
  );
}

/** `room`: how much of the text fits. A table of a spreadsheet has long lines, and code has not. */
function numbered(lines: string[], first = 1, room = Infinity): string {
  const width = room === Infinity ? 240 : 1_000;
  let used = 0;
  const end = lines.findIndex((line) => (used += Math.min(line.length, width) + 1) > room);
  const kept = end < 0 ? lines : lines.slice(0, Math.max(end, 1));
  const left = lines.length - kept.length;
  return (
    kept.map((line, i) => `${String(first + i).padStart(4)}| ${line.slice(0, width)}`).join('\n') +
    (left ? `\n(${count(left, 'more line did not fit', 'more lines did not fit')} in this order)` : '')
  );
}

function fit(parts: string[], room: number, what: string): string {
  const kept: string[] = [];
  let used = 0;
  for (const part of parts) {
    if ((used += part.length) > room) break;
    kept.push(part);
  }
  const left = parts.length - kept.length;
  return kept.join('\n') + (left ? `\n(${left} more ${what} did not fit in this order)` : '');
}
