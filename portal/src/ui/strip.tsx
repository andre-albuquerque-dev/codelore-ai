import { useMemo } from 'react';
import type { Journey } from '../../../src/model.ts';
import { contracts, repos, titleOf } from '../data.ts';
import { useSize } from '../map/canvas.tsx';
import { fitScale, LEGIBLE } from '../map/frame.ts';
import { layoutMap } from '../map/layout.ts';
import { Network } from '../map/network.tsx';
import { links } from '../map/product.ts';
import { VERB } from '../words.ts';
import { Scroll } from './parts.tsx';

const ALL = new Set<never>();

/** The way of one screen, small enough to compare one with the other. */
export function Strip({ journey }: { journey: Journey }) {
  return journey.repos.length < 2 ? (
    <p className="quiet">Stays inside one repository: {titleOf(journey.repos[0] ?? '')}.</p>
  ) : (
    <Drawing journey={journey} />
  );
}

function Drawing({ journey }: { journey: Journey }) {
  const [area, size] = useSize<HTMLDivElement>();
  const layout = useMemo(() => {
    const own = new Set(journey.contracts);
    return layoutMap(
      journey.repos.map((id) => ({ id, title: titleOf(id), role: repos.get(id)?.role ?? 'other' })),
      links.filter((link) => own.has(link.contract)),
    );
  }, [journey]);
  const path = journey.contracts.flatMap((id) => {
    const contract = contracts.get(id);
    if (!contract) return [];
    const provider = contract.to ? titleOf(contract.to) : 'outside this analysis';
    const link = contract.kind === 'event' || contract.kind === 'storage' ? 'to' : 'from';
    return `${titleOf(contract.from)} ${VERB[contract.kind].toLowerCase()} ${contract.name}, ${link} ${provider}`;
  });
  return (
    <Scroll label={`Path of ${journey.title}`}>
      <div ref={area}>
        {size.width > 0 && (
          <Network
            layout={layout}
            scale={Math.max(LEGIBLE, fitScale(layout, { width: size.width, height: Infinity }, 1))}
            hidden={ALL}
            label={`Path of ${journey.title}: ${path.join('; ')}.`}
          />
        )}
      </div>
    </Scroll>
  );
}
