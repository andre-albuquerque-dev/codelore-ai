const formatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatPrice(value: number): string {
  return formatter.format(value);
}

export function Price({ value }: { value: number }) {
  return <strong>{formatPrice(value)}</strong>;
}
