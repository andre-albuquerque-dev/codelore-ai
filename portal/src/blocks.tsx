import type { Contract } from '../../src/model.ts';
import { CONTRACT_TEXT, type resolveBlock } from '../../src/pages/blocks.ts';
import { JourneyRoute } from './journey.tsx';
import { useSize } from './map/canvas.tsx';
import { Network } from './map/network.tsx';
import { lowMapFor } from './map/product.ts';
import { renderInline, type Handlers } from './markdown.ts';
import { go, withQuery } from './location.ts';
import { formatRoute } from './route.ts';
import { FindingList, RecipeList } from './ui/drawer.tsx';
import { KindName } from './ui/marks.tsx';
import { Empty, Scroll, useChunks } from './ui/parts.tsx';
import { QuestionList } from './ui/question.tsx';

type Block = NonNullable<ReturnType<typeof resolveBlock>>;

const NOTHING = new Set<Contract['kind']>();
const KIND_OF = new Map(
  Object.entries(CONTRACT_TEXT).map(([kind, text]) => [text, kind as Contract['kind']]),
);

/** What a line such as `{{commands aurora-cart}}` becomes in the middle of a page. */
export function PageBlock({ block, handlers }: { block: Block; handlers: Handlers }) {
  switch (block.type) {
    case 'table':
      return <Table {...block} handlers={handlers} />;
    case 'map':
      return <SmallMap />;
    case 'journey':
      return <JourneyRoute journey={block.journey} />;
    case 'recipes':
      return block.recipes.length ? <RecipeList recipes={block.recipes} /> : <Nothing />;
    case 'findings':
      return block.findings.length ? <FindingList findings={block.findings} /> : <Nothing />;
    case 'questions':
      return block.questions.length ? <QuestionList questions={block.questions} /> : <Nothing />;
  }
}

const Nothing = () => <Empty>Nada foi encontrado no código para mostrar aqui.</Empty>;

function Table({ columns, rows, handlers }: { columns: string[]; rows: string[][]; handlers: Handlers }) {
  const [shown, more] = useChunks(rows, 60);
  if (!rows.length) return <Nothing />;
  return (
    <>
      <Scroll label={`Tabela: ${columns.join(', ')}`}>
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => {
                  const kind = columns[j] === 'Tipo' ? KIND_OF.get(cell) : undefined;
                  return <td key={j}>{kind ? <KindName kind={kind} /> : renderInline(cell, handlers)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
      {more}
    </>
  );
}

function SmallMap() {
  const [area, size] = useSize<HTMLDivElement>();
  return (
    <figure className="small-map">
      <div ref={area} className="scroll">
        {size.width > 0 && (
          <Network
            {...lowMapFor(size.width)}
            hidden={NOTHING}
            label="Mapa dos repositórios"
            onOpen={(id) => go(withQuery({ repo: id, fato: undefined, problema: undefined }))}
          />
        )}
      </div>
      <figcaption>
        <a href={formatRoute('mapa')}>Abrir o mapa completo</a>
      </figcaption>
    </figure>
  );
}
