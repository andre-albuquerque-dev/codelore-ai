import { useCart } from '../store/cartStore';
import { countItems } from '../store/items';

export default function Badge() {
  const items = useCart();
  return <span data-testid="cart-badge">{countItems(items)}</span>;
}
