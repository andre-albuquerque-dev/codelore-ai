import type { Journey } from '../../../src/model.ts';
import type { Effect } from '../../../src/impact.ts';
import { count } from '../../../src/text.ts';
import { atlas } from '../data.ts';
import { breakable } from '../markdown.ts';
import { formatRoute } from '../route.ts';
import { ResultMark } from '../ui/marks.tsx';
import { Empty, pageLink } from '../ui/parts.tsx';
import { Strip } from '../ui/strip.tsx';
import { isAddress, resultOf } from '../words.ts';

export function Screens() {
  return (
    <div className="column column-wide">
      <header>
        <h1>Telas</h1>
        <p className="lead">
          Cada tela atravessa vários repositórios. Aqui está o caminho de cada uma, da esquerda para a
          direita.
        </p>
      </header>
      {atlas.journeys.length ? (
        <ul className="screens">
          {atlas.journeys.map((journey) => (
            <li key={journey.id}>
              <Screen journey={journey} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty>
          Nenhuma tela foi encontrada no código. O CodeLore procura as rotas do React Router e do Next.js.
        </Empty>
      )}
    </div>
  );
}

const RESULTS: [Effect, string, string][] = [
  ['broke', 'quebrou', 'quebraram'],
  ['degraded', 'avisou', 'avisaram'],
  ['survived', 'resistiu', 'resistiram'],
];

function Screen({ journey }: { journey: Journey }) {
  const recipes = atlas.recipes.filter((recipe) => recipe.journeys.includes(journey.id));
  const seen = recipes.map(resultOf).filter((result) => result.observed);
  return (
    <>
      <div>
        <h2>
          <a href={pageLink(journey.page)}>{breakable(journey.title)}</a>
        </h2>
        {!isAddress(journey.title, journey.route) && journey.route !== '*' && <code>{journey.route}</code>}
        {recipes.length > 0 && (
          <p className="screen-results">
            <a href={formatRoute('laboratorio', '', { tela: journey.id })}>
              {count(recipes.length, 'defeito para simular', 'defeitos para simular')}
            </a>
            {RESULTS.map(([effect, one, many]) => {
              const total = seen.filter((result) => result.effect === effect).length;
              return (
                total > 0 && (
                  <span key={effect} className="with-mark">
                    <ResultMark effect={effect} />
                    {count(total, one, many)}
                  </span>
                )
              );
            })}
          </p>
        )}
      </div>
      <Strip journey={journey} />
    </>
  );
}
