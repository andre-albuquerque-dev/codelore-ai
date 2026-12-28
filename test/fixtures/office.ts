/** Office files made by hand, with what the real programs write and nothing else. */
import { crc32, deflateRawSync } from 'node:zlib';

/** A ZIP with these parts. */
export function zip(parts: Record<string, string>): Buffer {
  const files: Buffer[] = [];
  const index: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(parts)) {
    const content = Buffer.from(text);
    const packed = deflateRawSync(content);
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(20, 0);
    shared.writeUInt16LE(8, 4);
    shared.writeUInt32LE(crc32(content), 10);
    shared.writeUInt32LE(packed.length, 14);
    shared.writeUInt32LE(content.length, 18);
    shared.writeUInt16LE(Buffer.byteLength(name), 22);
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE(at, 10);
    const file = Buffer.concat([Buffer.from('PK\x03\x04'), shared, Buffer.from(name), packed]);
    index.push(Buffer.from('PK\x01\x02\x14\x00'), shared, rest, Buffer.from(name));
    files.push(file);
    at += file.length;
  }
  const directory = Buffer.concat(index);
  const end = Buffer.alloc(18);
  end.writeUInt16LE(files.length, 4);
  end.writeUInt16LE(files.length, 6);
  end.writeUInt32LE(directory.length, 8);
  end.writeUInt32LE(at, 12);
  return Buffer.concat([...files, directory, Buffer.from('PK\x05\x06'), end]);
}

const relations = (list: [id: string, type: string, target: string][]) =>
  `<Relationships>${list
    .map(
      ([id, type, target]) =>
        `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"${/^https?:/.test(target) ? ' TargetMode="External"' : ''}/>`,
    )
    .join('')}</Relationships>`;

const core = (date: string) =>
  `<?xml version="1.0"?><cp:coreProperties><dc:creator>Marina Souza</dc:creator><dcterms:modified xsi:type="dcterms:W3CDTF">${date}T10:00:00Z</dcterms:modified></cp:coreProperties>`;

/** A paragraph of Word, with an optional style and properties. */
export const p = (text: string, style = '', properties = '') =>
  `<w:p><w:pPr>${style && `<w:pStyle w:val="${style}"/>`}${properties}</w:pPr>${text.startsWith('<') ? text : `<w:r><w:t xml:space="preserve">${text}</w:t></w:r>`}</w:p>`;

export const word = (body: string, date = '2026-03-01') =>
  zip({
    '_rels/.rels': relations([['rId1', 'officeDocument', 'word/document.xml']]),
    'docProps/core.xml': core(date),
    'word/document.xml': `<?xml version="1.0"?><w:document><w:body>${body}<w:sectPr/></w:body></w:document>`,
    'word/_rels/document.xml.rels': relations([
      ['rId1', 'styles', 'styles.xml'],
      ['rId2', 'numbering', 'numbering.xml'],
      ['rId3', 'hyperlink', 'https://store.example/guide (new)'],
    ]),
    // The ids are in Portuguese, as in a Brazilian Word: what counts is the name of the style, not its id.
    'word/styles.xml': `<w:styles>
      <w:style w:styleId="Ttulo"><w:name w:val="Title"/></w:style>
      <w:style w:styleId="Ttulo1"><w:name w:val="heading 1"/></w:style>
      <w:style w:styleId="Ttulo2"><w:name w:val="heading 2"/></w:style>
      <w:style w:styleId="Capitulo"><w:name w:val="Capítulo"/><w:basedOn w:val="Ttulo1"/></w:style>
      <w:style w:styleId="Sumrio1"><w:name w:val="toc 1"/></w:style>
      <w:style w:styleId="Marcador"><w:name w:val="List Bullet"/><w:pPr><w:numPr><w:numId w:val="2"/></w:numPr></w:pPr></w:style>
    </w:styles>`,
    'word/numbering.xml': `<w:numbering>
      <w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl><w:lvl w:ilvl="1"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum>
      <w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum>
      <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
      <w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
    </w:numbering>`,
  });

/** What Teams writes for each speech: picture, name in bold, time and text. */
export const speech = (name: string, time: string, text: string) =>
  `<w:p><w:r><w:drawing><pic:pic><a:blip r:embed="rId9"/></pic:pic></w:drawing></w:r><w:r><w:rPr><w:b/></w:rPr><w:br/><w:t xml:space="preserve">${name}   </w:t></w:r><w:r><w:t>${time}</w:t></w:r><w:r><w:br/><w:t>${text}</w:t></w:r></w:p>`;

const shape = (role: string, paragraphs: string) =>
  `<p:sp><p:nvSpPr><p:nvPr>${role && `<p:ph type="${role}"/>`}</p:nvPr></p:nvSpPr><p:txBody>${paragraphs}</p:txBody></p:sp>`;
const line = (text: string, level = 0) => `<a:p><a:pPr lvl="${level}"/><a:r><a:t>${text}</a:t></a:r></a:p>`;

export const slides = () =>
  zip({
    '_rels/.rels': relations([['rId1', 'officeDocument', 'ppt/presentation.xml']]),
    'docProps/core.xml': core('2026-04-02'),
    // The second file comes first in the presentation.
    'ppt/presentation.xml':
      '<p:presentation><p:sldIdLst><p:sldId id="257" r:id="rId3"/><p:sldId id="256" r:id="rId2"/><p:sldId id="258" r:id="rId4"/></p:sldIdLst></p:presentation>',
    'ppt/_rels/presentation.xml.rels': relations([
      ['rId2', 'slide', 'slides/slide1.xml'],
      ['rId3', 'slide', 'slides/slide2.xml'],
      ['rId4', 'slide', 'slides/slide3.xml'],
    ]),
    'ppt/slides/slide1.xml': `<p:sld><p:cSld><p:spTree>${shape('title', line('Risks'))}${shape('body', line('Payment') + line('No outage test', 1))}${shape('sldNum', line('2'))}</p:spTree></p:cSld></p:sld>`,
    'ppt/slides/slide2.xml': `<p:sld><p:cSld><p:spTree>${shape('ctrTitle', line('Store vision'))}${shape('', line('Proposal for the team'))}</p:spTree></p:cSld></p:sld>`,
    'ppt/slides/slide3.xml': `<p:sld show="0"><p:cSld><p:spTree>${shape('title', line('Old draft'))}</p:spTree></p:cSld></p:sld>`,
    'ppt/slides/_rels/slide1.xml.rels': relations([['rId1', 'notesSlide', '../notesSlides/notesSlide1.xml']]),
    'ppt/notesSlides/notesSlide1.xml': `<p:notes><p:cSld><p:spTree>${shape('body', line('Align with the Orders team.'))}</p:spTree></p:cSld></p:notes>`,
  });

export const sheets = () =>
  zip({
    '_rels/.rels': relations([['rId1', 'officeDocument', '/xl/workbook.xml']]),
    'docProps/core.xml': core('2026-05-03'),
    'xl/workbook.xml':
      '<workbook><sheets><sheet name="Cases" sheetId="1" r:id="rId1"/><sheet name="Passwords" sheetId="2" state="hidden" r:id="rId2"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': relations([
      ['rId1', 'worksheet', 'worksheets/sheet1.xml'],
      ['rId2', 'worksheet', 'worksheets/sheet2.xml'],
      ['rId3', 'sharedStrings', 'sharedStrings.xml'],
      ['rId4', 'styles', 'styles.xml'],
    ]),
    'xl/sharedStrings.xml':
      '<sst><si><t>Case</t></si><si><t>When</t></si><si><r><t>Expired </t></r><r><t>coupon</t></r><rPh><t>x</t></rPh></si></sst>',
    'xl/styles.xml':
      '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="&quot;day&quot; mm/dd"/><numFmt numFmtId="165" formatCode="[Red]0.00"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="165"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml':
      '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>Amount | $</t></is></c></row><row r="2"/><row r="3"><c r="A3" t="s"><v>2</v></c><c r="B3" s="1"><v>46368</v></c><c r="D3" s="3"><v>0.30000000000000004</v></c></row></sheetData></worksheet>',
    'xl/worksheets/sheet2.xml':
      '<worksheet><sheetData><row><c t="str"><v>secret</v></c></row></sheetData></worksheet>',
  });
