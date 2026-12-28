import type { CSSProperties } from 'react';
import type { Contract, Fact, Journey, JourneyStep } from '../../src/model.ts';
import { contracts, facts, repos, titleOf } from './data.ts';
import { Cite, RepoLink } from './ui/parts.tsx';
import { VERB } from './words.ts';

interface Stop {
  step: JourneyStep;
  contract?: Contract;
  next: Stop[];
}

/** Steps come as a list. Each one hangs from the step where its contract starts. */
function stopsOf(journey: Journey): Stop[] {
  const stops: Stop[] = [];
  const roots: Stop[] = [];
  for (const step of journey.steps) {
    const contract = contracts.get(step.via ?? '');
    const stop: Stop = { step, contract, next: [] };
    const candidates = stops.filter((other) => other.step.repo === contract?.from);
    const parent =
      candidates.findLast((other) => other.step.facts.some((id) => contract!.facts.includes(id))) ??
      candidates.at(-1);
    (parent?.next ?? roots).push(stop);
    stops.push(stop);
  }
  return roots;
}

/** The way a screen goes through the repositories, drawn from top to bottom with the same lines as the map. */
export function JourneyRoute({ journey }: { journey: Journey }) {
  return (
    <ol className="route" aria-label={`Path of ${journey.title}`}>
      {stopsOf(journey).map((stop, i) => (
        <li key={i}>
          <StopView stop={stop} />
        </li>
      ))}
    </ol>
  );
}

const at = (track: number) => ({ '--at': track }) as CSSProperties;

function StopView({ stop: { step, contract, next } }: { stop: Stop }) {
  // What crosses to another repository is written on its line, not repeated in the list.
  const crossing = new Set([contract, ...next.map((stop) => stop.contract)].flatMap((c) => c?.facts ?? []));
  const acts = new Map<string, Act>();
  for (const id of step.facts) {
    const known = !crossing.has(id) && act(facts.get(id));
    if (known) acts.set(`${known.verb} ${known.name}`, known);
  }
  const reason = contract?.facts.flatMap((id) => act(facts.get(id))?.note ?? [])[0];
  const role = repos.get(step.repo)?.role ?? 'other';
  // The first branch takes the track on the right, so that no line crosses another.
  const track = (i: number) => next.length - 1 - i;
  return (
    <>
      <div className="route-stop" style={{ '--tracks': Math.max(next.length, 1) } as CSSProperties}>
        <span className={`route-mark station-${role}`} />
        {next.map((branch, i) => (
          <i key={i} className={`track track-${branch.contract?.kind}`} style={at(track(i))} />
        ))}
        <div>
          {contract && (
            <p className="route-via">
              {VERB[contract.kind]} <code>{contract.name}</code>
              {contract.facts[0] && <Cite id={contract.facts[0]} />}
              {reason && ` ${reason}`}
            </p>
          )}
          <h3>
            <RepoLink id={step.repo}>{titleOf(step.repo)}</RepoLink>
          </h3>
          <p className="quiet">
            <code>{step.file}</code>
          </p>
          {acts.size > 0 && (
            <ul>
              {[...acts.values()].map(({ fact, verb, name, note }) => (
                <li key={fact.id}>
                  {verb} <code>{name}</code>
                  <Cite id={fact.id} />
                  {note && <span className="quiet"> {note}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {next.length > 0 && (
        <ol style={{ '--tracks': next.length } as CSSProperties}>
          {next.map((branch, i) => (
            <li key={i} style={at(track(i))}>
              {next.slice(i + 1).map((later, j) => (
                <i key={j} className={`track track-${later.contract?.kind}`} style={at(track(i + 1 + j))} />
              ))}
              <i className={`elbow track-${branch.contract?.kind}`} />
              <StopView stop={branch} />
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

/** `null` means the code does not show it, and the text must say exactly that. */
const cover = (known: boolean | null, yes: string, no: string) =>
  known === null
    ? 'The code does not show whether the failure is handled. Only the lab can tell.'
    : known
      ? yes
      : no;

interface Act {
  fact: Fact;
  verb: string;
  name: string;
  note?: string;
}

function act(fact: Fact | undefined): Act | undefined {
  switch (fact?.kind) {
    case 'import':
      return {
        fact,
        verb: 'Loads',
        name: fact.name,
        note: cover(
          fact.data.guarded,
          'If it fails to load, the rest of the screen keeps working.',
          'If it fails to load, nothing contains the failure.',
        ),
      };
    case 'call':
      return {
        fact,
        verb: 'Calls',
        name: `${fact.data.method} ${fact.data.path}`,
        note: cover(fact.data.handled, 'The failure is handled.', 'Nothing handles the failure.'),
      };
    case 'mount':
      return { fact, verb: 'Mounts', name: fact.name };
    case 'route':
      return { fact, verb: 'Serves', name: fact.name };
    case 'endpoint':
      return { fact, verb: 'Answers', name: `${fact.data.method} ${fact.data.path}` };
    case 'publish':
      return { fact, verb: 'Publishes', name: fact.name };
    case 'subscribe':
      return { fact, verb: 'Listens for', name: fact.name };
    case 'storage':
      return {
        fact,
        verb: fact.data.access === 'write' ? 'Writes' : 'Reads',
        name: fact.data.key,
        note: fact.data.parse === 'unsafe' ? 'A corrupted value takes the screen down.' : undefined,
      };
    case 'flag':
      return { fact, verb: 'Depends on the flag', name: fact.name };
    default:
      return undefined;
  }
}
