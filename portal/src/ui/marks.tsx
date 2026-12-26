import type { Repo } from '../../../src/model.ts';
import type { Effect } from '../../../src/impact.ts';
import { CONTRACT_TEXT, ROLE_TEXT } from '../../../src/pages/blocks.ts';
import type { Kind } from '../map/layout.ts';
import { dashes } from '../map/stroke.ts';
import { EXPECTED, SEEN } from '../words.ts';

/** Sample of the line that stands for a type of contract. `named`: the word is not beside it, so it says its name. */
export function LineMark({ kind, named = false }: { kind: Kind; named?: boolean }) {
  return (
    <svg
      className="mark-line"
      viewBox="0 0 36 10"
      role={named ? 'img' : undefined}
      aria-hidden={named ? undefined : true}
    >
      {named && <title>{CONTRACT_TEXT[kind]}</title>}
      <path className={`line line-${kind}`} d="M4 5H32" {...dashes(kind, 28)} />
      {kind === 'api' && <path className="line line-core" d="M4 5H32" />}
    </svg>
  );
}

export const KindName = ({ kind }: { kind: Kind }) => (
  <span className="with-mark">
    <LineMark kind={kind} />
    <span>{CONTRACT_TEXT[kind]}</span>
  </span>
);

export type Role = Repo['role'] | 'outside';

/** The same shape a repository has on the map. */
export function RoleMark({ role }: { role: Role }) {
  return (
    <svg className="mark-role" viewBox="0 0 16 16" aria-hidden="true">
      <rect
        className={`station station-${role}`}
        x="2"
        y="2"
        width="12"
        height="12"
        rx={role === 'service' ? 1 : 6}
      />
    </svg>
  );
}

export const RoleName = ({ role }: { role: Repo['role'] }) => (
  <span className="with-mark">
    <RoleMark role={role} />
    {ROLE_TEXT[role]}
  </span>
);

/** Road sign shapes: each result is told apart without colour. An outline means nobody has seen it happen yet. */
export function ResultMark({ effect, observed = true }: { effect: Effect; observed?: boolean }) {
  return (
    <svg
      className={`mark-result result-${effect}`}
      data-seen={observed}
      viewBox="0 0 20 20"
      aria-hidden="true"
    >
      {effect === 'broke' && (
        <>
          <path className="shape" d="M6.3 1h7.4L19 6.3v7.4L13.7 19H6.3L1 13.7V6.3z" />
          <path className="sign" d="M6.5 6.5l7 7m0-7l-7 7" />
        </>
      )}
      {effect === 'degraded' && (
        <>
          <path className="shape" d="M10 1.8L18.8 17.6H1.2z" />
          <path className="sign" d="M10 7v5m0 2.6v.1" />
        </>
      )}
      {effect === 'survived' && (
        <>
          <circle className="shape" cx="10" cy="10" r="9" />
          <path className="sign" d="M5.8 10.4l2.9 2.9 5.6-6" />
        </>
      )}
      {effect === 'unknown' && <circle className="shape" cx="10" cy="10" r="8" />}
    </svg>
  );
}

/** Sign and word together, always. */
export const Result = ({ effect, observed = true }: { effect: Effect; observed?: boolean }) => (
  <span className="result with-mark">
    <ResultMark effect={effect} observed={observed} />
    {observed ? SEEN[effect] : EXPECTED[effect]}
  </span>
);
