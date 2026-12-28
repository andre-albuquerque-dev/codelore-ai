import { Button, Notice, Price } from '@aurora/ui';
import { listProducts } from '../api/products';
import { addToCart } from '../events/addToCart';
import { useRequest } from './useRequest';

export default function Showcase({ onSelect }: { onSelect: (id: string) => void }) {
  const { state, retry } = useRequest(listProducts, 'products');

  if (state.status === 'loading') return <p>Loading products…</p>;

  if (state.status === 'error') {
    return (
      <Notice data-testid="showcase-error">
        Could not load the products. <Button onClick={retry}>Try again</Button>
      </Notice>
    );
  }

  if (state.data.length === 0) {
    return <Notice data-testid="showcase-empty">No products available right now.</Notice>;
  }

  return (
    <section className="grid" data-testid="showcase">
      {state.data.map((product) => (
        <article key={product.id} className="card">
          <h2>
            <a
              href={`/product/${product.id}`}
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
            Add to cart
          </Button>
        </article>
      ))}
    </section>
  );
}
