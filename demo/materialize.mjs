// Turns demo/ecosystem/* into independent git repositories with a small, fictional history.
// Usage: node materialize.mjs [target folder]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const demo = path.dirname(fileURLToPath(import.meta.url));
const source = path.join(demo, 'ecosystem');
const target = path.resolve(process.argv[2] ?? path.join(demo, '..', '.codelore', 'demo', 'repos'));
const MARKER = 'codelore-demo';

const ANA = ['Ana Prado', 'ana.prado@aurora.example'];
const BRUNO = ['Bruno Teixeira', 'bruno.teixeira@aurora.example'];
const CARLA = ['Carla Nunes', 'carla.nunes@aurora.example'];
const DIEGO = ['Diego Ramos', 'diego.ramos@aurora.example']; // only works on the cart
const OTAVIO = ['Otávio Lima', 'otavio.lima@aurora.example']; // gone for more than a year

/**
 * commit(author, monthsAgo, message, files, changes)
 * `files` are taken as they are today. `changes` creates older states:
 * a string writes that content, `null` deletes, a list of [today, before] pairs writes an earlier version.
 */
const commit = (author, monthsAgo, message, files = [], changes = {}) => ({
  author,
  monthsAgo,
  message,
  files,
  changes,
});

const REGISTER_REMOTES = `export const remotes = {
  catalog: 'catalog@http://localhost:3001/remoteEntry.js',
  cart: 'cart@http://localhost:3002/remoteEntry.js',
};
`;

const HISTORY = {
  'aurora-shell': [
    commit(
      ANA,
      19.5,
      'chore: cria o shell da loja',
      ['.gitignore', '.nvmrc', 'src/index.ts', 'src/bootstrap.tsx'],
      {
        'package.json': [
          [
            '"start": "rspack serve",',
            '"start": "rspack serve",\n    "start:all": "concurrently \\"npm start\\" \\"npm --prefix ../aurora-catalog start\\" \\"npm --prefix ../aurora-cart start\\"",',
          ],
        ],
        'rspack.config.mjs': [["      shareStrategy: 'loaded-first',\n", '']],
        'public/index.html': [['#2d2350', '#333333']],
        'README.md': [[/\n## Testes[\s\S]*$/, '']],
        'src/bootstrap/registerRemotes.ts': REGISTER_REMOTES,
      },
    ),
    commit(BRUNO, 17, 'feat: vitrine e produto com tela de fallback', [
      'src/components/RemoteBoundary.tsx',
      'src/pages/HomePage.tsx',
      'src/pages/ProductPage.tsx',
      'src/remotes.d.ts',
      'src/App.tsx',
    ]),
    commit(CARLA, 14, 'feat: carrinho no cabeçalho', ['src/pages/CartPage.tsx'], {
      'src/components/Header.tsx': [['<Link to="/conta"', '<Link to="/"']],
    }),
    commit(ANA, 11, 'feat: entrar na conta', [
      'src/session.ts',
      'src/pages/AccountPage.tsx',
      'src/components/Header.tsx',
    ]),
    commit(BRUNO, 8, 'ci: testes e build no pull request', [
      '.github/workflows/ci.yml',
      'src/components/RemoteBoundary.test.tsx',
      'README.md',
    ]),
    commit(
      ANA,
      6,
      'refactor: declara os remotes no rspack e remove o start:all',
      ['package.json', 'rspack.config.mjs'],
      {
        'src/bootstrap/registerRemotes.ts': null,
      },
    ),
    commit(CARLA, 4, 'test: fluxo de compra no navegador', ['e2e/purchase.spec.ts', 'playwright.config.ts']),
    commit(BRUNO, 2, 'chore: define os responsáveis pelo código', ['CODEOWNERS']),
    commit(CARLA, 0.7, 'style: cor da marca no cabeçalho', ['public/index.html']),
  ],
  'aurora-catalog': [
    commit(BRUNO, 18.5, 'chore: cria o remote do catálogo', ['.gitignore', 'package.json', 'src/index.ts'], {
      'rspack.config.mjs': [["        './Product': './src/components/Product',\n", '']],
    }),
    commit(CARLA, 17.5, 'feat: cliente da API de produtos', ['src/api/products.ts', '.env.example']),
    commit(ANA, 16, 'feat: vitrine de produtos', ['src/components/useRequest.ts'], {
      'src/components/Showcase.tsx': [[/  if \(state\.data\.length === 0\) \{[\s\S]*?\n  \}\n\n/, '']],
    }),
    commit(BRUNO, 13, 'feat: adiciona ao carrinho por evento', ['src/events/addToCart.ts']),
    commit(CARLA, 10, 'feat: página de produto', ['src/components/Product.tsx', 'rspack.config.mjs']),
    commit(ANA, 7, 'fix: mostra aviso quando não há produtos', ['src/components/Showcase.tsx']),
    commit(BRUNO, 5, 'docs: explica como rodar e publicar', ['README.md', 'CODEOWNERS']),
    commit(CARLA, 3, 'test: contrato do evento de adicionar', ['src/events/addToCart.test.ts']),
    commit(ANA, 1, 'ci: roda testes e build', ['.github/workflows/ci.yml']),
  ],
  'aurora-cart': [
    commit(DIEGO, 18, 'chore: cria o remote do carrinho', ['.gitignore', 'src/index.ts', 'README.md'], {
      'package.json': [['"version": "1.9.0"', '"version": "1.0.0"']],
      'rspack.config.mjs': [
        ["        './Badge': './src/components/Badge',\n", ''],
        ["        './LegacySummary': './src/components/LegacySummary',\n", ''],
      ],
    }),
    commit(DIEGO, 16, 'feat: guarda os itens do carrinho', [
      'src/events.ts',
      'src/store/items.ts',
      'src/store/cartStore.ts',
    ]),
    commit(DIEGO, 14, 'feat: resumo do carrinho', ['src/components/LegacySummary.tsx']),
    commit(DIEGO, 11, 'feat: envia o pedido', ['src/api/orders.ts', 'src/components/Cart.tsx']),
    commit(DIEGO, 8, 'feat: contador no cabeçalho', ['src/components/Badge.tsx', 'rspack.config.mjs']),
    commit(DIEGO, 5, 'test: soma dos itens', ['src/store/items.test.ts']),
    commit(DIEGO, 2.5, 'test: recebe produto do catálogo', ['src/store/cartStore.test.ts']),
    commit(DIEGO, 0.5, 'chore: versão 1.9.0', ['package.json']),
  ],
  'aurora-account': [
    commit(OTAVIO, 19, 'chore: cria o remote da conta', ['.gitignore', 'src/index.ts'], {
      'package.json': [['"version": "0.8.3"', '"version": "0.1.0"']],
    }),
    commit(OTAVIO, 18, 'feat: consulta os dados da conta', ['src/api/account.ts']),
    commit(OTAVIO, 17, 'feat: tela de perfil', ['src/components/Profile.tsx', 'rspack.config.mjs']),
    commit(OTAVIO, 15, 'feat: iniciais no perfil', ['src/format/initials.ts', 'src/format/initials.test.ts']),
    commit(OTAVIO, 13.5, 'chore: versão 0.8.3', ['package.json']),
  ],
  'aurora-ui': [
    commit(CARLA, 19, 'chore: cria a biblioteca de componentes', ['.gitignore', 'src/Button.tsx'], {
      'package.json': [['"version": "1.4.0"', '"version": "1.0.0"']],
      'src/index.ts': "export { Button } from './Button';\n",
    }),
    commit(ANA, 15, 'feat: componente de preço', ['src/Price.tsx'], {
      'src/index.ts': "export { Button } from './Button';\nexport { Price, formatPrice } from './Price';\n",
    }),
    commit(CARLA, 12, 'feat: componente de aviso', ['src/Notice.tsx', 'src/index.ts']),
    commit(ANA, 9, 'test: formatação de preço', ['src/Price.test.ts']),
    commit(CARLA, 4, 'docs: instalação e desenvolvimento', ['README.md', 'CODEOWNERS']),
    commit(ANA, 2, 'chore: versão 1.4.0', ['package.json']),
  ],
  'aurora-api': [
    commit(BRUNO, 19, 'chore: cria o serviço', ['.gitignore', '.nvmrc', 'package.json', 'src/server.ts'], {
      'src/app.ts': [
        [/import \{ (account|orders)Router \}.*\n/g, ''],
        [/  app\.use\((orders|account)Router\);\n/g, ''],
      ],
    }),
    commit(CARLA, 16.5, 'feat: lista e detalhe de produtos', [
      'src/data/products.ts',
      'src/routes/products.ts',
    ]),
    commit(BRUNO, 12, 'feat: cria pedidos', ['src/orderTotal.ts', 'src/routes/orders.ts']),
    commit(ANA, 10.5, 'feat: dados da conta', ['src/routes/account.ts', 'src/app.ts']),
    commit(CARLA, 7, 'test: total do pedido', ['src/orderTotal.test.ts']),
    commit(BRUNO, 4.5, 'docs: tabela de endpoints', ['README.md', '.env.example']),
    commit(ANA, 1.5, 'ci: testes no pull request', ['.github/workflows/test.yml']),
  ],
};

// Nothing from the user's git setup is read or written: no global or system config, hooks or signing.
const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
Object.assign(gitEnv, { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' });

function git(directory, args, input) {
  const fixed = ['-c', 'core.autocrlf=false', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false'];
  const where = [`--git-dir=${path.join(directory, '.git')}`, `--work-tree=${directory}`];
  execFileSync('git', [...fixed, ...where, ...args], { cwd: directory, env: gitEnv, input, stdio: 'pipe' });
}

/** A length-prefixed block of a fast-import stream. */
const data = (content) => `data ${Buffer.byteLength(content)}\n${content}\n`;

const read = (repo, file) => readFileSync(path.join(source, repo, file), 'utf8').replaceAll('\r\n', '\n');

function earlier(repo, file, pairs) {
  return pairs.reduce(
    (content, [today, before]) => {
      const changed = content.replace(today, () => before);
      if (changed === content) throw new Error(`${repo}/${file}: history no longer matches "${today}"`);
      return changed;
    },
    read(repo, file),
  );
}

function sourceFiles(directory, prefix = '') {
  return readdirSync(path.join(directory, prefix), { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (['node_modules', 'dist', '.git'].includes(entry.name)) return [];
    return entry.isDirectory() ? sourceFiles(directory, relative) : [relative];
  });
}

function commitDate(today, monthsAgo, index) {
  const date = new Date(today - Math.round(monthsAgo * 30.4) * 86_400_000);
  date.setUTCHours(10 + (index % 8), (index * 17) % 60);
  return date;
}

function materialize(repo, commits, today) {
  const directory = path.join(target, repo);
  if (existsSync(directory)) {
    if (!existsSync(path.join(directory, '.git', MARKER))) {
      throw new Error(`${directory} was not created by this script. Choose another target folder.`);
    }
    rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
  }
  mkdirSync(directory, { recursive: true });
  execFileSync('git', ['init', '--quiet', '--template=', '--initial-branch=main', directory], {
    env: gitEnv,
    stdio: 'pipe',
  });
  writeFileSync(path.join(directory, '.git', MARKER), 'Created by demo/materialize.mjs.\n');

  // One fast-import stream per repository: a process per commit is what made this slow.
  const committed = new Set();
  const stream = commits.map(({ author: [name, email], monthsAgo, message, files, changes }, index) => {
    const tree = [];
    const write = (file, content) => tree.push(`M 100644 inline ${file}\n${data(content)}`);
    for (const file of files) {
      write(file, read(repo, file));
      committed.add(file);
    }
    for (const [file, change] of Object.entries(changes)) {
      if (change === null) tree.push(`D ${file}\n`);
      else write(file, typeof change === 'string' ? change : earlier(repo, file, change));
    }
    const who = `${name} <${email}> ${commitDate(today, monthsAgo, index).getTime() / 1000} +0000`;
    return `commit refs/heads/main\nauthor ${who}\ncommitter ${who}\n${data(`${message}\n`)}${tree.join('')}\n`;
  });
  git(directory, ['fast-import', '--quiet', '--date-format=raw'], stream.join(''));
  git(directory, ['reset', '--quiet', '--hard']);

  const missing = sourceFiles(path.join(source, repo)).filter((file) => !committed.has(file));
  if (missing.length) throw new Error(`${repo}: files missing from the history: ${missing.join(', ')}`);
}

const today = Math.floor(Date.now() / 86_400_000) * 86_400_000;
for (const [repo, commits] of Object.entries(HISTORY)) materialize(repo, commits, today);
console.log(`${Object.keys(HISTORY).length} repositórios criados em ${target}`);
