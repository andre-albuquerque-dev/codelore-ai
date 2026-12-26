import { Button, Notice, Price } from '@aurora/ui';
import { listProducts } from '../api/products';
import { addToCart } from '../events/addToCart';
import { useRequest } from './useRequest';

export default function Showcase({ onSelect }: { onSelect: (id: string) => void }) {
  const { state, retry } = useRequest(listProducts, 'products');

  if (state.status === 'loading') return <p>Carregando produtos…</p>;

  if (state.status === 'error') {
    return (
      <Notice data-testid="showcase-error">
        Não foi possível carregar os produtos. <Button onClick={retry}>Tentar de novo</Button>
      </Notice>
    );
  }

  if (state.data.length === 0) {
    return <Notice data-testid="showcase-empty">Nenhum produto disponível por enquanto.</Notice>;
  }

  return (
    <section className="grid" data-testid="showcase">
      {state.data.map((product) => (
        <article key={product.id} className="card">
          <h2>
            <a
              href={`/produto/${product.id}`}
              data-testid={`open-${product.id}`}
              onClick={(event) => {
                event.preventDefault();
                onSelect(product.id);
              }}
            >
              {product.name}
            </a>
          </h2>
          <p>
            <Price value={product.price} />
          </p>
          <Button data-testid={`add-${product.id}`} onClick={() => addToCart(product)}>
            Adicionar ao carrinho
          </Button>
        </article>
      ))}
    </section>
  );
}
