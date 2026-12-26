import { z } from 'zod';

/** What an agent answered, or what is wrong with it, in words the agent can act on. */
export function readAnswer<S extends z.ZodType>(schema: S, text: string): z.infer<S> | string {
  try {
    // Models like to explain themselves around the JSON.
    const { data, error } = schema.safeParse(
      JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)),
    );
    return error ? `O JSON não segue o formato pedido: ${z.prettifyError(error)}` : (data as z.infer<S>);
  } catch {
    return 'A resposta não é um JSON válido.';
  }
}
