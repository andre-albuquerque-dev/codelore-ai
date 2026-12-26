import { Price } from '@aurora/ui';
import { useCart } from '../store/cartStore';
import { countItems, totalPrice } from '../store/items';

/** Old side panel summary, kept from the first version of the checkout. */
export default function LegacySummary() {
  const items = useCart();
  return (
    <aside data-testid="legacy-summary">
      {countItems(items)} itens — <Price value={totalPrice(items)} />
    </aside>
  );
}
