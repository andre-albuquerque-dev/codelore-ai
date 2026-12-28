import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convert } from '../src/intake/convert.ts';
import { dateIn, titleFrom } from '../src/intake/meeting.ts';
import { withoutContacts } from '../src/intake/people.ts';
import { p, sheets, slides, speech, word, zip } from './fixtures/office.ts';

const read = (name: string, content: string | Buffer) => convert(name, Buffer.from(content as string));

const TEAMS = `WEBVTT

3f1c-0/12-0
00:00:02.120 --> 00:00:05.480
<v Souza, Marina (Vendor)>Good morning. Today we close the expired coupon.</v>

3f1c-0/12-1
00:00:05.480 --> 00:00:09.000
<v Souza, Marina (Vendor)>André, what happens in the
cart?</v>

00:00:52.000 --> 00:00:58.250
<v André Price>The coupon disappears &amp; nobody warns you, Marina. Price rules can wait.</v>

01:02:03.000 --> 01:02:08.000
<v Conference Room 3>Email me at andre@store.example, or call (555) 867-5309 or 555-867-5309.</v>
`;

test('a Teams transcript becomes text with the minute and without the names of who speaks', async () => {
  const meeting = await read('Sprint 12 planning-20261212_140312-Meeting Recording (1).vtt', TEAMS);
  assert.deepEqual(
    [meeting.kind, meeting.title, meeting.date, meeting.length],
    ['meeting', 'Sprint 12 planning', '2026-12-12', '1:02:03'],
  );
  assert.equal(
    meeting.text,
    [
      '0:02 Person 1: Good morning. Today we close the expired coupon. Person 2, what happens in the cart?',
      '0:52 Person 2: The coupon disappears & nobody warns you, Person 1. Price rules can wait.',
      '1:02:03 Person 3: Email me at ***@store.example, or call *** or ***.',
    ].join('\n\n'),
  );
  assert.deepEqual(meeting.people, [
    'Person 1 = Souza, Marina (Vendor)',
    'Person 2 = André Price',
    'Person 3 = Conference Room 3',
  ]);
});

test('a Portuguese meeting downloaded as Word gives the same kind of result', async () => {
  const meeting = await read(
    'reunião.docx',
    word(
      p('Refinamento do checkout') +
        p('12 de dezembro de 2026, 11:05') +
        p('1h 2m 8s') +
        p('Marina Souza iniciou a transcrição') +
        speech('Marina Souza', '0:03', 'O pagamento cai e a tela fica em branco.') +
        speech('André Campos', '0:15', 'Vamos mostrar um aviso, combinado?') +
        speech('Marina Souza', '1:02:01', 'Combinado, André.') +
        p('Marina Souza interrompeu a transcrição'),
    ),
  );
  assert.deepEqual(
    [meeting.kind, meeting.date, meeting.length, meeting.left],
    ['meeting', '2026-12-12', '1:02:01', []],
  );
  assert.equal(
    meeting.text,
    '0:03 Person 1: O pagamento cai e a tela fica em branco.\n\n0:15 Person 2: Vamos mostrar um aviso, combinado?\n\n1:02:01 Person 1: Combinado, Person 2.',
  );
});

test('recognizes the other ways of writing a transcript', async () => {
  const said = [
    [
      '0:0:0.0 --> 0:0:1.250\nMarina Souza\nGood morning',
      '0:0:2.0 --> 0:0:3.0\nAndré Campos\nHi',
      '0:0:4.0 --> 0:0:5.0\nMarina Souza\nStart',
    ],
    [
      '1\n00:00:00,500 --> 00:00:01,250\nMarina Souza: Good morning\n',
      '2\n00:00:02,000 --> 00:00:03,000\nAndré Campos: Hi\n',
      '3\n00:00:04,000 --> 00:00:05,000\nMarina Souza: Start\n',
    ],
    [
      '[00:00:00] Marina Souza: Good morning',
      '[00:00:02] André Campos: Hi',
      '[00:00:04] Marina Souza: Start',
    ],
    ['Marina Souza (00:00): Good morning', 'André Campos (00:02): Hi', 'Marina Souza (00:04): Start'],
    ['00:00:00 Marina Souza\nGood morning', '00:00:02 André Campos\nHi', '00:00:04 Marina Souza\nStart'],
    ['Marina Souza  0:00\nGood morning', 'André Campos  0:02\nHi', 'Marina Souza  0:04\nStart'],
  ];
  for (const turns of said)
    assert.equal(
      (await read('chat.txt', turns.join('\n'))).text,
      '0:00 Person 1: Good morning\n\n0:02 Person 2: Hi\n\n0:04 Person 1: Start',
      turns[0],
    );
  const untimed = 'Marina: Good morning\nAndré: Hi\nMarina: Start';
  assert.equal(
    (await read('daily.txt', untimed)).text,
    'Person 1: Good morning\n\nPerson 2: Hi\n\nPerson 1: Start',
  );
  assert.equal(
    (await read('notes.txt', untimed)).kind,
    'document',
    'without times, only the file name says it is a meeting',
  );
});

test('an agenda, a test script or a list of errors is not a transcript', async () => {
  for (const text of [
    'Opening 09:00\nCoffee 10:30\nClosing 12:00',
    'Problem: blank screen\nCause: module is down\nFix: restart\nProblem: slowness\nCause: network\nFix: wait',
    'Start the environment\n10:30 is when the deploy runs\nDone',
  ]) {
    const { kind, text: kept } = await read('guide.txt', text);
    assert.deepEqual([kind, kept], ['document', text]);
  }
});

test('a Word document keeps headings, lists, tables and links', async () => {
  const document = await read(
    'Guide (2).docx',
    word(
      p('Staging guide', 'Ttulo') +
        p('How to sign in	3', 'Sumrio1') +
        p('How to sign in', 'Ttulo1') +
        p('Open the environment', '', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>') +
        p('Ask the team for access', '', '<w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr>') +
        p('Sign in', '', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>') +
        p('Details', 'Ttulo2') +
        p('Bulleted item', 'Marcador') +
        p(
          '<w:hyperlink r:id="rId3"><w:r><w:t>New guide</w:t></w:r></w:hyperlink><w:del><w:r><w:delText>old</w:delText></w:r></w:del><w:r><w:instrText>PAGEREF</w:instrText></w:r><mc:AlternateContent><mc:Choice><w:drawing><a:blip/><w:txbxContent><w:p><w:r><w:t>Text box</w:t></w:r></w:p></w:txbxContent></w:drawing></mc:Choice><mc:Fallback><w:pict><v:imagedata/><w:txbxContent><w:p><w:r><w:t>Text box</w:t></w:r></w:p></w:txbxContent></w:pict></mc:Fallback></mc:AlternateContent>',
        ) +
        p('# not a title') +
        '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Screen</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Steps</w:t></w:r></w:p></w:tc></w:tr><w:tr><w:tc><w:p><w:r><w:t>Cart</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Open</w:t></w:r></w:p><w:p><w:r><w:t>Apply A|B</w:t></w:r></w:p></w:tc></w:tr></w:tbl>' +
        p('Risks', 'Capitulo'),
    ),
  );
  assert.deepEqual(
    [document.kind, document.title, document.date, document.left],
    ['document', 'Staging guide', '2026-03-01', ['1 image']],
  );
  assert.equal(
    document.text,
    `## How to sign in

1. Open the environment
    - Ask the team for access
2. Sign in

### Details

- Bulleted item

[New guide](https://store.example/guide%20%28new%29)

Text box

\\# not a title

| Screen | Steps |
| --- | --- |
| Cart | Open; Apply A\\|B |

## Risks`,
  );
});

test('a presentation follows the order of the slides, with the speaker notes', async () => {
  const { text, left, date } = await read('vision.pptx', slides());
  assert.deepEqual([date, left], ['2026-04-02', ['1 hidden slide']]);
  assert.equal(
    text,
    `## Slide 1: Store vision

Proposal for the team

## Slide 2: Risks

- Payment
    - No outage test

Speaker notes: Align with the Orders team.`,
  );
});

test('a spreadsheet becomes a table, with real dates and without the hidden sheets', async () => {
  const { text, left } = await read('cases.xlsx', sheets());
  assert.deepEqual(left, ['1 hidden sheet']);
  assert.equal(
    text,
    `## Sheet Cases

| Case | When |  | Amount \\| $ |
| --- | --- | --- | --- |
| Expired coupon | Dec 12, 2026 |  | 0.3 |`,
  );
  const csv = await read(
    'cases.csv',
    Buffer.from('Case;Note\r\n"Coupon; expired";"André: ""no warning"""\r\n', 'latin1'),
  );
  assert.equal(csv.text, '| Case | Note |\n| --- | --- |\n| Coupon; expired | André: "no warning" |');
});

test('a Confluence page loses the menu and keeps the text', async () => {
  const page = `<html><head><title>Environments</title><style>p{}</style></head><body><nav>Menu</nav><h1>Environments</h1>
    <p>Use the <b>fa&ccedil;ade in S&atilde;o Paulo</b>,<br>never the one in Fran&#231;a. <a title="Menu > Config" href="https://store.example">Open</a></p>
    <ol><li><p>Start the API</p><ul><li>Port 3003</li></ul></li><li>Start the store</li></ol>
    <pre>npm start
  --port 3000</pre><script>if (a < b) alert("x")</script>
    <table><tr><th>Name<th>Port</tr><tr><td>Store</td><td><p>3000</p></td></tr></table></body></html>`;
  const expected = `Use the façade in São Paulo,

never the one in França. [Open](https://store.example)

1. Start the API
    - Port 3003
2. Start the store

\`\`\`
npm start
  --port 3000
\`\`\``;
  const html = await read('Environments.html', page);
  assert.equal(html.title, 'Environments');
  assert.ok(html.text.startsWith(expected), html.text);

  const quoted = Buffer.from(page.replaceAll('&ccedil;', 'ç').replaceAll('&atilde;', 'ã'))
    .toString('latin1')
    .replace(/[=\x80-\xff]/g, (c) => `=${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)
    .replace(/(.{70})/g, '$1=\r\n');
  const mail = `Date: x\r\nMIME-Version: 1.0\r\nContent-Type: multipart/related;\r\n\tboundary="--=_a"\r\n\r\n----=_a\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n${quoted}\r\n----=_a--`;
  assert.ok((await read('Environments.doc', mail)).text.startsWith(expected));
});

test('credentials, e-mails, phones, Social Security and CPF numbers stay in the source file', async () => {
  const { text, secrets } = await read(
    'acesso.txt',
    'Usuário: qa\nSenha: Abacaxi#2026\nDúvidas: ana.lima+qa@loja.example, 11 98765-4321, +55 11 91234-5678, CPF 529.982.247-25 ou 52998224725',
  );
  assert.equal(secrets, 1);
  assert.equal(
    text,
    'Usuário: qa\nSenha: REMOVED_SECRET\nDúvidas: ***@loja.example, ***, ***, CPF *** ou ***',
  );
  const english = await read(
    'access.txt',
    'User: qa\nPassword: Pineapple#2026\nQuestions: ana.lima+qa@store.example, 555-867-5309, (555) 867-5309, 1-555-867-5309, 555.867.5309, SSN 123-45-6789',
  );
  assert.equal(english.secrets, 1);
  assert.equal(
    english.text,
    'User: qa\nPassword: REMOVED_SECRET\nQuestions: ***@store.example, ***, ***, ***, ***, SSN ***',
  );
  const kept =
    'git@github.com:store/store.git react@18.2.0 @store/ui years 2019-2020 version 1.2.3 order 12345678901 port 3000-3003 on 2026-12-12';
  assert.equal(withoutContacts(kept), kept);
});

test('a US number with +1 is removed whole', () => {
  assert.equal(withoutContacts('Call +1 555 867 5309 today'), 'Call *** today');
  assert.equal(withoutContacts('Call +1 (555) 867-5309 today'), 'Call *** today');
});

test('a file that cannot be read says what to do', async () => {
  const rejects = (name: string, content: string | Buffer, why: RegExp) =>
    assert.rejects(read(name, content), why);
  await rejects('meeting.mp4', 'x', /download the \.vtt or \.docx file/);
  await rejects('old.doc', Buffer.from('d0cf11e0a1b11ae1', 'hex'), /old Office format/);
  await rejects('new.docx', Buffer.from('d0cf11e0a1b11ae1', 'hex'), /protected/);
  await rejects('cut.docx', word(p('text')).subarray(0, 300), /damaged/);
  await rejects('other.zip', zip({ 'a.txt': 'x' }), /not a Word, PowerPoint or Excel file/);
  await rejects('empty.txt', ' \n', /found no text/);
  await rejects('big.txt', 'wording '.repeat(140_000), /1\.1 MB of text, and the limit is 1 MB/);
  await rejects('bomb.docx', word(p('a'.repeat(41_000_000))), /too large once unpacked/);
  await rejects('deep.docx', word('<w:sdt>'.repeat(2_000)), /structure that no document has/);
  await rejects('photo.png', 'x', /this is an image/);
});

test('text built to hang the reader does not hang it', async () => {
  const start = performance.now();
  for (const text of [
    '<a "'.repeat(200_000),
    '<a href="'.repeat(100_000),
    `<p ${'a'.repeat(900_000)}`,
    '- '.repeat(400_000),
  ])
    await read('x.html', text).catch(() => undefined);
  await read('x.txt', `${'Ana '.repeat(100_000)}\n${'0:01 '.repeat(100_000)}`).catch(() => undefined);
  await read('x.vtt', `WEBVTT\n\n${'00:01.000 --> 00:02.000\n<v A\n\n'.repeat(30_000)}`).catch(
    () => undefined,
  );
  assert.ok(performance.now() - start < 8_000, `${performance.now() - start} ms`);
});

test('dates and titles come from the file name and the header', () => {
  const dates = {
    'Planning-20261212_140312UTC-Meeting Recording': '2026-12-12',
    'ata 12.12.2026': '2026-12-12',
    '12 de dezembro de 2026': '2026-12-12',
    '12/14/2026': '2026-12-14',
    '03/04/2026': '2026-03-04',
    'December 14, 2026': '2026-12-14',
    '14 Dec 2026': '2026-12-14',
    'May 27, 2026, 11:05AM': '2026-05-27',
    '3 de março de 2026 11:05': '2026-03-03',
    '12/31/2026': '2026-12-31',
    'version 2026.13.45': undefined,
    'cases 31.02.2026': undefined,
  };
  for (const [text, date] of Object.entries(dates)) assert.equal(dateIn(text), date, text);
  assert.equal(titleFrom('Planning-20261212_140312UTC-Meeting Recording.vtt'), 'Planning');
  assert.equal(titleFrom('Gravação de Reunião - Retro_do_time (3).docx'), 'Retro do time');
  assert.equal(titleFrom('2026-12-12 Transcrição.vtt'), '');
  assert.equal(titleFrom('Meeting Transcript - Team_retro (3).docx'), 'Team retro');
  assert.equal(titleFrom('2026-12-12 Transcript.vtt'), '');
});
