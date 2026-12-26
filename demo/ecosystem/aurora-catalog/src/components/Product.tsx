import { Button, Notice, Price } from '@aurora/ui';
import { getProduct } from '../api/products';
import { addToCart } from '../events/addToCart';
import { useRequest } from './useRequest';

export default function Product({ id }: { id: string }) {
  const { state, retry } = useRequest(() => getProduct(id), id);

  if (state.status === 'loading') return <p>Carregando produto…</p>;

  if (state.status === 'error') {
    return (
      <Notice data-testid="product-error">
        Não foi possível carregar este produto. <Button onClick={retry}>Tentar de novo</Button>
      </Notice>
    );
  }

  const product = state.data;
  return (
    <article className="card" data-testid="product">
      <h1>{product.name}</h1>
      <p>{product.description}</p>
      <p>
        <Price value={product.price} />
      </p>
      <Button data-testid={`add-${product.id}`} onClick={() => addToCart(product)}>
        Adicionar ao carrinho
      </Button>
    </article>
  );
}
