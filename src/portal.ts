import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import type { Atlas } from './model.ts';

const SOURCE = fileURLToPath(new URL('../portal/src/', import.meta.url));

/** Writes the whole portal, with script, styles, fonts and data, in one HTML file that needs no server and no network. */
export async function buildPortal(atlas: Atlas, outFile: string): Promise<void> {
  const file = resolve(outFile);
  const html = page(await bundle('main.tsx'), {
    title: `${atlas.name}: product documentation`,
    description: atlas.summary || `How the ${atlas.name} repositories work together.`,
    data: `<script type="application/json" id="atlas">${json(atlas)}</script>\n`,
  });
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}

/** The screen of `codelore start`, where a person says which repositories to read. */
export const connectScreen = async () =>
  page(await bundle('connect.tsx'), {
    title: 'CodeLore: repositories',
    description: 'Choose the repositories to document.',
    policy: "connect-src 'self'",
  });

interface Bundle {
  js: string;
  css: string;
}

async function bundle(entry: string): Promise<Bundle> {
  const { outputFiles } = await build({
    entryPoints: [`${SOURCE}${entry}`],
    outdir: 'portal',
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    target: ['chrome123', 'edge123', 'firefox125', 'safari17.5'],
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.woff2': 'dataurl' },
    // The licences of what goes inside ask for their notices to stay.
    legalComments: 'inline',
    logLevel: 'silent',
  });
  const text = (extension: string) => outputFiles.find((file) => file.path.endsWith(extension))!.text.trim();
  return { js: text('.js'), css: text('.css') };
}

function page(
  { js, css }: Bundle,
  about: { title: string; description: string; data?: string; policy?: string },
): string {
  // Nothing in the bundle may close its own tag. In both languages the escaped form means the same.
  const script = js.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '\\x3C!--');
  const style = css.replace(/<\/(style)/gi, '<\\/$1');
  const hash = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
  const policy = [
    "default-src 'none'",
    `script-src ${hash(script)}`,
    `style-src ${hash(style)}`,
    'font-src data:',
    "base-uri 'none'",
    "form-action 'none'",
    ...(about.policy ? [about.policy] : []),
  ].join('; ');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="description" content="${escape(about.description)}">
<meta name="referrer" content="no-referrer">
<title>${escape(about.title)}</title>
<style>${style}</style>
</head>
<body>
<div id="root"></div>
<noscript>This page needs JavaScript.</noscript>
${about.data ?? ''}<script>${script}</script>
</body>
</html>
`;
}

/** JSON that cannot leave its script tag, whatever the repositories contain. */
const json = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');
const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
