import { parse, YAMLParseError } from 'yaml';
import { z } from 'zod';
import { UserError } from './user-error.ts';

z.config(z.locales.ptBR());

/** What the person probably did, from the rule that broke and the text of the line. */
function mistakeIn(broken: string, line: string): string {
  const is = (rule: RegExp) => rule.test(broken);
  if (is(/^TAB_AS_INDENT/)) return 'o texto começa com tabulação. Use espaços';
  if (is(/^DUPLICATE_KEY/)) return 'a mesma chave aparece duas vezes';
  if (is(/^BAD_SCALAR_START/)) return 'o texto começa com um sinal reservado. Coloque o texto entre aspas';
  if (is(/Missing closing/)) return 'falta fechar as aspas';
  if (is(/Flow \w+ in block/)) return 'falta fechar um colchete ou uma chave';
  if (is(/^(MISSING_CHAR|MULTILINE_IMPLICIT_KEY)/) && !line.includes(':'))
    return 'falta o dois-pontos depois do nome do campo';
  if (is(/^BLOCK_AS_IMPLICIT_KEY/) && NESTED.test(line))
    return 'há dois-pontos dentro do texto. Coloque o texto entre aspas';
  if (is(/^(BLOCK_AS_IMPLICIT_KEY|MISSING_CHAR|BAD_INDENT)/))
    return 'os espaços do começo não combinam com os das linhas vizinhas';
  return 'confira os espaços do começo, os dois-pontos e as aspas';
}

/** `title: Menu: topo` */
const NESTED = /:\s.*:\s/;

/** `name`: what is being read, as the person knows it. `skipped`: lines of the file that come before the text. */
export function parseYaml(name: string, text: string, skipped = 0): unknown {
  try {
    return parse(text);
  } catch (error) {
    if (!(error instanceof YAMLParseError)) throw error;
    const lines = text.split('\n');
    const at = (error.linePos?.[0].line ?? 1) - 1;
    // A line pushed to the right makes the library complain about the one before it.
    const line = error.code === 'BLOCK_AS_IMPLICIT_KEY' && !NESTED.test(lines[at]!) ? at + 1 : at;
    const shown = lines[line]?.trimEnd();
    throw new UserError(
      `${name} não é um YAML válido. Perto da linha ${line + 1 + skipped}, ${mistakeIn(`${error.code} ${error.message}`, shown ?? '')}${shown ? `:\n\n${shown}` : '.'}`,
    );
  }
}

/** The value as the schema describes it, or an error that says which field is wrong. */
export function validated<S extends z.ZodType>(name: string, schema: S, value: unknown): z.infer<S> {
  const { data, error } = schema.safeParse(value);
  if (error)
    throw new UserError(`${name} tem um problema:\n${z.prettifyError(error).replaceAll('→ at ', '→ em ')}`);
  return data as z.infer<S>;
}
