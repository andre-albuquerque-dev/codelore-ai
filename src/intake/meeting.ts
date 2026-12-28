/** Transcripts of meetings, from Teams and from other programs: who spoke, when and what was said. */
import { unescaped } from './tags.ts';

export interface Turn {
  /** Seconds since the start. */
  at?: number;
  speaker: string;
  text: string;
}

export interface Transcript {
  turns: Turn[];
  /** What comes before the first turn, such as the title, the date and the duration. */
  header: string[];
}

const TIME = '(?:\\d{1,2}:)?\\d{1,2}:\\d{2}';
const NAME = '\\p{L}(?!.*\\b20\\d\\d\\b)[^:;?!<>{}\\n]{1,60}?';
/** The ways programs write who speaks. `time` and `said` may come later, in the next lines. */
const SHAPES = [
  // `Marina Souza   0:03`, and the text below. This is Teams in Word.
  new RegExp(`^(?<name>${NAME})[\\s–—|,(\\[-]+(?<time>${TIME})[)\\]]?:?$`, 'u'),
  // `[00:00:03] Marina Souza: text`
  new RegExp(`^[[(]?(?<time>${TIME})[\\])]?[\\s–—-]*(?<name>${NAME}):\\s+(?<said>.+)$`, 'u'),
  // `Marina Souza (00:03): text`
  new RegExp(`^(?<name>${NAME})\\s*[[(](?<time>${TIME})[\\])]:?\\s+(?<said>.+)$`, 'u'),
  // `00:00:03 Marina Souza`, and the text below. This is the "Transcribe" of Word.
  new RegExp(`^(?<time>${TIME})\\s+(?<name>${NAME})$`, 'u'),
];
/** `Marina Souza: text`. Many documents are written like this, so it takes more to believe it. */
const UNTIMED = new RegExp(`^(?<name>\\p{Lu}${NAME.slice(5)}):\\s+(?<said>.+)$`, 'u');
/** `00:00:01.250 --> 00:00:03.000`, of subtitle files. */
const CUE = /^\s*(\d{1,3}:\d{1,2}(?::\d{1,2})?)(?:[.,]\d{1,3})?\s+-->\s/;
const NOTICE =
  /(started|stopped|iniciou|parou|interrompeu|encerrou|finalizou) (a |the )?(transcription|transcri[çc][ãa]o)/i;

export const isMeeting = (title: string) =>
  /(^|[^\p{L}])(ata|reuni[ãa]o|reuni[õo]es|meeting|planning|refinamento|refinement|sync|stand-?up|all-?hands|grooming|retro|retrospectiva|daily|kick-?off|recap)(?!\p{L})/iu.test(
    title,
  );

/** Undefined when the text is not a transcript. */
export function transcriptIn(text: string, title: string): Transcript | undefined {
  const lines = text.split('\n').map((line) => line.trim());
  if (lines.filter((line) => CUE.test(line)).length >= 2) return { turns: joined(cues(lines)), header: [] };
  const written = lines.filter((line) => line && !NOTICE.test(line));
  for (const shape of isMeeting(title) ? [...SHAPES, UNTIMED] : SHAPES) {
    const found = turnsBy(shape, written);
    if (isBelievable(found.turns, shape === UNTIMED ? written.length : 0))
      return { ...found, turns: joined(found.turns) };
  }
  return undefined;
}

function turnsBy(shape: RegExp, lines: string[]): Transcript {
  const turns: Turn[] = [];
  const header: string[] = [];
  for (const line of lines) {
    const { name, time, said = '' } = shape.exec(line)?.groups ?? {};
    const last = turns.at(-1);
    if (name) turns.push({ at: time ? secondsOf(time) : undefined, speaker: name.trim(), text: said });
    else if (last) last.text += ` ${line}`;
    else header.push(line);
  }
  return { turns, header };
}

/** People speak more than once, and the clock only goes forward. An agenda or a list of fields is not like that. */
function isBelievable(turns: Turn[], lines: number): boolean {
  const times = new Map<string, number>();
  for (const { speaker } of turns) times.set(speaker, (times.get(speaker) ?? 0) + 1);
  const back = turns.filter(({ at }, i) => i && at! < turns[i - 1]!.at!).length;
  return (
    turns.length >= 3 &&
    times.size <= turns.length / 1.5 &&
    back <= turns.length / 10 &&
    turns.filter(({ text }) => text.trim()).length >= turns.length / 2 &&
    turns.length >= lines * 0.6
  );
}

function cues(lines: string[]): Turn[] {
  const found: { at: number; said: string[] }[] = [];
  let current: (typeof found)[number] | undefined;
  for (const line of lines) {
    const [, time] = CUE.exec(line) ?? [];
    if (time) found.push((current = { at: secondsOf(time), said: [] }));
    else if (!line) current = undefined;
    else current?.said.push(line);
  }
  const spoken = found.filter(({ said }) => said.length);
  // Teams says who speaks with a tag. Zoom writes the name before the text, and older files put it in a line above.
  const labelOf = ({ said }: { said: string[] }) => UNTIMED.exec(said.join(' '))?.groups;
  const labelled = areNames(spoken.map((cue) => labelOf(cue)?.['name']));
  const above = areNames(spoken.map(({ said }) => (said.length > 1 ? said[0] : undefined)));
  let speaker = '';
  return spoken.flatMap((cue): Turn[] => {
    const { at, said } = cue;
    const text = said.join(' ');
    if (/<v[ .]/.test(text))
      return text
        .split(/(?=<v[ .])/)
        .map((part) => ({ at, speaker: nameIn(part) ?? '', text: withoutTags(part) }))
        .filter((turn) => turn.text);
    const label = labelled ? labelOf(cue) : undefined;
    if (label) speaker = label['name']!;
    else if (above && said.length > 1) speaker = said[0]!;
    const words = label ? label['said']! : above && said.length > 1 ? said.slice(1).join(' ') : text;
    return [{ at, speaker: withoutTags(speaker), text: withoutTags(words) }];
  });
}

const nameIn = (part: string) => {
  const name = /^<v[^\s>]* ([^>]*)>/.exec(part)?.[1];
  return name && unescaped(name).trim();
};
const withoutTags = (text: string) =>
  unescaped(text.replace(/<[^<>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();

/** Most speeches have one, and some come back: it is the name of who speaks, and not the start of a sentence. */
function areNames(labels: (string | undefined)[]): boolean {
  const found = labels.filter((label) => label && label.length < 60);
  return found.length > labels.length * 0.6 && new Set(found).size < found.length;
}

/** One speech comes in many pieces. Long ones stay in parts, so a citation can say the minute. */
function joined(turns: Turn[]): Turn[] {
  const result: Turn[] = [];
  for (const turn of turns) {
    const text = turn.text.replace(/\s+/g, ' ').trim();
    const last = result.at(-1);
    if (!text) continue;
    if (last?.speaker === turn.speaker && last.text.length < 400) last.text += ` ${text}`;
    else result.push({ ...turn, text });
  }
  return result;
}

const secondsOf = (time: string) => time.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);

/** `1:02:03` or `0:14` */
export function clock(seconds: number): string {
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60];
  const two = (n: number) => String(n).padStart(2, '0');
  return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(seconds % 60)}`;
}

const MONTHS = 'jan|feb|fev|mar|apr|abr|may|mai|jun|jul|aug|ago|sep|set|oct|out|nov|dec|dez';
const monthOf = (word: string) => {
  const at = [
    'jan',
    'feb fev',
    'mar',
    'apr abr',
    'may mai',
    'jun',
    'jul',
    'aug ago',
    'sep set',
    'oct out',
    'nov',
    'dec dez',
  ];
  return at.findIndex((names) => names.includes(word.slice(0, 3).toLowerCase())) + 1;
};

/** The first date in a name or in a line, as `2026-12-12`. */
export function dateIn(text: string): string | undefined {
  const [, y, , m, d] =
    /(?<!\d)(20\d\d)([-_.]?)(0[1-9]|1[0-2])\2(0[1-9]|[12]\d|3[01])(?!\d)/.exec(text) ?? [];
  if (y) return dateOf(+y, +m!, +d!);
  const [, a, first, b, year] = /(?<!\d)(\d{1,2})([/.-])(\d{1,2})[/.-](20\d\d)(?!\d)/.exec(text) ?? [];
  // The month comes first, as in the United States, unless that is impossible or the date has points.
  if (a) return +a > 12 || (first === '.' && +b! <= 12) ? dateOf(+year!, +b!, +a) : dateOf(+year!, +a, +b!);
  const [, day, month, of] =
    new RegExp(
      `(?<!\\d)(\\d{1,2})º?\\s+(?:de\\s+)?((?:${MONTHS})\\p{L}*)\\.?,?\\s+(?:de\\s+)?(20\\d\\d)`,
      'iu',
    ).exec(text) ?? [];
  if (day) return dateOf(+of!, monthOf(month!), +day);
  const [, name, number, from] =
    new RegExp(`((?:${MONTHS})\\p{L}*)\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d\\d)`, 'iu').exec(text) ??
    [];
  return name ? dateOf(+from!, monthOf(name), +number!) : undefined;
}

function dateOf(year: number, month: number, day: number): string | undefined {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : undefined;
}

/** `Planning-20261212_140312-Meeting Recording (1).vtt` is the planning. */
export const titleFrom = (file: string): string =>
  file
    .normalize('NFC')
    .replace(/\.\w{2,5}$/, '')
    .replace(/(?<!\d)20\d\d([-_.]?)\d\d\1\d\d(?:[ _T-]+\d\d[-.:]?\d\d(?:[-.:]?\d\d)?)?(?:UTC|Z)?(?!\d)/g, ' ')
    .replace(/(?<!\d)\d{1,2}[.-]\d{1,2}[.-]20\d\d(?!\d)/g, ' ')
    .replace(
      /meeting (recording|transcript(ion)?)|grava[çc][ãa]o d[ae] reuni[ãa]o|transcript(ion)?|transcri[çc][ãa]o/gi,
      ' ',
    )
    .replace(/\(\d+\)/g, ' ')
    .replace(/[_\s]+/g, ' ')
    .replace(/^[\s–-]+|[\s–-]+$/g, '')
    .replace(/ [–-] (?=[–-] )/g, ' ')
    .replace(/^\p{Ll}/u, (first) => first.toUpperCase());
