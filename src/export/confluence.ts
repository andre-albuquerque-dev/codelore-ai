/** The same pages in Confluence storage format, and the publisher for Cloud and Data Center. */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import MarkdownIt from 'markdown-it';
import { safeAddress, whyFailed } from '../address.ts';
import type { Atlas } from '../model.ts';
import { UserError } from '../workspace.ts';
import { about, clean, documents, renderDoc, SECTION_TEXT, table, type Doc, type Format } from './render.ts';

export interface ConfluencePage {
  /** Stable identity of the page, whatever its title becomes. */
  key: string;
  parent?: string;
  title: string;
  /** Storage format (XHTML). */
  body: string;
}

export interface ConfluencePlan {
  /** Parents come before their children. */
  pages: ConfluencePage[];
}

const xml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const cdata = (text: string) => `<![CDATA[${text.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
const macro = (name: string, params: Record<string, string>, body = '') =>
  `<ac:structured-macro ac:name="${name}">${Object.entries(params)
    .map(([key, value]) => `<ac:parameter ac:name="${key}">${xml(value)}</ac:parameter>`)
    .join('')}${body}</ac:structured-macro>`;
const rich = (body: string) => `<ac:rich-text-body>${body}</ac:rich-text-body>`;

/** Names the Confluence code macro knows. It has none for TypeScript. */
const LANGUAGES: Record<string, string> = { js: 'javascript', ts: 'javascript', sh: 'bash', bash: 'bash' };
const codeMacro = (language: string, text: string) => {
  const known = LANGUAGES[language];
  return macro(
    'code',
    known ? { language: known } : {},
    `<ac:plain-text-body>${cdata(text)}</ac:plain-text-body>`,
  );
};

// `html: false` escapes any HTML found in the text, so the result is always well-formed.
const markdown = new MarkdownIt({ html: false, xhtmlOut: true });
markdown.renderer.rules.fence = markdown.renderer.rules.code_block = (tokens, i) =>
  codeMacro(tokens[i]!.info.trim().split(/\s/)[0]!, tokens[i]!.content.replace(/\n$/, ''));
markdown.renderer.rules.image = (tokens, i) => {
  const src = String(tokens[i]!.attrGet('src') ?? '');
  return /^https?:/i.test(src)
    ? `<ac:image><ri:url ri:value="${xml(src)}"/></ac:image>`
    : xml(tokens[i]!.content);
};

/** Confluence elements go around Markdown as placeholders, so Markdown never touches them. */
function storage(build: (keep: (xhtml: string) => string) => string): string {
  const kept: string[] = [];
  const keep = (xhtml: string) => `\uE000${kept.push(xhtml) - 1}\uE001`;
  // A document may bring these characters as `&#xE000;`. A number nobody kept stands for nothing.
  const restore = (text: string): string =>
    text.replace(/\uE000(\d+)\uE001/g, (_, n: string) => restore(kept[Number(n)] ?? ''));
  // A block element alone in its line must not stay inside a paragraph.
  const html = markdown
    .render(build(keep))
    .replace(/<p>(\uE000(\d+)\uE001)<\/p>/g, (whole, mark, n) =>
      /^<(ac:structured-macro|h2)/.test(kept[Number(n)]!) ? mark : whole,
    );
  return restore(html);
}

export function planConfluence(atlas: Atlas): ConfluencePlan {
  const safe = clean(atlas);
  const docs = documents(safe);

  // Titles are unique in a Confluence space.
  const titles = new Set<string>();
  const titleFor = (wanted: string, key: string) => {
    let title = wanted.replace(/\s+/g, ' ').trim().slice(0, 200) || key;
    if (titles.has(title.toLowerCase())) title = `${title} (${key})`;
    titles.add(title.toLowerCase());
    return title;
  };
  const root = titleFor(safe.name, 'inicio');
  const sections = Object.entries(SECTION_TEXT)
    .filter(([section]) => docs.some((d) => d.section === section))
    .map(([section, text]) => ({ section, title: titleFor(`${text}: ${safe.name}`, section), summary: '' }));
  const names = new Map<Doc, string>(docs.map((doc) => [doc, titleFor(doc.title, doc.key)]));

  const pageLink = (title: string, label: string, anchor?: string) =>
    `<ac:link${anchor ? ` ac:anchor="${xml(anchor)}"` : ''}><ri:page ri:content-title="${xml(title)}"/><ac:plain-text-link-body>${cdata(label)}</ac:plain-text-link-body></ac:link>`;
  const plain = (label: string) => label.replace(/\\(.)/g, '$1').replace(/[`*]/g, '');
  const external = (url: string, text: string) => `<a href="${xml(url)}">${xml(text)}</a>`;

  const body = (doc: Doc) =>
    storage((keep) => {
      const format: Format = {
        link: (to, label, anchor) => keep(pageLink(names.get(to)!, plain(label), anchor)),
        cite: (n, _place, url) => keep(`<sup>${url ? external(url, `[${n}]`) : `[${n}]`}</sup>`),
        sources: (list) =>
          keep(
            `<h2>Fontes</h2><ul>${list.map((s) => `<li>[${s.n}] ${s.url ? external(s.url, s.place) : `<code>${xml(s.place)}</code>`}</li>`).join('')}</ul>`,
          ),
        // Confluence draws no diagram without an app or a rendered image: the table says the same.
        diagram: (_nodes, _edges, rows) => rows,
        code: (language, text, collapsed) => {
          const block = codeMacro(language, text);
          return keep(collapsed ? macro('expand', { title: collapsed }, rich(block)) : block);
        },
        anchor: (name) => `${keep(macro('anchor', { '': name }))}\n\n`,
      };
      const status = {
        draft: ['Rascunho', 'Yellow'],
        approved: ['Aprovada', 'Green'],
        stale: ['Desatualizada', 'Red'],
      }[doc.page && doc.page.section !== 'library' ? doc.page.status : 'draft'] as [string, string];
      const lozenge =
        doc.page && doc.page.section !== 'library'
          ? `${macro('status', { title: status[0], colour: status[1] })} `
          : '';
      const note = `${about(doc).join(' ')} Mude o texto na documentação de origem: uma edição feita aqui impede a próxima publicação.`;
      const header = macro('info', {}, rich(`<p>${lozenge}${xml(note)}</p>`));
      return `${keep(header)}\n\n${renderDoc(safe, docs, doc, format)}`;
    });

  const index = (intro: string, children: { title: string; summary: string }[]) =>
    storage((keep) =>
      [
        intro.replace(/</g, '&lt;'),
        table(
          ['Página', 'Sobre'],
          children.map((c) => [keep(pageLink(c.title, c.title)), c.summary]),
        ),
      ].join('\n\n'),
    );

  const pages: ConfluencePage[] = [{ key: 'inicio', title: root, body: index(safe.summary, sections) }];
  for (const { section, title } of sections) {
    const own = docs.filter((d) => d.section === section);
    const parent = `secao-${section}`;
    const children = own.map((d) => ({ title: names.get(d)!, summary: d.summary }));
    pages.push({ key: parent, parent: 'inicio', title, body: index('', children) });
    for (const doc of own) pages.push({ key: doc.key, parent, title: names.get(doc)!, body: body(doc) });
  }
  return { pages };
}

export interface PublishOptions {
  /** Where the dry run and the publication leave the files. */
  folder: string;
  /** Without it nothing is written to Confluence. */
  publish?: boolean;
  env?: Record<string, string | undefined>;
}

export interface PublishResult {
  action: 'create' | 'update' | 'skip' | 'blocked';
  key: string;
  title: string;
  reason?: string;
}

/** Our versions are signed. A person gives a page back by saying so in the comment of a version. */
const OURS = /^codelore ([\da-f]{12}|pode atualizar)$/i;

interface Remote {
  id: string;
  version: { number: number; message?: string };
}
interface Property {
  id?: string;
  value: { key: string; hash: string; version: number };
  version: { number: number };
}

/** Writes the files and, with `publish`, creates or updates the pages. Never deletes anything. */
export async function publishConfluence(
  plan: ConfluencePlan,
  { folder, publish = false, env = process.env }: PublishOptions,
): Promise<PublishResult[]> {
  mkdirSync(folder, { recursive: true });
  for (const page of plan.pages) writeFileSync(join(folder, `${page.key}.xhtml`), page.body);
  writeFileSync(
    join(folder, 'plano.json'),
    `${JSON.stringify(
      plan.pages.map(({ key, parent, title }) => ({ key, parent, title })),
      null,
      2,
    )}\n`,
  );

  const { CONFLUENCE_URL: url, CONFLUENCE_SPACE: space, CONFLUENCE_TOKEN: token } = env;
  if (!url || !space || !token) {
    if (publish)
      throw new UserError('Para publicar, defina CONFLUENCE_URL, CONFLUENCE_SPACE e CONFLUENCE_TOKEN.');
    const reason = 'Sem credenciais, o Confluence não foi consultado.';
    return plan.pages.map(({ key, title }) => ({ action: 'create', key, title, reason }));
  }
  const { cloud, call } = connect(url, env.CONFLUENCE_USER, token);
  const product = plan.pages[0]!.title;
  const label = (key: string) =>
    `codelore-${createHash('sha256').update(`${product}\n${key}`).digest('hex').slice(0, 16)}`;

  let spaceId = '';
  if (cloud) {
    const found = await call<{ results: { id: string }[] }>(
      'GET',
      `/api/v2/spaces?keys=${encodeURIComponent(space)}`,
    );
    spaceId = found.results[0]?.id ?? '';
    if (!spaceId) throw new UserError(`Não encontrei o espaço "${space}" no Confluence.`);
  }

  const property = async (id: string): Promise<Property | undefined> =>
    cloud
      ? (await call<{ results: Property[] }>('GET', `/api/v2/pages/${id}/properties?key=codelore`)).results[0]
      : call<Property | undefined>('GET', `/rest/api/content/${id}/property/codelore`, undefined, true);

  /** By title first, which is immediate; by label when the title changed on either side. */
  const find = async (page: ConfluencePage) => {
    const title = encodeURIComponent(page.title);
    const byTitle = await call<{ results: Remote[] }>(
      'GET',
      cloud
        ? `/api/v2/pages?space-id=${spaceId}&title=${title}`
        : `/rest/api/content?type=page&spaceKey=${encodeURIComponent(space)}&title=${title}&expand=version`,
    );
    const titled = byTitle.results[0];
    let own = titled && (await property(titled.id));
    if (own?.value.key === label(page.key)) return { remote: titled, own, taken: false };
    const cql = encodeURIComponent(`label="${label(page.key)}" and space="${space.replace(/["\\]/g, '')}"`);
    const byLabel = await call<{ results: Remote[] }>(
      'GET',
      `/rest/api/content/search?cql=${cql}&expand=version`,
    );
    const labelled = byLabel.results[0];
    own = labelled && (await property(labelled.id));
    if (own?.value.key === label(page.key)) return { remote: labelled, own, taken: false };
    return { remote: undefined, own: undefined, taken: Boolean(titled) };
  };
  type Found = Awaited<ReturnType<typeof find>>;
  // Our updates sign the version, so a failure between page and property is not mistaken for a person.
  const edited = ({ remote, own }: Found) =>
    Boolean(remote) &&
    remote!.version.number !== own!.value.version &&
    !OURS.test(remote!.version.message ?? '');
  const HUMAN = (found: Found) =>
    `Alguém editou a página no Confluence depois da última publicação (versão ${found.remote!.version.number}). Leve a mudança para a documentação. Depois, salve a página com o comentário de versão "codelore pode atualizar", ou apague a página.`;

  const ids = new Map<string, string>();
  const results: PublishResult[] = [];
  for (const page of plan.pages) {
    const done = (action: PublishResult['action'], reason?: string) =>
      results.push({ action, key: page.key, title: page.title, reason });
    const parentId = page.parent ? ids.get(page.parent) : env.CONFLUENCE_PARENT;
    if (publish && page.parent && !parentId) {
      done('blocked', 'A página acima dela não foi publicada.');
      continue;
    }
    const hash = createHash('sha256')
      .update(JSON.stringify([page.title, page.body, page.parent ?? '']))
      .digest('hex');
    let found = await find(page);
    if (found.taken) {
      done('blocked', 'Já existe no espaço uma página com este título que o CodeLore não criou.');
      continue;
    }
    if (found.remote) ids.set(page.key, found.remote.id);
    if (found.remote && found.own!.value.hash === hash) {
      done(
        'skip',
        edited(found) ? 'Editada no Confluence; não há nada novo do código para enviar.' : undefined,
      );
      continue;
    }
    if (edited(found)) {
      done('blocked', HUMAN(found));
      continue;
    }
    if (!publish) {
      done(found.remote ? 'update' : 'create');
      continue;
    }

    const body = { representation: 'storage', value: page.body };
    const content = {
      type: 'page',
      title: page.title,
      space: { key: space },
      ancestors: parentId ? [{ id: parentId }] : undefined,
      body: { storage: body },
    };
    if (!found.remote) {
      const created = cloud
        ? await call<Remote>('POST', '/api/v2/pages', {
            spaceId,
            status: 'current',
            title: page.title,
            parentId,
            body,
          })
        : await call<Remote>('POST', '/rest/api/content', content);
      ids.set(page.key, created.id);
      const value = { key: label(page.key), hash, version: created.version.number };
      await call(
        'POST',
        cloud ? `/api/v2/pages/${created.id}/properties` : `/rest/api/content/${created.id}/property`,
        { key: 'codelore', value },
      );
      // Labels exist only in the v1 API, also on Cloud.
      await call('POST', `/rest/api/content/${created.id}/label`, [{ prefix: 'global', name: value.key }]);
      done('create');
      continue;
    }

    const id = found.remote.id;
    const put = () => {
      const version = { number: found.remote!.version.number + 1, message: `codelore ${hash.slice(0, 12)}` };
      return cloud
        ? call<Remote>('PUT', `/api/v2/pages/${id}`, {
            id,
            status: 'current',
            title: page.title,
            parentId,
            body,
            version,
          })
        : call<Remote>('PUT', `/rest/api/content/${id}`, { ...content, id, version });
    };
    let updated: Remote;
    try {
      updated = await put();
    } catch (error) {
      if (!(error instanceof Conflict)) throw error;
      // Someone wrote between the read and the write: read again and decide again.
      found = await find(page);
      if (!found.remote || edited(found)) {
        done(
          'blocked',
          found.remote ? HUMAN(found) : 'A página mudou durante a publicação. Publique de novo.',
        );
        continue;
      }
      updated = await put();
    }
    const value = { key: label(page.key), hash, version: updated.version.number };
    await call(
      'PUT',
      cloud ? `/api/v2/pages/${id}/properties/${found.own!.id}` : `/rest/api/content/${id}/property/codelore`,
      { key: 'codelore', value, version: { number: found.own!.version.number + 1 } },
    );
    done('update');
  }
  return results;
}

class Conflict extends UserError {}

function connect(address: string, user: string | undefined, token: string) {
  const { hostname } = safeAddress(address, 'CONFLUENCE_URL');
  const atlassian = /(^|\.)atlassian\.(net|com)$/.test(hostname);
  if (atlassian && !user)
    throw new UserError('No Confluence Cloud, defina também CONFLUENCE_USER com o e-mail do token.');
  // An account name means Cloud (email and token). Data Center takes the token alone.
  const cloud = Boolean(user);
  let base = address.replace(/\/+$/, '');
  if (atlassian && !base.endsWith('/wiki')) base += '/wiki';
  const authorization = cloud
    ? `Basic ${Buffer.from(`${user}:${token}`).toString('base64')}`
    : `Bearer ${token}`;

  async function call<T>(method: string, path: string, body?: unknown, optional = false): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(base + path, {
        method,
        redirect: 'error',
        headers: {
          authorization,
          accept: 'application/json',
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      }).catch((error: Error) => {
        throw new UserError(`Não consegui falar com o Confluence: ${whyFailed(error)}.`);
      });
      if ((response.status === 429 || response.status === 503) && attempt < 5) {
        const after = Number(response.headers.get('retry-after') ?? 2 ** attempt);
        const seconds = Number.isFinite(after) ? Math.min(after, 60) : 5;
        await new Promise((done) => setTimeout(done, seconds * 1000));
        continue;
      }
      if (response.ok) return (await response.json()) as T;
      if (response.status === 404 && optional) return undefined as T;
      if (response.status === 401 || response.status === 403)
        throw new UserError(
          `O Confluence recusou o acesso (${response.status}). Confira CONFLUENCE_TOKEN${cloud ? ', CONFLUENCE_USER' : ''} e a permissão no espaço.`,
        );
      const detail = (await response.text()).replaceAll(token, '***').slice(0, 300);
      const message = `O Confluence respondeu ${response.status} a ${method} ${path.split('?')[0]}: ${detail}`;
      throw response.status === 409 ? new Conflict(message) : new UserError(message);
    }
  }
  return { cloud, call };
}
