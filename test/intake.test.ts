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
<v Souza, Marina (Fornecedor)>Bom dia. Hoje vamos fechar o cupom vencido.</v>

3f1c-0/12-1
00:00:05.480 --> 00:00:09.000
<v Souza, Marina (Fornecedor)>André, o que acontece no
carrinho?</v>

00:00:52.000 --> 00:00:58.250
<v André Campos>O cupom some &amp; ninguém avisa, Marina. Campos obrigatórios ficam para depois.</v>

01:02:03.000 --> 01:02:08.000
<v Sala de Reunião 3>Me escreve em andre@loja.example ou no (11) 98765-4321.</v>
`;

test('uma transcrição do Teams vira um texto com o minuto e sem os nomes de quem fala', async () => {
  const meeting = await read('Planning da sprint 12-20261212_140312-Meeting Recording (1).vtt', TEAMS);
  assert.deepEqual(
    [meeting.kind, meeting.title, meeting.date, meeting.length],
    ['meeting', 'Planning da sprint 12', '2026-12-12', '1:02:03'],
  );
  assert.equal(
    meeting.text,
    [
      '0:02 Pessoa 1: Bom dia. Hoje vamos fechar o cupom vencido. Pessoa 2, o que acontece no carrinho?',
      '0:52 Pessoa 2: O cupom some & ninguém avisa, Pessoa 1. Campos obrigatórios ficam para depois.',
      '1:02:03 Pessoa 3: Me escreve em ***@loja.example ou no ***.',
    ].join('\n\n'),
  );
  assert.deepEqual(meeting.people, [
    'Pessoa 1 = Souza, Marina (Fornecedor)',
    'Pessoa 2 = André Campos',
    'Pessoa 3 = Sala de Reunião 3',
  ]);
});

test('a mesma reunião baixada em Word dá o mesmo resultado', async () => {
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
    '0:03 Pessoa 1: O pagamento cai e a tela fica em branco.\n\n0:15 Pessoa 2: Vamos mostrar um aviso, combinado?\n\n1:02:01 Pessoa 1: Combinado, Pessoa 2.',
  );
});

test('reconhece os outros jeitos de escrever uma transcrição', async () => {
  const said = [
    [
      '0:0:0.0 --> 0:0:1.250\nMarina Souza\nBom dia',
      '0:0:2.0 --> 0:0:3.0\nAndré Campos\nOi',
      '0:0:4.0 --> 0:0:5.0\nMarina Souza\nVamos',
    ],
    [
      '1\n00:00:00,500 --> 00:00:01,250\nMarina Souza: Bom dia\n',
      '2\n00:00:02,000 --> 00:00:03,000\nAndré Campos: Oi\n',
      '3\n00:00:04,000 --> 00:00:05,000\nMarina Souza: Vamos\n',
    ],
    ['[00:00:00] Marina Souza: Bom dia', '[00:00:02] André Campos: Oi', '[00:00:04] Marina Souza: Vamos'],
    ['Marina Souza (00:00): Bom dia', 'André Campos (00:02): Oi', 'Marina Souza (00:04): Vamos'],
    ['00:00:00 Marina Souza\nBom dia', '00:00:02 André Campos\nOi', '00:00:04 Marina Souza\nVamos'],
    ['Marina Souza  0:00\nBom dia', 'André Campos  0:02\nOi', 'Marina Souza  0:04\nVamos'],
  ];
  for (const turns of said)
    assert.equal(
      (await read('conversa.txt', turns.join('\n'))).text,
      '0:00 Pessoa 1: Bom dia\n\n0:02 Pessoa 2: Oi\n\n0:04 Pessoa 1: Vamos',
      turns[0],
    );
  const untimed = 'Marina: Bom dia\nAndré: Oi\nMarina: Vamos';
  assert.equal(
    (await read('daily.txt', untimed)).text,
    'Pessoa 1: Bom dia\n\nPessoa 2: Oi\n\nPessoa 1: Vamos',
  );
  assert.equal(
    (await read('notas.txt', untimed)).kind,
    'document',
    'sem hora, só o nome do arquivo diz que é reunião',
  );
});

test('uma agenda, um roteiro de testes ou uma lista de erros não são transcrição', async () => {
  for (const text of [
    'Abertura 09:00\nCafé 10:30\nEncerramento 12:00',
    'Problema: tela branca\nCausa: módulo fora do ar\nSolução: reiniciar\nProblema: lentidão\nCausa: rede\nSolução: esperar',
    'Subir o ambiente\n10:30 é o horário do deploy\nFim',
  ]) {
    const { kind, text: kept } = await read('guia.txt', text);
    assert.deepEqual([kind, kept], ['document', text]);
  }
});

test('um documento do Word mantém títulos, listas, tabelas e links', async () => {
  const document = await read(
    'Guia (2).docx',
    word(
      p('Guia de homologação', 'Ttulo') +
        p('Como entrar	3', 'Sumrio1') +
        p('Como entrar', 'Ttulo1') +
        p('Abra o ambiente', '', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>') +
        p('Peça acesso ao time', '', '<w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr>') +
        p('Entre', '', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>') +
        p('Detalhes', 'Ttulo2') +
        p('Item com marcador', 'Marcador') +
        p(
          '<w:hyperlink r:id="rId3"><w:r><w:t>Guia novo</w:t></w:r></w:hyperlink><w:del><w:r><w:delText>velho</w:delText></w:r></w:del><w:r><w:instrText>PAGEREF</w:instrText></w:r><mc:AlternateContent><mc:Choice><w:drawing><a:blip/><w:txbxContent><w:p><w:r><w:t>Caixa de texto</w:t></w:r></w:p></w:txbxContent></w:drawing></mc:Choice><mc:Fallback><w:pict><v:imagedata/><w:txbxContent><w:p><w:r><w:t>Caixa de texto</w:t></w:r></w:p></w:txbxContent></w:pict></mc:Fallback></mc:AlternateContent>',
        ) +
        p('# não é título') +
        '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Tela</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Passos</w:t></w:r></w:p></w:tc></w:tr><w:tr><w:tc><w:p><w:r><w:t>Carrinho</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Abrir</w:t></w:r></w:p><w:p><w:r><w:t>Aplicar A|B</w:t></w:r></w:p></w:tc></w:tr></w:tbl>' +
        p('Riscos', 'Capitulo'),
    ),
  );
  assert.deepEqual(
    [document.kind, document.title, document.date, document.left],
    ['document', 'Guia de homologação', '2026-03-01', ['1 imagem']],
  );
  assert.equal(
    document.text,
    `## Como entrar

1. Abra o ambiente
    - Peça acesso ao time
2. Entre

### Detalhes

- Item com marcador

[Guia novo](https://loja.example/guia%20%28novo%29)

Caixa de texto

\\# não é título

| Tela | Passos |
| --- | --- |
| Carrinho | Abrir; Aplicar A\\|B |

## Riscos`,
  );
});

test('uma apresentação segue a ordem dos slides, com as notas de quem apresenta', async () => {
  const { text, left, date } = await read('visão.pptx', slides());
  assert.deepEqual([date, left], ['2026-04-02', ['1 slide oculto']]);
  assert.equal(
    text,
    `## Slide 1: Visão da Loja

Proposta para o time

## Slide 2: Riscos

- Pagamento
    - Sem teste de queda

Notas de quem apresenta: Combinar com o time de Pedidos.`,
  );
});

test('uma planilha vira tabela, com datas de verdade e sem as abas ocultas', async () => {
  const { text, left } = await read('casos.xlsx', sheets());
  assert.deepEqual(left, ['1 aba oculta']);
  assert.equal(
    text,
    `## Aba Casos

| Caso | Quando |  | Valor \\| R$ |
| --- | --- | --- | --- |
| Cupom vencido | 12/12/2026 |  | 0.3 |`,
  );
  const csv = await read(
    'casos.csv',
    Buffer.from('Caso;Situação\r\n"Cupom; vencido";"não ""avisa"""\r\n', 'latin1'),
  );
  assert.equal(csv.text, '| Caso | Situação |\n| --- | --- |\n| Cupom; vencido | não "avisa" |');
});

test('uma página do Confluence perde o menu e fica com o texto', async () => {
  const page = `<html><head><title>Ambientes</title><style>p{}</style></head><body><nav>Menu</nav><h1>Ambientes</h1>
    <p>Use a <b>homologa&ccedil;&atilde;o</b>,<br>nunca a produ&#231;&#227;o. <a title="Menu > Config" href="https://loja.example">Abrir</a></p>
    <ol><li><p>Suba a API</p><ul><li>Porta 3003</li></ul></li><li>Suba a loja</li></ol>
    <pre>npm start
  --porta 3000</pre><script>if (a < b) alert("x")</script>
    <table><tr><th>Nome<th>Porta</tr><tr><td>Loja</td><td><p>3000</p></td></tr></table></body></html>`;
  const expected = `Use a homologação,

nunca a produção. [Abrir](https://loja.example)

1. Suba a API
    - Porta 3003
2. Suba a loja

\`\`\`
npm start
  --porta 3000
\`\`\``;
  const html = await read('Ambientes.html', page);
  assert.equal(html.title, 'Ambientes');
  assert.ok(html.text.startsWith(expected), html.text);

  const quoted = Buffer.from(page.replaceAll('&ccedil;&atilde;', 'çã'))
    .toString('latin1')
    .replace(/[=\x80-\xff]/g, (c) => `=${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)
    .replace(/(.{70})/g, '$1=\r\n');
  const mail = `Date: x\r\nMIME-Version: 1.0\r\nContent-Type: multipart/related;\r\n\tboundary="--=_a"\r\n\r\n----=_a\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n${quoted}\r\n----=_a--`;
  assert.ok((await read('Ambientes.doc', mail)).text.startsWith(expected));
});

test('credenciais, e-mails, telefones e CPF ficam no arquivo de origem', async () => {
  const { text, secrets } = await read(
    'acesso.txt',
    'Usuário: qa\nSenha: Abacaxi#2026\nDúvidas: ana.lima+qa@loja.example, 11 98765-4321, +55 11 91234-5678, CPF 529.982.247-25 ou 52998224725',
  );
  assert.equal(secrets, 1);
  assert.equal(
    text,
    'Usuário: qa\nSenha: SEGREDO_REMOVIDO\nDúvidas: ***@loja.example, ***, ***, CPF *** ou ***',
  );
  const kept =
    'git@github.com:loja/loja.git react@18.2.0 @loja/ui anos 2019-2020 versão 1.2.3 pedido 12345678901 porta 3000-3003 em 2026-12-12';
  assert.equal(withoutContacts(kept), kept);
});

test('um arquivo que não dá para ler diz o que fazer', async () => {
  const rejects = (name: string, content: string | Buffer, why: RegExp) =>
    assert.rejects(read(name, content), why);
  await rejects('reuniao.mp4', 'x', /baixe o arquivo \.vtt ou \.docx/);
  await rejects('antigo.doc', Buffer.from('d0cf11e0a1b11ae1', 'hex'), /formato antigo do Office/);
  await rejects('novo.docx', Buffer.from('d0cf11e0a1b11ae1', 'hex'), /protegido/);
  await rejects('cortado.docx', word(p('texto')).subarray(0, 300), /danificado/);
  await rejects('outro.zip', zip({ 'a.txt': 'x' }), /não é um arquivo do Word/);
  await rejects('vazio.txt', ' \n', /não encontrei texto/);
  await rejects('grande.txt', 'palavra '.repeat(140_000), /1,1 MB de texto, e o limite é 1 MB/);
  await rejects('bomba.docx', word(p('a'.repeat(41_000_000))), /grande demais depois de aberto/);
  await rejects('fundo.docx', word('<w:sdt>'.repeat(2_000)), /estrutura que não é de documento/);
  await rejects('foto.png', 'x', /é uma imagem/);
});

test('um texto feito para travar a leitura não trava', async () => {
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

test('datas e títulos saem do nome do arquivo e do cabeçalho', () => {
  const dates = {
    'Planning-20261212_140312UTC-Meeting Recording': '2026-12-12',
    'ata 12.12.2026': '2026-12-12',
    'May 27, 2026, 11:05AM': '2026-05-27',
    '3 de março de 2026 11:05': '2026-03-03',
    '12/31/2026': '2026-12-31',
    'versão 2026.13.45': undefined,
    'casos 31.02.2026': undefined,
  };
  for (const [text, date] of Object.entries(dates)) assert.equal(dateIn(text), date, text);
  assert.equal(titleFrom('Planning-20261212_140312UTC-Meeting Recording.vtt'), 'Planning');
  assert.equal(titleFrom('Gravação de Reunião - Retro_do_time (3).docx'), 'Retro do time');
  assert.equal(titleFrom('2026-12-12 Transcrição.vtt'), '');
});
