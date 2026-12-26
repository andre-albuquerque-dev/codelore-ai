/** One file a person sends, of any of these formats, as clean Markdown. */
import { extname } from 'node:path';
import { MEETING } from '../acervo.ts';
import { redact } from '../files.ts';
import { codeLines } from '../pages/markdown.ts';
import { count } from '../text.ts';
import { UserError } from '../user-error.ts';
import { toMarkdown, wrap, type Block, type Reading } from './blocks.ts';
import { decode, pageInside } from './decode.ts';
import { clock, dateIn, isMeeting, titleFrom, transcriptIn } from './meeting.ts';
import { readOffice } from './office.ts';
import { readPdf } from './pdf.ts';
import { anonymous, withoutContacts } from './people.ts';
import { readWeb } from './web.ts';

export interface Converted {
  kind: 'meeting' | 'document';
  title: string;
  date?: string;
  text: string;
  /** What the file has and the text does not. */
  left: string[];
  /** Credentials taken out. */
  secrets: number;
  /** Who spoke, for the screen only: `Pessoa 1 = Marina Souza`. */
  people: string[];
  /** Length of the meeting, as `1:02:03`. */
  length?: string;
  /** The name of the file, without the people of the meeting. */
  from: string;
}

const MAX_TEXT = 1_000_000;

export async function convert(name: string, bytes: Buffer): Promise<Converted> {
  const { blocks, text: written, ...reading } = await read(name, bytes);
  const title = reading.title ?? (titleFrom(name) || 'Reunião');
  const lines = written ?? blocks.map(linesOf).join('\n');
  const transcript = transcriptIn(lines, titleFrom(name) || 'Reunião');
  const people = anonymous([...new Set(transcript?.turns.map(({ speaker }) => speaker).filter(Boolean))]);
  const kind = transcript || isMeeting(title) || isMeeting(titleFrom(name)) ? 'meeting' : 'document';

  let text = written ?? toMarkdown(withoutTitle(blocks, title));
  if (transcript)
    text = transcript.turns
      .map(({ at, speaker, text: said }) => {
        const who = [at === undefined ? '' : clock(at), people.labels.get(speaker) ?? ''];
        return wrap(`${who.filter(Boolean).join(' ')}: ${said}`);
      })
      .join('\n\n');
  const { text: safe, secrets } = redact(text);
  text = withoutContacts(people.hide(safe)).trim();
  if (!text) throw new UserError('não encontrei texto no arquivo');
  if (kind === 'meeting' && text.length > MEETING)
    throw new UserError(
      'a conversa passa de umas quatro horas, e a IA não lê tudo de uma vez. Separe em dois arquivos',
    );
  const size = Buffer.byteLength(text);
  if (size > MAX_TEXT)
    throw new UserError(
      `o arquivo tem ${(size / 1e6).toFixed(1).replace('.', ',')} MB de texto, e o limite é 1 MB. Separe em partes`,
    );

  // The name of the file and the first lines tell the day of a meeting. The day it was saved does not. In a
  // document, a date alone may be of anything, so the line has to say what it is.
  const opening = transcript
    ? transcript.header
    : text
        .split('\n')
        .slice(0, 12)
        .filter(
          (line) => kind === 'meeting' || /atualiza|vers[ãa]o|revis|\bdata\b|updated|version/i.test(line),
        );
  const date =
    dateIn(name) ?? opening.map(dateIn).find(Boolean) ?? (kind === 'document' ? reading.date : undefined);
  const clean = (value: string) => withoutContacts(people.hide(value));
  const last = transcript?.turns.at(-1)?.at;
  return {
    kind,
    title: clean(title),
    date,
    text,
    // The pictures of a transcript are the faces of who speaks.
    left: transcript ? [] : reading.left,
    secrets: secrets.length,
    people: [...people.labels].map(([person, label]) => `${label} = ${person}`),
    length: last === undefined ? undefined : clock(last),
    from: clean(name.normalize('NFC')),
  };
}

const linesOf = (block: Block): string =>
  'rows' in block
    ? block.rows.map((row) => row.join(' ')).join('\n')
    : 'code' in block
      ? block.code
      : 'item' in block
        ? block.item
        : block.text;

const withoutTitle = (blocks: Block[], title: string) => {
  const [first] = blocks;
  const same = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase();
  return first && 'heading' in first && same(first.text) === same(title) ? blocks.slice(1) : blocks;
};

/** The content says what the file is. Its name only decides between the kinds of plain text. */
async function read(name: string, bytes: Buffer): Promise<Reading & { text?: string }> {
  const extension = extname(name).toLowerCase();
  const starts = (mark: string) => bytes.subarray(0, mark.length).equals(Buffer.from(mark, 'latin1'));
  if (/^\.(mp4|m4a|mp3|wav|mov|webm|mkv)$/.test(extension))
    throw new UserError(
      'é uma gravação, e só leio texto. No Teams, abra a reunião, vá em Recapitular, Transcrição, e baixe o arquivo .vtt ou .docx',
    );
  if (/^\.(png|jpe?g|gif|webp|bmp|heic|svg)$/.test(extension))
    throw new UserError('é uma imagem, e só leio texto. Passe por um programa de OCR');
  if (starts('PK\x03\x04')) return readOffice(bytes);
  if (bytes.subarray(0, 1_024).includes('%PDF-')) return readPdf(bytes);
  // The older format of Office, which is also the one that carries files with a password.
  if (starts('\xd0\xcf\x11\xe0'))
    throw new UserError(
      /^\.(docx|pptx|xlsx)$/.test(extension)
        ? 'o arquivo está protegido, por senha ou por rótulo de confidencialidade. Se ele é confidencial, deixe de fora ou fale com o dono'
        : 'é o formato antigo do Office. Abra o arquivo e salve como .docx, .pptx ou .xlsx',
    );
  const page = /^mime-version:/im.test(bytes.toString('latin1', 0, 2_000)) && pageInside(bytes);
  const text = decode(page || bytes).replace(/\r\n?/g, '\n');
  if (text.includes('\0')) throw new UserError('não é um arquivo de texto que eu saiba ler');
  if (page || /^\.html?$/.test(extension) || /^\s*<(!doctype html|html)\b/i.test(text)) return readWeb(text);
  if (/^\.[ct]sv$/.test(extension)) return { blocks: [{ rows: readTable(text) }], left: [] };
  return { ...readMarkdown(text), blocks: [], left: [] };
}

/** Notes that are already text stay as they are. Only what is too long to cite is cut in lines. */
function readMarkdown(text: string): { title?: string; text: string } {
  const [, meta = '', rest = text] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text) ?? [];
  const title =
    /^title:[ \t]*["']?(.+?)["']?[ \t]*$/m.exec(meta)?.[1] ?? /^\s*# +(.+)$/m.exec(rest.slice(0, 2_000))?.[1];
  const code = codeLines(rest);
  const lines = rest.split('\n').map((line, i) => {
    if (line.length < 240 || code.has(i) || /^\s*\|/.test(line)) return line;
    const start = /^\s*(?:(?:[-+*]|\d+[.)])\s+)?/.exec(line)![0];
    return start + wrap(line.slice(start.length), ' '.repeat(start.length));
  });
  return { title: title?.replace(/[*_`]/g, '').trim(), text: lines.join('\n') };
}

/** CSV as Excel writes it: in Brazil, with semicolons. */
function readTable(text: string): string[][] {
  const first = text.slice(0, text.indexOf('\n') + 1 || undefined);
  const separator = [';', '\t', ','].find((mark) => first.includes(mark)) ?? ',';
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted && char === '"' && text[i + 1] === '"') cell += text[++i];
    else if (char === '"' && (quoted || !cell)) quoted = !quoted;
    else if (!quoted && (char === separator || char === '\n')) {
      rows.at(-1)!.push(cell);
      cell = '';
      if (char === '\n') rows.push([]);
    } else cell += char;
  }
  rows.at(-1)!.push(cell);
  return rows;
}

/** One line for the person who sent the file. */
export function describe({ kind, date, length, people, left, secrets }: Converted): string {
  const day = date ? ` de ${date.split('-').reverse().join('/')}` : '';
  return [
    kind === 'meeting'
      ? `Reunião${day}${length ? `, ${length} de conversa` : ''}${people.length ? `, ${count(people.length, 'pessoa', 'pessoas')}` : ''}.`
      : `Documento${day}.`,
    date ? '' : 'Não achei a data: escreva em "date", no começo do arquivo.',
    left.length ? `Ficou de fora: ${left.join(', ')}.` : '',
    secrets
      ? `Tirei ${count(secrets, 'credencial', 'credenciais')}: troque a senha, porque ela estava no arquivo.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}
