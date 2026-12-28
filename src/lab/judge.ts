import { redact } from '../files.ts';
import type { Injection, Observation } from '../model.ts';
import { count } from '../text.ts';

/** What a person could read during one visit. */
export interface Screen {
  /** Every line that appeared at some moment, including loading messages that are gone. */
  seen: Set<string>;
  /** The lines on the screen at the end. */
  final: string[];
  /** The lines on the screen before a slow answer arrived. */
  whileWaiting?: string[];
}

export type Verdict = Pick<Observation, 'verdict' | 'detail'>;

/** The product under test may speak English or Portuguese. */
const WAITING =
  /…|\.\.\.|loading|sending|saving|processing|submitting|please wait|carregando|enviando|aguarde/i;
/** What a program writes when nobody thought of the person who reads. */
const RAW =
  /\b(undefined|NaN)\b|\[object \w+\]|Invalid Date|Application [Ee]rror|\w(Error|Exception):|\bis not (a function|defined|iterable|valid JSON)\b|\b(Cannot read propert|Failed to fetch|Load failed|NetworkError|net::ERR_)|\bUnexpected (token|end of)\b|^at \S.*:\d+:\d+|\b[45]\d\d (Bad Request|Unauthorized|Forbidden|Not Found|Internal Server Error|Bad Gateway|Service Unavailable|Gateway Time-?out)\b|^[{[]\s*(["{\d].*)?[\]}]$/;
const NUMBER = /\d(?:[\d.,:/-]*\d)?/g;

/** The line without its numbers. */
const shape = (line: string) => line.replace(NUMBER, '#');

/**
 * Compares a visit with a defect to two healthy visits of the same screen, one before and one after it. The rule is
 * about the person, not the code: keeping the content is `survived`, losing part of it with an explanation is
 * `degraded`, and a blank page, a wrong number or a silent loss is `broke`.
 */
export function judge(
  [first, second]: [Screen, Screen],
  broken: Screen,
  inject: Injection,
  /** Errors of the page that a healthy visit does not have. */
  errors: string[] = [],
): Verdict {
  if (!broken.final.length) return { verdict: 'broke', detail: 'The whole page goes blank.' };
  // Clocks and order numbers change by themselves. What differs between two healthy visits says nothing of the defect.
  const [again, now] = [new Set(second.final), new Set(broken.final)];
  const steady = new Set(first.final.filter((line) => again.has(line)));
  const moving = new Set([...first.final, ...again].filter((line) => !steady.has(line)).map(shape));
  const [againShapes, nowShapes] = [new Set(second.final.map(shape)), new Set(broken.final.map(shape))];
  const everSeen = new Set([...first.seen, ...second.seen].map(shape));

  const lost = first.final.filter((line) =>
    steady.has(line) ? !now.has(line) : againShapes.has(shape(line)) && !nowShapes.has(shape(line)),
  );
  const changed = broken.final.filter((line) => !steady.has(line) && !moving.has(shape(line)));

  // What was stored does not come back, so the content may change. The page still has to open.
  if (inject.type === 'storage' && inject.value === null) {
    const raw = changed.filter((line) => RAW.test(line));
    return raw.length || errors.length
      ? {
          verdict: 'broke',
          detail: `Without the stored value, the page shows an error: ${quote(raw.length ? raw : errors)}.`,
        }
      : { verdict: 'survived', detail: 'The screen opens without the stored value and without any error.' };
  }
  if (!lost.length && !changed.length) return kept(broken, steady, inject);
  // The same sentence with another number: a balance that turns into zero, a counter that did not move.
  const wrong = changed.flatMap((line) => {
    const right = lost.find((old) => shape(old) === shape(line));
    return right ? [difference(right, line)] : [];
  });
  if (inject.type === 'event' && inject.how === 'repeat')
    return {
      verdict: 'broke',
      detail: wrong.length
        ? `The repeat changed the result: a number went from ${wrong[0]![0]} to ${wrong[0]![1]}.`
        : `The repeat changed ${lines(Math.max(lost.length, changed.length))} on the screen.`,
    };
  const fresh = changed.filter((line) => !everSeen.has(shape(line)));
  const said = fresh.filter((line) => !RAW.test(line));
  const waiting = changed.filter((line) => WAITING.test(line));
  if (steady.size > 1 && ![...steady].some((line) => now.has(line))) {
    const instead = quote(fresh.length ? fresh : changed);
    // Whoever lost the session needs to sign in again, and that usually takes the whole page.
    const signedOut =
      inject.type === 'request' && typeof inject.reply === 'object' && inject.reply.status === 401;
    return signedOut && said.length === fresh.length
      ? { verdict: 'degraded', detail: `The page gives way to ${instead}.` }
      : { verdict: 'broke', detail: `The whole page disappears and ${instead} takes its place.` };
  }
  if (said.length)
    return lost.length
      ? { verdict: 'degraded', detail: `Part of the screen is lost, and it says so: ${quote(said)}.` }
      : { verdict: 'survived', detail: `The content stays, and the screen warns: ${quote(said)}.` };
  if (fresh.length)
    return { verdict: 'broke', detail: `A technical error shows up instead of a warning: ${quote(fresh)}.` };
  // What is left was already on a healthy screen: a loading message that never went away, or an older state.
  if (waiting.length)
    return {
      verdict: 'broke',
      detail: `The screen stops at ${quote(waiting)}, with no error message.`,
    };
  if (wrong.length)
    return {
      verdict: 'broke',
      detail: `A number ends up wrong, with no warning: it shows ${wrong[0]![1]} instead of ${wrong[0]![0]}.`,
    };
  return {
    verdict: 'broke',
    detail: lost.length
      ? `Gone from the screen with no warning: ${lines(lost.length)}.`
      : 'The screen stays in an earlier state, with no error message.',
  };
}

function kept({ whileWaiting }: Screen, steady: Set<string>, inject: Injection): Verdict {
  if (whileWaiting && !whileWaiting.length)
    return { verdict: 'degraded', detail: 'It finishes, but the page stays blank during the wait.' };
  const sign = whileWaiting?.filter((line) => WAITING.test(line) && !steady.has(line));
  return {
    verdict: 'survived',
    detail: sign
      ? sign.length
        ? `It finishes. While waiting, the screen shows ${quote(sign)}.`
        : 'It finishes, but no text says it is waiting.'
      : inject.type === 'storage'
        ? 'The screen opens as if the value did not exist.'
        : 'The screen shows the same content as on a normal day.',
  };
}

/** Two visits to the same screen have something in common. When they do not, there is nothing to compare with. */
export const alike = (a: Screen, b: Screen) => {
  const shapes = new Set(b.final.map(shape));
  return a.final.some((line) => shapes.has(shape(line)));
};

function difference(right: string, wrong: string): [string, string] {
  const [a, b] = [right.match(NUMBER) ?? [], wrong.match(NUMBER) ?? []];
  const at = Math.max(
    0,
    a.findIndex((number, i) => number !== b[i]),
  );
  return [mask(a[at] ?? ''), mask(b[at] ?? '')];
}

const lines = (n: number) => count(n, 'line of text', 'lines of text');

const quote = (texts: string[]) =>
  texts
    .slice(0, 2)
    .map(mask)
    .map((line) => `"${(line.length > 90 ? `${line.slice(0, 90)}…` : line).replace(/\.$/, '')}"`)
    .join(' and ');

/**
 * Test environments hold data of real people, and what the lab writes goes to a repository. Warnings and errors are
 * recorded without credentials, addresses with parameters, folders of this machine, e-mails and long numbers. What
 * vanished from the screen is only counted.
 */
export const mask = (text: string) =>
  redact(text)
    .text.replace(/(https?:\/\/[^\s?#"')]{1,300})[?#][^\s"')]*/g, '$1')
    .replace(/(?:file:\/{2,3})?(?:\b[a-z]:[\\/]|\/(?:home|Users)\/)[^"'\n:]{0,300}[\\/]/gi, '')
    .replace(/[\w.+-]{1,64}@[\w-]{1,64}(?:\.[\w-]{1,30}){1,5}/g, '<email>')
    .replace(/\+?\d[\d .()/-]{5,30}\d/g, '<number>');
