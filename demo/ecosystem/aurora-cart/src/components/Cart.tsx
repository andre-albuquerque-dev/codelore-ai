import { useState } from 'react';
import { Button, Notice, Price } from '@aurora/ui';
import { createOrder } from '../api/orders';
import { clearCart, useCart } from '../store/cartStore';
import { totalPrice } from '../store/items';

export default function Cart() {
  const items = useCart();
  const [sending, setSending] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  async function checkout() {
    setSending(true);
    const order = await createOrder(items);
    setConfirmation(order.code.toUpperCase());
    clearCart();
    setSending(false);
  }

  if (confirmation) {
    return <Notice data-testid="order-confirmation">Pedido {confirmation} confirmado. Obrigado!</Notice>;
  }

  if (items.length === 0) return <Notice data-testid="cart-empty">Seu carrinho está vazio.</Notice>;

  return (
    <section className="card" data-testid="cart">
      <h1>Carrinho</h1>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            {item.quantity} × {item.name} — <Price value={item.price * item.quantity} />
          </li>
        ))}
      </ul>
      <p>
        Total: <Price value={totalPrice(items)} />
      </p>
      <Button data-testid="checkout" disabled={sending} onClick={checkout}>
        {sending ? 'Enviando pedido…' : 'Finalizar pedido'}
      </Button>{' '}
      <Button data-testid="clear-cart" disabled={sending} onClick={clearCart}>
        Esvaziar
      </Button>
    </section>
  );
}
