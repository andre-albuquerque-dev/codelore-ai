/** Word, PowerPoint and Excel files, read as text. */
import { posix } from 'node:path';
import { count } from '../text.ts';
import { UserError } from '../user-error.ts';
import type { Block, Reading } from './blocks.ts';
import { all, contentOf, elements, find, parseXml, tags, type Element } from './tags.ts';
import { unzip, type Parts } from './zip.ts';

export function readOffice(bytes: Buffer): Reading {
  const parts = unzip(bytes);
  const main = [...relations(parts, '').values()].find(({ type }) => type === 'officeDocument')?.target;
  const read = main && { word: readWord, ppt: readSlides, xl: readSheets }[main.split('/')[0]!];
  if (!read) throw new UserError('não é um arquivo do Word, do PowerPoint nem do Excel');
  const core = parseXml(parts('docProps/core.xml') ?? '');
  const date = contentOf(find(core, 'coreProperties', 'modified')).slice(0, 10);
  return { ...read(parts, main), date: /^\d{4}-\d\d-\d\d$/.test(date) ? date : undefined };
}

/** What a part points to: other parts of the file, by the id the text uses, and addresses outside. */
function relations(parts: Parts, part: string): Map<string, { type: string; target: string }> {
  const file = `${posix.dirname(part)}/_rels/${posix.basename(part)}.rels`.replace(/^\.\//, '');
  const list = elements(find(parseXml(parts(file) ?? ''), 'Relationships'), 'Relationship');
  return new Map(
    list.map(({ attributes: { Id = '', Type = '', Target = '', TargetMode } }) => [
      Id,
      {
        type: Type.split('/').at(-1)!,
        target:
          TargetMode === 'External'
            ? Target
            : posix.join(Target.startsWith('/') ? '' : posix.dirname(part), Target).replace(/^\//, ''),
      },
    ]),
  );
}

const valueOf = (element: Element | undefined, name = 'val') =>
  element && Object.entries(element.attributes).find(([key]) => key.split(':').at(-1) === name)?.[1];
const isOff = (value: string | undefined) => value !== undefined && /^(0|false|off|none)$/.test(value);

/** Not text of the author, or text that is no longer there. */
const SKIPPED =
  /^(pPr|rPr|del|moveFrom|delText|instrText|Fallback|txbxContent|footnoteReference|endnoteReference)$/;

/** The words of a paragraph, a cell or a shape. Each paragraph ends in a line break. */
function textOf(element: Element, links?: ReturnType<typeof relations>): string {
  return elements(element)
    .map((child) => {
      const inside = () => textOf(child, links);
      switch (child.name) {
        case 't':
          return contentOf(child);
        case 'tab':
          return '   ';
        case 'br':
        case 'cr':
          return '\n';
        case 'noBreakHyphen':
          return '-';
        case 'p':
          return `${inside()}\n`;
        case 'fld':
          // The number of the slide and the date of today.
          return /slidenum|datetime/.test(child.attributes['type'] ?? '') ? '' : inside();
        case 'hyperlink': {
          const text = inside();
          const { target = '' } = links?.get(child.attributes['r:id'] ?? '') ?? {};
          return /^https?:/.test(target) && text.trim() && !text.includes(target)
            ? `[${text.trim()}](${target.replace(/[()\s]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)})`
            : text;
        }
        default:
          return SKIPPED.test(child.name) ? '' : inside();
      }
    })
    .join('');
}

const LEFT = {
  image: (n: number) => count(n, 'imagem', 'imagens'),
  chart: (n: number) => count(n, 'gráfico ou diagrama', 'gráficos ou diagramas'),
  slide: (n: number) => count(n, 'slide oculto', 'slides ocultos'),
  sheet: (n: number) => count(n, 'aba oculta', 'abas ocultas'),
  row: (n: number) => count(n, 'linha além do limite', 'linhas além do limite'),
};
const leftOut = (found: Partial<Record<keyof typeof LEFT, number>>): string[] =>
  Object.entries(found).flatMap(([kind, n]) => (n ? [LEFT[kind as keyof typeof LEFT](n)] : []));
const pictures = (root: Element) => ({
  image: all(root, 'blip').length + all(root, 'imagedata').length,
  chart: all(root, 'chart').length + all(root, 'relIds').length,
});

function readWord(parts: Parts, main: string): Omit<Reading, 'date'> {
  const links = relations(parts, main);
  const partOf = (type: string) =>
    parseXml(parts([...links.values()].find((link) => link.type === type)?.target ?? '') ?? '');

  const styles = new Map(
    elements(find(partOf('styles'), 'styles'), 'style').map((style) => [valueOf(style, 'styleId'), style]),
  );
  /** The first answer in the style and in the ones it is based on. */
  const inStyle = <T>(id: string | undefined, answer: (style: Element) => T | undefined): T | undefined => {
    for (let i = 0; id && i < 10; i++) {
      const style = styles.get(id);
      const found = style && answer(style);
      if (found !== undefined) return found;
      id = valueOf(find(style, 'basedOn'));
    }
    return undefined;
  };
  // Word keeps this name in English whatever the language of the program.
  const styleName = (style: Element) => valueOf(find(style, 'name'))?.toLowerCase() ?? '';
  const outline = (parent: Element) => {
    const level = Number(valueOf(find(parent, 'pPr', 'outlineLvl')) ?? 9);
    return level < 9 ? level + 1 : undefined;
  };
  const headingOf = (paragraph: Element, style: string | undefined) =>
    outline(paragraph) ??
    inStyle(style, (one) => Number(/^heading (\d)$/.exec(styleName(one))?.[1]) || outline(one));

  const numbering = find(partOf('numbering'), 'numbering');
  const lists = new Map(
    elements(numbering, 'num').map((num) => {
      const abstract = valueOf(find(num, 'abstractNumId'));
      const levels = elements(numbering, 'abstractNum').find(
        (one) => valueOf(one, 'abstractNumId') === abstract,
      );
      return [
        valueOf(num, 'numId'),
        elements(levels, 'lvl').map((level) => valueOf(find(level, 'numFmt')) ?? 'bullet'),
      ];
    }),
  );
  const counted = new Map<string, number[]>();
  const listItem = (paragraph: Element, style: string | undefined) => {
    const own = find(paragraph, 'pPr', 'numPr');
    const list = own ?? inStyle(style, (one) => find(one, 'pPr', 'numPr'));
    const id =
      valueOf(find(own, 'numId')) ?? inStyle(style, (one) => valueOf(find(one, 'pPr', 'numPr', 'numId')));
    if (!list || !id || id === '0') return undefined;
    const level = Number(valueOf(find(list, 'ilvl')) ?? 0);
    if (/^(bullet|none)$/.test(lists.get(id)?.[level] ?? 'bullet')) return { level };
    const numbers = counted.get(id) ?? [];
    numbers.length = level + 1;
    numbers[level] = (numbers[level] ?? 0) + 1;
    counted.set(id, numbers);
    return { level, number: numbers[level] };
  };

  let title: string | undefined;
  const blocks: Block[] = [];
  const walk = (parent: Element) => {
    for (const child of elements(parent)) {
      if (child.name === 'p') {
        const style = valueOf(find(child, 'pPr', 'pStyle'));
        const name = inStyle(style, styleName) ?? '';
        const text = textOf(child, links);
        const heading = headingOf(child, style);
        const list = heading ? undefined : listItem(child, style);
        // The table of contents repeats the headings.
        if (!text.trim() || /^(toc|table of)/.test(name)) continue;
        if (name === 'title' && !title) title = text.replace(/\s+/g, ' ').trim();
        else if (heading) blocks.push({ heading, text });
        else if (list) blocks.push({ item: text, ...list });
        else blocks.push({ text });
      } else if (child.name === 'tbl') blocks.push({ rows: rowsOf(child, links) });
      else if (/^(sdt|sdtContent|ins|moveTo|customXml|smartTag|AlternateContent|Choice)$/.test(child.name))
        walk(child);
      if (child.name === 'p') for (const box of boxes(child)) walk(box);
    }
  };
  const document = parseXml(parts(main) ?? '');
  walk(find(document, 'document', 'body') ?? document);
  const comments = parts('word/comments.xml') ? ['os comentários'] : [];
  return { title, blocks, left: [...leftOut(pictures(document)), ...comments] };
}

/** Text boxes float over the page. The older copy that Word keeps of each one would repeat the text. */
const boxes = (parent: Element): Element[] =>
  elements(parent).flatMap((child) =>
    child.name === 'txbxContent' ? [child] : child.name === 'Fallback' ? [] : boxes(child),
  );

function rowsOf(table: Element, links?: ReturnType<typeof relations>): string[][] {
  const inside = (parent: Element, name: string): Element[] =>
    elements(parent).flatMap((child) =>
      child.name === name ? [child] : /^(sdt|sdtContent|ins)$/.test(child.name) ? inside(child, name) : [],
    );
  return inside(table, 'tr').map((row) =>
    inside(row, 'tc').flatMap((cell) => {
      const span = Number(valueOf(find(cell, 'tcPr', 'gridSpan')) ?? cell.attributes['gridSpan'] ?? 1);
      return [textOf(cell, links), ...Array.from({ length: Math.min(span, 100) - 1 }, () => '')];
    }),
  );
}

function readSlides(parts: Parts, main: string): Omit<Reading, 'date'> {
  const links = relations(parts, main);
  const blocks: Block[] = [];
  const left = { image: 0, chart: 0, slide: 0 };
  const presentation = find(parseXml(parts(main) ?? ''), 'presentation');
  for (const [i, { attributes }] of elements(find(presentation, 'sldIdLst'), 'sldId').entries()) {
    const file = links.get(attributes['r:id'] ?? '')?.target ?? '';
    const slide = find(parseXml(parts(file) ?? ''), 'sld');
    if (!slide) continue;
    if (isOff(slide.attributes['show'])) {
      left.slide++;
      continue;
    }
    const { image, chart } = pictures(slide);
    left.image += image;
    left.chart += chart;
    const shapes = shapesOf(slide);
    const title = shapes.find(({ role }) => /title/i.test(role));
    const name = title && textOf(title.shape).replace(/\s+/g, ' ').trim();
    blocks.push({ heading: 1, text: `Slide ${i + 1}${name ? `: ${name}` : ''}` });
    for (const { shape, role } of shapes) {
      if (shape.name === 'tbl') blocks.push({ rows: rowsOf(shape) });
      else if (shape !== title?.shape && !/^(sldNum|dt|ftr)$/.test(role))
        for (const paragraph of elements(find(shape, 'txBody'), 'p')) {
          const text = textOf(paragraph);
          // What fills the body of a slide is a list, even when no one marks it.
          if (/^(body|obj)$/.test(role))
            blocks.push({ item: text, level: Number(find(paragraph, 'pPr')?.attributes['lvl'] ?? 0) });
          else blocks.push({ text });
        }
    }
    const notes = [...relations(parts, file).values()].find(({ type }) => type === 'notesSlide');
    const written = shapesOf(parseXml(parts(notes?.target ?? '') ?? ''))
      .filter(({ role }) => role === 'body')
      .map(({ shape }) => textOf(shape).trim())
      .join('\n');
    if (written) blocks.push({ text: `Notas de quem apresenta: ${written}` });
  }
  return { blocks: blocks.filter((block) => !('item' in block) || block.item.trim()), left: leftOut(left) };
}

/** Shapes with text and tables, in the order of the slide. `role`: what the layout says the shape is for. */
function shapesOf(parent: Element): { shape: Element; role: string }[] {
  return elements(parent).flatMap((child) => {
    if (child.name === 'Fallback') return [];
    if (child.name === 'tbl') return [{ shape: child, role: '' }];
    if (child.name !== 'sp') return shapesOf(child);
    const place = find(child, 'nvSpPr', 'nvPr', 'ph');
    return [{ shape: child, role: place ? (place.attributes['type'] ?? 'obj') : '' }];
  });
}

const MAX_ROWS = 2_000;

function readSheets(parts: Parts, main: string): Omit<Reading, 'date'> {
  const links = relations(parts, main);
  const partOf = (type: string) =>
    parts([...links.values()].find((link) => link.type === type)?.target ?? '') ?? '';
  const workbook = find(parseXml(parts(main) ?? ''), 'workbook');
  const shared = elements(find(parseXml(partOf('sharedStrings')), 'sst'), 'si').map(cellText);
  const isDate = dateStyles(parseXml(partOf('styles')));
  // Days since the first one of the program. Files made on old Macs start in 1904.
  const first = Date.UTC(1899, 11, 30);
  const start = isOff(find(workbook, 'workbookPr')?.attributes['date1904'] ?? '0')
    ? first
    : Date.UTC(1904, 0, 1);
  const shown = (type: string, style: string, value: string) => {
    if (type === 's') return shared[Number(value)] ?? '';
    if (type === 'b') return value === '1' ? 'sim' : 'não';
    if (type || !value) return value;
    const number = Number(value);
    if (!isDate.has(style) || !(number >= 0 && number < 2_958_466)) return String(+number.toPrecision(12));
    const moment = new Date(start + Math.round(number * 86_400) * 1_000).toISOString();
    const [day, time] = [moment.slice(0, 10).split('-').reverse().join('/'), moment.slice(11, 16)];
    return number < 1 ? time : time === '00:00' ? day : `${day} ${time}`;
  };

  const blocks: Block[] = [];
  const left = { sheet: 0, row: 0 };
  for (const { attributes } of elements(find(workbook, 'sheets'), 'sheet')) {
    if (/hidden/i.test(attributes['state'] ?? '')) {
      left.sheet++;
      continue;
    }
    const { rows, more } = readCells(parts(links.get(attributes['r:id'] ?? '')?.target ?? '') ?? '', shown);
    left.row += more;
    if (rows.length) blocks.push({ heading: 1, text: `Aba ${attributes['name'] ?? ''}` }, { rows });
  }
  return { blocks, left: leftOut(left) };
}

/** Text of a cell. Reading aids for Japanese come beside it and are not part of it. */
const cellText = (cell: Element): string =>
  elements(cell)
    .map((child) => (child.name === 't' ? contentOf(child) : child.name === 'r' ? cellText(child) : ''))
    .join('');

/** Sheets can be long, so they are read cell by cell and not kept as a tree. */
function readCells(xml: string, shown: (type: string, style: string, value: string) => string) {
  const rows: string[][] = [];
  let more = 0;
  let row: string[] = [];
  let cell: { column: number; type: string; style: string; value: string } | undefined;
  let inside = '';
  for (const token of tags(xml)) {
    if (typeof token === 'string') {
      if (cell && (inside === 'v' || inside === 't')) cell.value += token;
      continue;
    }
    const name = token.name.slice(token.name.indexOf(':') + 1);
    if (name === 'row' && !token.closes) row = [];
    else if (name === 'c' && !token.closes && !token.empty) {
      const { r = '', t = '', s = '0' } = token.attributes;
      cell = { column: columnOf(r) ?? row.length, type: t === 'inlineStr' ? 'str' : t, style: s, value: '' };
    } else if (name === 'c' && cell) {
      if (cell.column < 200) row[cell.column] = shown(cell.type, cell.style, cell.value).trim();
      cell = undefined;
    }
    if (name === 'row' && (token.closes || token.empty) && row.some(Boolean)) {
      if (rows.length < MAX_ROWS) rows.push(Array.from(row, (text) => text ?? ''));
      else more++;
    }
    inside = token.closes || token.empty ? '' : name;
  }
  return { rows, more };
}

/** `AB12` is column 27, counting from zero. */
function columnOf(reference: string): number | undefined {
  const letters = /^[A-Z]{1,3}/.exec(reference)?.[0];
  return letters ? [...letters].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1 : undefined;
}

/** Numbers of the cell styles that show a date: a date is kept as a number, and only the style tells. */
function dateStyles(styles: Element): Set<string> {
  const sheet = find(styles, 'styleSheet');
  const custom = new Map(
    elements(find(sheet, 'numFmts'), 'numFmt').map(({ attributes }) => [
      attributes['numFmtId'],
      // Without what is in quotes, in brackets or escaped, only a date has these letters.
      /[dmyh]/i.test((attributes['formatCode'] ?? '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')),
    ]),
  );
  return new Set(
    elements(find(sheet, 'cellXfs'), 'xf').flatMap(({ attributes: { numFmtId = '0' } }, i) => {
      const id = Number(numFmtId);
      return (custom.get(numFmtId) ?? ((id >= 14 && id <= 22) || (id >= 45 && id <= 47))) ? [String(i)] : [];
    }),
  );
}
