/** `codelore add`: brings files from outside into `material/`, as text that a person can read and correct. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { stringify } from 'yaml';
import { READABLE } from '../material.ts';
import { isSecretFile, walkFolder } from '../files.ts';
import { shortHash } from '../hash.ts';
import { slug } from '../text.ts';
import { UserError, type Workspace } from '../workspace.ts';
import { convert, describe } from './convert.ts';

export interface Added {
  from: string;
  /** Where the text is now, or undefined when the file was not read. */
  file?: string;
  /** What came of it, or why it was not read. */
  note: string;
  people: string[];
}

export const MAX_FILE = 60_000_000;

/** Without paths, it takes what is waiting in `material/`. The original files are never changed, moved or copied. */
export async function addFiles(workspace: Workspace, paths: string[]): Promise<Added[]> {
  const waiting = await workspace.readMaterial();
  const known = new Map([...workspace.notes].flatMap(([file, { mark }]) => (mark ? [[mark, file]] : [])));
  const added: Added[] = [];
  const wanted = paths.length
    ? paths.flatMap(filesIn)
    : waiting.map((file) => ({ path: workspace.path('material', file), name: file }));
  for (const { path, name } of wanted) {
    const skip = (note: string) => added.push({ from: name, note, people: [] });
    if (isSecretFile(path)) {
      skip('looks like a password file, so I did not open it');
      continue;
    }
    if (statSync(path).size > MAX_FILE) {
      skip('the file is over 60 MB. Split it into parts');
      continue;
    }
    const bytes = readFileSync(path);
    const mark = shortHash(bytes.toString('latin1'));
    const before = known.get(mark);
    if (before) {
      added.push({ from: name, file: before, note: 'Already here, unchanged.', people: [] });
      continue;
    }
    try {
      const converted = await convert(basename(name), bytes);
      const { title, kind, date, text, people } = converted;
      const from = [...name.split(/[\\/]/).slice(0, -1), converted.from].join('/');
      const file = freeName(workspace, [date, slug(title).slice(0, 80)].filter(Boolean).join('-'), from);
      const head = stringify({ title, kind, ...(date && { date }), from, mark }, { lineWidth: 0 });
      workspace.write(workspace.path('material', file), `---\n${head}---\n\n${text}\n`);
      known.set(mark, file);
      added.push({ from: name, file, note: describe(converted), people });
    } catch (error) {
      if (!(error instanceof UserError)) throw error;
      skip(error.message);
    }
  }
  return added;
}

/** Two files may have the same title. The same file with another content is a new version, and replacing is up to the person. */
function freeName(workspace: Workspace, base: string, from: string): string {
  for (let i = 1; ; i++) {
    const file = `${base}${i > 1 ? `-${i}` : ''}.md`;
    const path = workspace.path('material', file);
    if (!existsSync(path)) return file;
    if (new RegExp(`^from: "?${RegExp.escape(from)}"?$`, 'm').test(readFileSync(path, 'utf8')))
      throw new UserError(
        `material/${file} came from another version of this file. To bring in the new one, delete that and run again`,
      );
  }
}

function filesIn(path: string): { path: string; name: string }[] {
  const full = resolve(path);
  const stat = statSync(full, { throwIfNoEntry: false });
  if (!stat) throw new UserError(`I could not find "${path}". If the path has spaces, put it in quotes.`);
  if (stat.isFile()) return [{ path: full, name: basename(full) }];
  return (
    walkFolder(full)
      // Word leaves these beside a file that is open.
      .filter((file) => READABLE.test(file) && !/(^|\/)~\$/.test(file))
      .sort()
      .map((file) => ({ path: join(full, file), name: `${basename(full)}/${file}` }))
  );
}
