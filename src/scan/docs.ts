import { git, type History } from '../git.ts';
import type { DocSection, Question } from '../model.ts';
import { escapeRegExp } from '../text.ts';
import type { Collector } from './collector.ts';
import { parseJson } from './manifest.ts';

const DOC_FILE =
  /(^|\/)(readme|contributing|architecture|changelog|docs?\/.+|adr[s]?\/.+|.+)\.(md|mdx|markdown)$/i;
const NOT_DOC = /(^|\/)(changelog|license|code_of_conduct|pull_request_template|issue_template\/.+)\.md$/i;

/** What the title of a section must say, in Portuguese or English, to count as an answer. Whole words only. */
const TITLES: Record<Exclude<Question, 'purpose'>, RegExp> = {
  setup:
    /\binstala(r|ndo|[çc][ãa]o)\b|\binstall(ing|ation)?\b|\bset[- ]?up\b|getting started|\bhow (to|do i) (run|install|start|use)\b|quick ?start|come[çc]ando|primeiros passos|como (rodar|executar|usar)|\brodando\b|\brunning\b|\brun (it |the \w+ )?local|\bdesenvolvimento\b|\bdevelopment\b/i,
  test: /\b(tests?|testes?|testing|testar|testando|e2e|qa)\b/i,
  architecture:
    /arquitet|architect|\bintegra(tions?|[çc][õo]es|[çc][ãa]o(?! cont[íi]nua))\b|\bcontra(tos?|cts?)\b|\bcom quem\b|\bcomunica/i,
  config:
    /\bconfig(s|ur(e|ar|ando|ing|ation|a[çc][ãa]o|a[çc][õo]es))?\b|\benvironments?\b|\bvari[áa]ve(l|is)\b|\bvariables?\b|\benv\b|\bambientes?\b/i,
  deploy:
    /\bdeploy(s|ing|ments?)?\b|\bpublica(r|ndo|[çc][ãa]o|[çc][õo]es)\b|\breleas(es?|ing)\b|\bimplanta|\bentregas?\b|\bci ?\/ ?cd\b|\bpipelines?\b|\besteiras?\b/i,
  // "One module at a time" is not about people, so the Portuguese word only counts where an English one would not be.
  owner:
    /\bequipe\b|\brespons[áa]ve(l|is)\b|\bcontatos?\b|\bcontact\b|\bmaintain(ers?|ed)\b|\bowners?(hip)?\b|\bteam\b|^((o|nosso) )?time( (de|do|da|respons.*))?\b(?! )|\b(com|do|no) o? ?time\b|^(get(ting)? )?support$|^suporte$/i,
  troubleshooting:
    /troubleshoot|\bfaqs?\b|\bproblemas\b|\b(common|known) (errors|issues|problems|mistakes)\b|\berros (comuns|conhecidos|frequentes)\b|\bd[úu]vidas\b|perguntas frequentes|\bgotchas?\b/i,
};
const README = /(^|\/)readme\.\w+$/i;
/** Only what introduces the repository tells what it is for. The others introduce themselves. */
const INTRODUCTION = /^(\.github\/|docs?\/)?(readme|index)\.\w+$/i;
/** Pages that TypeDoc writes for each function and type. They describe the code, not the repository. */
const REFERENCE = /(^|\/)(functions|interfaces|type-aliases|classes|variables|enumerations|modules)\/[^/]+$/;
const MINIMUM_ANSWER = 40;

export async function scanDocs(
  root: string,
  files: Map<string, string>,
  facts: Collector,
  history: History | undefined,
) {
  // Scripts of every package in the repository: a README may tell to run one inside a folder.
  const scripts = new Set(
    [...files]
      .filter(([path]) => /(^|\/)package\.json$/.test(path))
      .flatMap(([, text]) => Object.keys((parseJson(text).scripts as object | undefined) ?? {})),
  );
  for (const [path, content] of files) {
    if (!DOC_FILE.test(path) || NOT_DOC.test(path)) continue;
    const changed = history?.lastChange.get(path);
    const sections = answersIn(content, path);
    const fact = facts.add(
      'doc',
      path,
      {
        answers: Object.keys(sections) as Question[],
        sections,
        words: content.split(/\s+/).length,
        updatedAt: changed ? new Date(changed).toISOString() : undefined,
        broken: [],
      },
      path,
      1,
    );
    for (const { text, line } of await brokenReferences(root, content, files, scripts)) {
      fact.data.broken.push(text);
      facts.add('doc', path, fact.data, path, line);
    }
  }
  // A variable explained anywhere in the documentation counts as documented.
  const written = facts
    .all('doc')
    .map((fact) => files.get(fact.name) ?? '')
    .join('\n');
  for (const fact of facts.all('env'))
    fact.data.documented ||= new RegExp(`\\b${escapeRegExp(fact.name)}\\b`).test(written);
}

/** Which of the questions a document answers, and in which section. */
export function answersIn(markdown: string, file: string): Partial<Record<Question, DocSection>> {
  // A `#` inside a block of code is a comment of the shell, not a title.
  const blank = markdown.replace(/^(```|~~~)[\s\S]*?^\1/gm, (block) => block.replace(/^#/gm, ' '));
  let line = 1;
  const sections = blank.split(/^(?=#{1,6}\s)/m).map((section) => {
    const [first = '', ...body] = section.split('\n');
    const [, level = '', title = ''] = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(first) ?? [];
    const found = { title, level: level.length, line, body: body.join('\n').trim() };
    line += section.split('\n').length - 1;
    return found;
  });
  const named = sections.filter((section) => section.title);
  // The title of a README is the name of the project: `root-config` says nothing about configuration.
  if (README.test(file) && named[0]?.level === 1) named.shift();
  const answers: Partial<Record<Question, DocSection>> = {};
  if (REFERENCE.test(file)) return answers;
  if (INTRODUCTION.test(file) && firstParagraph(markdown).length >= MINIMUM_ANSWER)
    answers.purpose = { title: '', line: 1 };
  for (const [question, title] of Object.entries(TITLES) as [Question, RegExp][]) {
    const section = named.find((s) => title.test(s.title) && s.body.length >= MINIMUM_ANSWER);
    if (section) answers[question] = { title: section.title, line: section.line };
  }
  return answers;
}

/** First paragraph of prose, skipping titles, badges, lists and code. */
export function firstParagraph(markdown: string): string {
  const paragraph = markdown
    .replace(/```[\s\S]*?```|<!--[\s\S]*?-->/g, '')
    .split(/\n\s*\n/)
    .map((block) => block.replace(/^#{1,6}\s.*$/gm, '').trim())
    .find((block) => block && !/^(\[?!\[|[-*>|]\s?|<|\d+\.)/.test(block));
  return (paragraph ?? '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ');
}

/** Only what can be proven: a script that is not in any package.json, a file git says was deleted. */
async function brokenReferences(
  root: string,
  content: string,
  files: Map<string, string>,
  scripts: Set<string>,
) {
  const found: { text: string; line: number }[] = [];
  for (const [index, row] of content.split('\n').entries()) {
    // A flag right after `run` is not a script name.
    for (const [, script] of row.matchAll(/\b(?:npm run|pnpm run|yarn run)\s+(\w[\w:.-]*)/g))
      if (scripts.size && !scripts.has(script!)) found.push({ text: `npm run ${script}`, line: index + 1 });
    for (const [, path] of row.matchAll(/`\.?\/?([\w@.-]+(?:\/[\w@.[\]-]+)+\.\w{1,5})`/g)) {
      const exists = [...files.keys()].some((file) => file === path || file.endsWith(`/${path}`));
      if (!exists && (await git(root, ['log', '-1', '--diff-filter=D', '--format=%h', '--', path!]))?.trim())
        found.push({ text: path!, line: index + 1 });
    }
  }
  return found;
}
