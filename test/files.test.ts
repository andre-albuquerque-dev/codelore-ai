import assert from 'node:assert/strict';
import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { listFiles, readText, redact } from '../src/files.ts';
import { folder } from './fixtures/repo.ts';

test('readText refuses anything outside the root, secret files and ignored folders', () => {
  const outside = folder({ 'private.txt': 'x' });
  const root = folder({
    'src/a.ts': 'ok',
    '.env': 'A=1',
    '.env.local': 'A=1',
    '.env.local.example': 'A=',
    'node_modules/x/i.js': 'x',
    '.git/config': 'x',
    'keys/id_rsa': 'x',
  });
  // A junction needs no special permission on Windows.
  symlinkSync(outside, join(root, 'linked'), 'junction');
  symlinkSync(join(root, 'node_modules'), join(root, 'modules'), 'junction');
  assert.equal(readText(root, 'src/a.ts')?.text, 'ok');
  assert.ok(readText(root, '.env.local.example'));
  for (const path of [
    '../private.txt',
    'src/../../x',
    'src/../.env',
    join(outside, 'private.txt'),
    '/etc/passwd',
    'C:/Windows/win.ini',
    'C:src/a.ts',
    'src\\a.ts',
    '..\\private.txt',
    '.env',
    '.ENV',
    '.env.',
    '.env::$DATA',
    '.env.local',
    'node_modules/x/i.js',
    'Node_Modules/x/i.js',
    '.git/config',
    'keys/id_rsa',
    'linked/private.txt',
    'modules/x/i.js',
    'src',
    'gone.ts',
  ])
    assert.equal(readText(root, path), undefined, path);
});

test('listing skips what is never opened', async () => {
  const welcome = [
    '.env.example',
    '.env.exemplo',
    'a.ts',
    'example.env',
    'src/env.ts',
    'docs/credentials.md',
  ];
  const refused = `.env .env.local .env-prod prod.env config/app.env env.production dist/b.js a.min.js .git-credentials
    .pgpass .docker/config.json kubeconfig service-account.json secret.properties credentials.yml terraform.tfvars
    private.ppk server.key .npmrc local.settings.json`;
  const root = folder(Object.fromEntries([...welcome, ...refused.split(/\s+/)].map((path) => [path, 'x'])));
  assert.deepEqual(await listFiles(root), welcome.sort());
});

test('redaction keeps line numbers and leaves names and addresses alone', () => {
  const key = `-----BEGIN PRIVATE KEY-----\nabc\ndef\n-----END PRIVATE KEY-----`;
  const { text, secrets } = redact(
    `${key}\nconst TOKEN_KEY = 'aurora.token';\nTOKEN_URL=https://x.com/token`,
  );
  assert.equal(text.split('\n').length, 6);
  assert.ok(!text.includes('abc'));
  assert.ok(text.includes('aurora.token') && text.includes('https://x.com/token'));
  assert.equal(secrets.length, 1);
});

test('credentials in the formats people really use never pass', () => {
  // Assembled here so that no scanner mistakes this file for a leak.
  const v = 'Xk9' + '#mQ2vLp7';
  const plain = 'Xk9' + 'mQ2vLp7';
  const cases: [string, string, string][] = [
    ['package.json', `"start": "DB_PASSWORD=${plain} node server.js"`, plain],
    ['.env.example', `SENHA_BANCO=${plain}`, plain],
    ['.env.example', `REDIS=redis://:${plain}@cache:6379`, plain],
    ['.env.example', `DB_PASS=${plain}`, plain],
    ['README.md', `O usuário é qa e a senha: ${plain}`, plain],
    ['src/a.ts', `const key = process.env.API_KEY || '${plain}';`, plain],
    ['src/a.ts', `const API_SECRET: string = "${v}";`, v],
    ['src/a.ts', `headers: { Authorization: 'Basic ${btoa(`qa:${plain}`)}' }`, btoa(`qa:${plain}`)],
    ['appsettings.json', `"Db": "Server=db;User Id=sa;Password=${plain};"`, plain],
    ['web.config', `<add key="ApiKey" value="${v}" />`, v],
    ['settings.xml', `<password>${plain}</password>`, plain],
    ['deploy.yml', `- name: DB_PASSWORD\n  value: ${plain}`, plain],
    ['deploy.sh', `curl -u admin:${plain} https://x.example`, plain],
    ['deploy.sh', `deploy --token ${plain}`, plain],
    ['a.md', `sk_${'live'}_${'a1B2'.repeat(6)}`, 'a1B2a1B2'],
    ['a.md', `glpat-${'a1B2'.repeat(5)}`, 'a1B2a1B2'],
    ['a.ts', `password: 'P$${plain}'`, plain],
    ['.env.example', `DB=postgres://app:p@${plain}@db:5432/x`, plain],
    ['Dockerfile', `FROM node\nENV DB_PASSWORD ${plain}`, plain],
    ['backup.sh', `mysqldump -h db -uroot -p${plain} store`, plain],
    ['notas.txt', `Homologação: usuário admin, senha ${plain}.`, plain],
    ['a.ts', `fetch('/api?sig=${plain}')`, plain],
    ['README.md', `**Senha:** ${plain}`, plain],
    ['README.md', `- **Senha**: \`${plain}\``, plain],
    ['README.md', `Senha do admin (homologação): ${plain}`, plain],
    ['README.md', `Token de acesso: ${plain}`, plain],
    ['README.md', `| Usuário | Senha |\n| :-- | --- |\n| admin | \`${plain}\` |`, plain],
    ['README.md', `| Usuário | admin |\n| **Senha** | ${plain} |`, plain],
    ['deploy.sh', `PGPASSWORD=${plain} psql -h db`, plain],
    ['deploy.sh', `docker login -u robot -p ${plain} registry.example`, plain],
    ['deploy.sh', `sshpass -p ${plain} ssh -p 2222 robot@host`, plain],
    ['deploy.sh', `mongosh -u root -p "${plain}"`, plain],
    ['deploy.sh', `redis-cli -a ${plain} ping`, plain],
    ['deploy.sh', `curl -u "admin:${plain}" https://x.example`, plain],
  ];
  for (const [file, line, secret] of cases) {
    const { text, secrets } = redact(line, file);
    assert.ok(!text.includes(secret), `${file}: ${line}`);
    assert.equal(secrets.length, 1, line);
  }
});

test('a credential inside a package.json script is hidden and the file is still JSON', () => {
  const v = 'Xk9' + 'mQ2vLp7';
  for (const run of [
    `curl -H "X-Api-Key: ${v}" https://x.example`,
    `curl "https://x.example?token=${v}"`,
    `curl -u "admin:${v}" https://x.example`,
    `cross-env DB_PASSWORD="${v}" vite`,
    `node a.js --password "${v}"`,
    `echo '{"password":"${v}"}' | http POST x`,
  ]) {
    const { text, secrets } = redact(JSON.stringify({ scripts: { start: run } }, null, 2), 'package.json');
    assert.ok(!text.includes(v), run);
    assert.equal(secrets.length, 1, run);
    assert.ok(JSON.parse(text).scripts.start.includes('REMOVED_SECRET'), run);
  }
});

test('names, labels, placeholders and code are not credentials', () => {
  const lines: [string, string][] = [
    ['a.ts', `const TOKEN_KEY = 'aurora.token.v2';`],
    ['a.ts', `const { password } = form.values; login({ password: form.password });`],
    ['a.ts', `const token: string = await readTokenFromStorage2(session1);`],
    ['a.ts', `const labels = { password: 'Password', confirmPassword: 'confirmPassword' };`],
    ['a.ts', 'const url = `https://${user}:${password}@host`;'],
    ['hi.json', `"password": "\u092a\u093e\u0938\u0935\u0930\u094d\u0921"`],
    ['.env.example', `API_TOKEN=<seu-token-aqui>\nAPI_KEY=your-key-123\nTOKEN_URL=https://x.com/token1`],
    ['ci.yml', 'password: ${{ secrets.DB_PASSWORD }}\ntoken: $CI_JOB_TOKEN'],
    ['README.md', `A chave: veja o cofre. O token expira em 30min.`],
    ['README.md', `A senha deve ter 8 caracteres. Password reset-2024 usa o login 2-step.`],
    ['Dockerfile', `ENV NODE_ENV production\nARG TOKEN_URL\nENV PASSWORD_FILE /run/secrets/db1`],
    ['backup.sh', 'mysql -h db -uroot -p store2 -P 3306'],
    ['a.css', `.password-field-2 { color: #fff123; }`],
    ['README.md', `**Senha:** peça ao time. **Token de acesso:** expira em 30 dias.`],
    ['README.md', `| Token | Valor |\n| --- | --- |\n| --color-primary-1 | #ff0000 |`],
    ['deploy.sh', 'docker run -p 8080:80 web2\nsshpass -e ssh -p 2222 robot@host'],
  ];
  for (const [file, line] of lines) assert.equal(redact(line, file).text, line, `${file}: ${line}`);
});

test('no file can make the search for credentials slow', () => {
  const million = (piece: string) => piece.repeat(Math.ceil(1_000_000 / piece.length)).slice(0, 1_000_000);
  for (const piece of [
    'eyJaaaaaaaaaa-',
    '-----BEGIN PRIVATE KEY-----\n',
    'password' + ' '.repeat(1000),
    'A_TOKEN_TOKEN_TOKEN\n',
    '://aaaaaaaa',
    `password: 'abc12345',\n`,
    'a'.repeat(1000),
    '| senha | a ',
    '| senha |' + '*'.repeat(1000),
    '|' + '-'.repeat(1000) + 'x\n',
    'senha do admin (x) ',
    'docker login -u x ',
  ]) {
    const started = performance.now();
    redact(million(piece), 'a.md');
    const took = performance.now() - started;
    assert.ok(took < 5000, `${JSON.stringify(piece.slice(0, 20))} took ${took.toFixed(0)} ms`);
  }
});
