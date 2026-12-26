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
    <ol className="route" aria-label={`Caminho de ${journey.title}`}>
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
  known === null ? 'O código não mostra se a falha é tratada; só o laboratório responde.' : known ? yes : no;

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
        verb: 'Carrega',
        name: fact.name,
        note: cover(
          fact.data.guarded,
          'Se não carregar, o resto da tela continua.',
          'Se não carregar, nada segura a falha.',
        ),
      };
    case 'call':
      return {
        fact,
        verb: 'Chama',
        name: `${fact.data.method} ${fact.data.path}`,
        note: cover(fact.data.handled, 'A falha é tratada.', 'Nada trata a falha.'),
      };
    case 'mount':
      return { fact, verb: 'Põe na página', name: fact.name };
    case 'route':
      return { fact, verb: 'Atende', name: fact.name };
    case 'endpoint':
      return { fact, verb: 'Responde', name: `${fact.data.method} ${fact.data.path}` };
    case 'publish':
      return { fact, verb: 'Avisa', name: fact.name };
    case 'subscribe':
      return { fact, verb: 'Escuta', name: fact.name };
    case 'storage':
      return {
        fact,
        verb: fact.data.access === 'write' ? 'Grava' : 'Lê',
        name: fact.data.key,
        note: fact.data.parse === 'unsafe' ? 'Um valor corrompido derruba a tela.' : undefined,
      };
    case 'flag':
      return { fact, verb: 'Depende da opção', name: fact.name };
    default:
      return undefined;
  }
}
