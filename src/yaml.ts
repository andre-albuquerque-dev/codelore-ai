import { parse, YAMLParseError } from 'yaml';
import { z } from 'zod';
import { UserError } from './user-error.ts';

z.config(z.locales.en());

/** What the person probably did, from the rule that broke and the text of the line. */
function mistakeIn(broken: string, line: string): string {
  const is = (rule: RegExp) => rule.test(broken);
  if (is(/^TAB_AS_INDENT/)) return 'the text starts with a tab. Use spaces';
  if (is(/^DUPLICATE_KEY/)) return 'the same key appears twice';
  if (is(/^BAD_SCALAR_START/)) return 'the text starts with a reserved character. Put the text in quotes';
  if (is(/Missing closing/)) return 'a closing quote is missing';
  if (is(/Flow \w+ in block/)) return 'a closing bracket or brace is missing';
  if (is(/^(MISSING_CHAR|MULTILINE_IMPLICIT_KEY)/) && !line.includes(':'))
    return 'the colon after the field name is missing';
  if (is(/^BLOCK_AS_IMPLICIT_KEY/) && NESTED.test(line))
    return 'there is a colon inside the text. Put the text in quotes';
  if (is(/^(BLOCK_AS_IMPLICIT_KEY|MISSING_CHAR|BAD_INDENT)/))
    return 'the indentation does not match the lines around it';
  return 'check the indentation, colons and quotes';
}

/** `title: Menu: top` */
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
      `${name} is not valid YAML. Near line ${line + 1 + skipped}, ${mistakeIn(`${error.code} ${error.message}`, shown ?? '')}${shown ? `:\n\n${shown}` : '.'}`,
    );
  }
}

/** The value as the schema describes it, or an error that says which field is wrong. */
export function validated<S extends z.ZodType>(name: string, schema: S, value: unknown): z.infer<S> {
  const { data, error } = schema.safeParse(value);
  if (error) throw new UserError(`${name} has a problem:\n${z.prettifyError(error)}`);
  return data as z.infer<S>;
}
