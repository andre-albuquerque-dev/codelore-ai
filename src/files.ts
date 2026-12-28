import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { committedFiles, git, whyNot } from './git.ts';

const IGNORED_FOLDER =
  /(^|\/)(node_modules|\.git|dist|build|out|coverage|vendor|\.next|\.nuxt|\.angular|\.cache|\.yarn|\.codelore|storybook-static|__snapshots__)\//;
const IGNORED_FILE = /(\.min\.(js|css)|\.map|\.snap|-lock\.(json|yaml)|\.lock|\.d\.ts)$/i;
/** Never opened, whatever they contain. */
const SECRET_FILE = new RegExp(
  `(^|/)(${[
    '\\.envrc',
    // `.env`, `.env.local`, `.env-prod`, `prod.env`, `env.production`. The ones made to be copied are welcome.
    '(?![^/]*(example|exemplo|sample|template|dist))(\\.env([._-][^/]*)?|[^/]*\\.env|env\\.(prod|dev|local|stag|test|homol)[^/.]*)',
    '[^/]*\\.(pem|key|p12|pfx|jks|keystore|ppk|kdbx|tfvars)',
    'id_(rsa|dsa|ed25519|ecdsa)',
    '\\.(npmrc|netrc|pgpass|htpasswd|git-credentials)',
    '\\.docker/config\\.json|accessTokens\\.json|local\\.settings\\.json|kubeconfig',
    '[^/]*(credentials?|secrets?|service[-_]?account)[^/]*\\.(json|ya?ml|properties|toml|ini|txt)|credentials',
  ].join('|')})$`,
  'i',
);
const MAX_BYTES = 1_000_000;
const isWorthReading = (path: string) =>
  !IGNORED_FOLDER.test(path) && !IGNORED_FILE.test(path) && !SECRET_FILE.test(path);
export const isSecretFile = (path: string) => SECRET_FILE.test(path.replaceAll('\\', '/'));

/** An e-mail in CODEOWNERS says who the person is. The domain says enough, and the proof leads to the rest. */
const withoutPeople = (path: string, text: string) =>
  /(^|\/)CODEOWNERS$/.test(path) ? text.replace(/[\w.+-]+(?=@[\w-]+\.)/g, '***') : text;

/**
 * The text of a repository, by path, already without secrets. Only what was committed, when it is under git.
 * `skip` is the folder of the documentation itself, when it lives inside the repository.
 */
export async function readRepo(root: string, skip?: string) {
  const isWanted = (path: string) => isWorthReading(path) && !(skip && path.startsWith(`${skip}/`));
  const files = new Map<string, string>();
  const secrets: ({ path: string } & Secret)[] = [];
  const add = (path: string, read: ReturnType<typeof readText>) => {
    if (!read) return;
    files.set(path, withoutPeople(path, read.text));
    for (const secret of read.secrets) secrets.push({ path, ...secret });
  };
  const committed = await committedFiles(root, (path, bytes) => isWanted(path) && bytes <= MAX_BYTES);
  for (const [path, content] of [...(committed ?? [])].sort(byPath)) add(path, clean(content, path));
  if (!committed)
    for (const path of walkFolder(root).filter(isWanted).sort()) add(path, readText(root, path));
  return { files, secrets, underGit: Boolean(committed) };
}
const byPath = ([a]: [string, unknown], [b]: [string, unknown]) => (a < b ? -1 : 1);

/** Files of a folder where people drop documents, committed or not, as forward-slash paths. Respects .gitignore. */
export async function listFiles(root: string): Promise<string[]> {
  const known = await git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
  if (known === undefined) await whyNot(root);
  const paths = known === undefined ? walkFolder(root) : [...new Set(known.split('\0').filter(Boolean))];
  return paths.filter(isWorthReading).sort();
}

/** Every file of a folder, committed or not, ignored or not, as forward-slash paths. */
export function walkFolder(root: string, prefix = ''): string[] {
  return readdirSync(join(root, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = prefix + entry.name;
    if (entry.isDirectory()) return IGNORED_FOLDER.test(`${path}/`) ? [] : walkFolder(root, `${path}/`);
    return entry.isFile() ? [path] : [];
  });
}

/** True when `path` names, by its real name, a file inside `root` that is worth reading. */
function isAllowed(root: string, path: string): boolean {
  if (/[\\:\0]/.test(path) || path.startsWith('/') || path.split('/').includes('..')) return false;
  let real: string;
  try {
    real = relative(realpathSync.native(root), realpathSync.native(join(root, path)))
      .split(sep)
      .join('/');
  } catch {
    return false;
  }
  // Any difference means a link, a short name or a trailing dot led somewhere else.
  const same = process.platform === 'win32' ? real.toLowerCase() === path.toLowerCase() : real === path;
  return same && !new RegExp(IGNORED_FOLDER, 'i').test(real) && !SECRET_FILE.test(real);
}

/** File text with secrets removed, or undefined for links, binaries, huge, missing and forbidden files. */
export function readText(root: string, path: string): { text: string; secrets: Secret[] } | undefined {
  if (!isAllowed(root, path)) return undefined;
  const full = join(root, path);
  const stat = lstatSync(full, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.size > MAX_BYTES) return undefined;
  return clean(readFileSync(full), path);
}

function clean(content: Buffer, path: string) {
  if (content.includes(0)) return undefined;
  return redact(
    content
      .toString('utf8')
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n'),
    path,
  );
}

export interface Secret {
  line: number;
  /** `certain`: the format only exists for credentials. `possible`: a value that looks like one, by its name. */
  level: 'certain' | 'possible';
}

export const REDACTED = 'REMOVED_SECRET';

// Every repetition below is bounded or starts at a fixed mark, so no file can make the search slow.
const CERTAIN = [
  /(?<value>-----BEGIN [A-Z ]{0,30}PRIVATE KEY-----(?:(?!-----)[\s\S])*-----END [A-Z ]{0,30}PRIVATE KEY-----)/g,
  // AWS, GitHub, GitLab, Slack, Google, Stripe, npm, Atlassian, SendGrid, Vault and OpenAI-style keys.
  /(?<![\w-])(?<value>(?:AKIA|ASIA)[0-9A-Z]{16}|gh[pousr]_\w{36,}|github_pat_\w{40,}|gl(?:pat|dt|rt|cbt|ptt)-[\w-]{16,}|xox[abeprs]-[\w-]{10,}|AIza[\w-]{35}|GOCSPX-[\w-]{20,}|ya29\.[\w-]{20,}|[rs]k_(?:live|test)_\w{16,}|npm_[A-Za-z0-9]{36}|ATATT3[\w=-]{40,}|SG\.[\w-]{16,}\.[\w-]{16,}|hvs\.[\w-]{20,}|sk-(?=[\w-]*\d)[\w-]{24,})/g,
  /(?<![\w-])(?<value>eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{5,})/g,
  /hooks\.slack\.com\/services\/(?<value>[\w/]{20,})/g,
  /\b(?:AccountKey|SharedAccessKey)=(?<value>[\w+/=]{30,})/gi,
];
/** The place says it is a credential. */
const PLACED = [
  // Up to the last `@` of the address: the password may have one too.
  /:\/\/[^\s:@/'"`]{0,80}:(?!\$\w+@)(?<value>(?:[^\s/'"`$]|\$(?!\{)){3,200})@/g,
  /\bBasic (?<value>(?=[A-Za-z0-9+/]{0,200}?(?:\d|=|[a-z][A-Z]))[A-Za-z0-9+/]{12,}={0,2})/g,
  /\bBearer (?<value>(?=[\w.~+/-]*\d)[\w.~+/-]{16,})/g,
  /[?&][\w-]{0,30}(?:token|api_?key|secret|password|senha|signature|sig)=(?<value>[^&#"'`\s${}<]{8,400})/gi,
  /\s-u\s{1,5}\\?["']?[\w.@-]{1,80}:(?<value>[^\s"'`$]{4,200})/g,
  /\bmysql\w{0,10}\b[^\n|;&]{0,200}\s-p\\?["']?(?<value>[^\s"'`$\\-][^\s"'`$]{2,200})/g,
  // `-p` is a port for `docker run` and for `ssh`, so only the forms that take a password count.
  /\b(?:sshpass(?=\s{1,5}-p)|mongo\w{0,10}|(?:docker|podman|az|helm|oc)\b[^\n|;&]{0,80}?\slogin)\b[^\n|;&]{0,200}?\s-p[ =]{0,5}\\?["']?(?<value>[^\s"'`$\\-][^\s"'`$]{2,200})/g,
  /\b(?:redis-cli\b[^\n|;&]{0,200}?\s-a|(?:sqlcmd|bcp)\b[^\n|;&]{0,200}?\s-P)[ =]{0,5}\\?["']?(?<value>[^\s"'`$\\-][^\s"'`$]{2,200})/g,
  /["'`;]\s{0,5}(?:password|pwd)\s{0,5}=\s{0,5}(?<value>[^\s;"'`${}]{4,200})(?=[;"'`])/gi,
];
/** A name and a value. What the name says decides how much the value has to look like a secret. */
const NAMED = {
  /** `apiKey: 'x'`, `KEY: string = 'x'`, `process.env.KEY || 'x'`, `<a token="x">`. */
  quoted:
    /(?<![\w$.-])(?<name>[\w$.-]{2,80})["'\]\\]{0,3}\s{0,10}(?:\??:\s{0,3}[\w<>[\]|., ]{1,60}=|=>|\|\||\?\?|:=|!?={1,3}|:)\s{0,10}(?<quote>\\?["'`])(?<value>(?:(?!\k<quote>)(?:[^\\\n\s]|\\.)){4,400})\k<quote>/g,
  /** Kubernetes and .NET keep the name and the value in separate fields. XML keeps the name in the tag. */
  apart:
    /(?<![\w-])name:\s{0,5}["']?(?<name>[\w.-]{2,80})["']?[ \t]{0,5}\n\s{0,40}value:\s{0,5}["']?(?<value>[^\s"']{4,200})/g,
  attribute: /["'](?<name>[\w.:-]{2,80})["']\s{1,10}value\s{0,5}=\s{0,5}["'](?<value>[^"'\s]{4,200})/g,
  element: /<(?<name>[\w:.-]{2,80})>(?<value>[^<\s]{4,200})<\//g,
  /** `ENV KEY x`, the older form in a Dockerfile. */
  image:
    /^[ \t]{0,20}(?:ENV|ARG)[ \t]{1,10}(?<name>\w{2,80})[ \t]{1,10}(?<value>[^\s"'`$=][^\s"'`]{3,200})/gim,
  flag: /(?<![\w-])--(?<name>[\w-]{2,60})[ =]\\?["']?(?<value>[^\s"'`;|&<>$\\][^\s"'`;|&<>]{5,200})/g,
  /** `KEY=x`, as in shell commands and `.env` files. */
  environment: /(?<![\w$.-])(?<name>[A-Z][A-Z0-9_]{1,80})=(?<value>[^\s"'`;,&|<>(){}[\]]{6,200})/g,
  /** `key: x`, as in YAML and in what people write. In code, the value would be the name of something. */
  written: /(?<![\w$.-])(?<name>[\w$.-]{2,80})\s{0,10}[:=]\s{0,10}(?<value>[^\s"'`;,&|<>(){}[\]]{6,200})/g,
};
/** "user admin, password x1y2z3" (or "senha"), as people write in their notes. */
const TOLD =
  /\b(?:senha|password)\s{1,3}(?:(?:é|is)\s{1,3})?["'`]?(?<value>(?=[^\s"'`,;()<>]{0,60}\d)(?=[^\s"'`,;()<>]{0,60}[a-z])[^\s"'`,;()<>]{6,60})/gi;
/** "**Admin password (staging):** `x1y2z3`": emphasis and a few words between the name and the value. */
const EXPLAINED =
  /(?<![\p{L}\d$.-])(?<name>senha|password|token|secret|segredo|credencial|(?:api|access)[ _-](?:key|token)|chave (?:d[ea] )?(?:api|acesso|privada|secreta))(?=[ \t*_`(:])[*_`]{0,3}(?:[ \t]{1,3}[^\s:=|]{1,30}){0,4}[*_`]{0,3}[ \t]{0,5}:[*_` \t]{0,8}(?<value>[^\s"'`;,|<>(){}[\]*]{6,200})/giu;
const CODE = /\.([cm]?[jt]sx?|vue|svelte|java|kt|cs|py|go|rb|php|swift|dart|rs|scala)$/i;

const PASSWORD = /(senha|segredo|passw(or)?d|passphrase|pwd|secret)s?_$|_pass_$/;
const KEY =
  /_(token|credential|credencial|(api|x?api|access|account|private|secret|signing|encryption|shared|master|storage|subscription|auth|jwt|client)_?key|chave_?(d[ea]_)?(api|acesso|privada|secreta))s?_$/;
const RELATED =
  /_(senha|segredo|passw(or)?d|passphrase|pwd|secret|token|pass)s?_|_(api|access|private|secret)_?key_/;
/** `your-key`, `<token>`, `${TOKEN}`, `%TOKEN%`, `****`: written so that someone puts the value there. */
const PLACEHOLDER =
  /^([<%*{]|\$[A-Z_{(]|#\{|x{3}|\.{3}|(your|change|replace|insert|insira|coloque|example)\b)/i;
/** An address, a file or a path of names, as in `form.password`. */
const PLACE = /^(https?:|\.{0,2}\/|[a-z_$][\w$]*(\.[a-z_$][\w$]*)+$)/i;
/** `aurora.token.v2`: words with separators name things. */
const WORDS = /^[a-z]*\d*([-_.:/@][a-z]*\d*)+$/i;

/** `confirmPassword` as `_confirm_password_`. */
const spell = (name: string) =>
  `_${name
    .replace(/([a-z\d])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z\d]+/g, '_')}_`;

/** The text of a table cell without the marks of emphasis and code around it. */
function bare(cell: string): string {
  const isMark = (at: number) => /[\s*_`]/.test(cell[at]!);
  let [start, end] = [0, cell.length];
  while (start < end && isMark(start)) start++;
  while (end > start && isMark(end - 1)) end--;
  return cell.slice(start, end);
}

/** `silent` hides the value without telling anyone it is a problem. */
function judge(name: string, value: string, quoted: boolean): Secret['level'] | 'silent' | undefined {
  if (PLACEHOLDER.test(value) || PLACE.test(value)) return undefined;
  const called = spell(name.slice(Math.max(name.lastIndexOf('.'), name.lastIndexOf(':')) + 1));
  const random =
    (/\d/.test(value) && /\p{L}/u.test(value)) ||
    /[^\p{L}\p{M}\p{N}\s.:/_-]/u.test(value.replace(/\\(.)/g, '$1'));
  if (PASSWORD.test(called)) {
    if (random && value.length >= 6) return 'possible';
    // A label such as `password: 'Password'` or `password: 'Contraseña'` is not a value.
    if (called.includes(spell(value)) || /[^\x20-\x7e]/.test(value)) return undefined;
    return quoted || (/^[A-Z\d_]+$/.test(name) && value.length >= 8) ? 'silent' : undefined;
  }
  if (!random || value.length < 8 || WORDS.test(value)) return undefined;
  if (KEY.test(called)) return 'possible';
  // A pattern or a message about passwords is not one.
  return RELATED.test(called) && !/[\\^()[\]{}|?]/.test(value) ? 'possible' : undefined;
}

/** Runs before anything else sees the text, so no credential can reach a fact, a prompt or the portal. */
export function redact(raw: string, file = ''): { text: string; secrets: Secret[] } {
  const secrets: Secret[] = [];
  let text = raw;
  const hide = (pattern: RegExp, level: (name: string, value: string) => ReturnType<typeof judge>) => {
    let line = 1;
    let counted = 0;
    const source = text;
    text = source.replace(pattern, (match: string, ...rest: unknown[]) => {
      const { name = '', value: all } = rest.at(-1) as { name?: string; value: string };
      // The `\` before a quote belongs to the quote. Without it, the file is no longer JSON.
      const value = all.replace(/\\+$/, '');
      if (value.includes(REDACTED)) return match;
      const found = level(name, value);
      if (!found) return match;
      const start = match.lastIndexOf(value);
      const offset = (rest.at(-3) as number) + start;
      for (; counted < offset; counted++) if (source[counted] === '\n') line++;
      if (found !== 'silent') secrets.push({ line, level: found });
      const breaks = '\n'.repeat(value.split('\n').length - 1);
      return match.slice(0, start) + REDACTED + breaks + match.slice(start + value.length);
    });
  };
  for (const pattern of CERTAIN) hide(pattern, () => 'certain');
  for (const pattern of PLACED)
    hide(pattern, (_, value) =>
      PLACEHOLDER.test(value) ? undefined : /\d/.test(value) ? 'possible' : 'silent',
    );
  const { written, ...anywhere } = NAMED;
  for (const [kind, pattern] of Object.entries(anywhere))
    hide(pattern, (name, value) => judge(name, value, kind !== 'environment'));
  if (!CODE.test(file)) {
    hide(written, (name, value) => judge(name, value, false));
    hide(TOLD, (_, value) => (PLACEHOLDER.test(value) || WORDS.test(value) ? undefined : 'possible'));
    hide(EXPLAINED, (name, value) => judge(name, value, false));
    hideColumns();
  }
  return { text, secrets: secrets.sort((a, b) => a.line - b.line) };

  /** In a table, the name of the value is at the top of the column or in the cell before it. */
  function hideColumns() {
    let named: string[] = [];
    let before: string[] = [];
    const lines = text.split('\n');
    lines.forEach((row, index) => {
      const cells = row.includes('|') ? row.split('|') : [];
      const names = cells.map(bare);
      if (!cells.length) named = [];
      else if (/^[\s|:-]+$/.test(row)) named = before;
      else
        lines[index] = cells
          .map((cell, column) => {
            const value = bare(cell);
            if (/^$|\s/.test(value) || value.includes(REDACTED)) return cell;
            const found =
              judge(names[column - 1] ?? '', value, false) ?? judge(named[column] ?? '', value, true);
            if (!found) return cell;
            if (found !== 'silent') secrets.push({ line: index + 1, level: found });
            return cell.replace(value, () => REDACTED);
          })
          .join('|');
      before = names;
    });
    text = lines.join('\n');
  }
}
