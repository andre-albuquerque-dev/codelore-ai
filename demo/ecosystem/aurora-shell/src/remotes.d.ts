declare module 'catalog/Showcase' {
  const Showcase: React.ComponentType<{ onSelect: (id: string) => void }>;
  export default Showcase;
}

declare module 'catalog/Product' {
  const Product: React.ComponentType<{ id: string }>;
  export default Product;
}

declare module 'cart/Badge' {
  const Badge: React.ComponentType;
  export default Badge;
}

declare module 'cart/Cart' {
  const Cart: React.ComponentType;
  export default Cart;
}

declare module 'account/Profile' {
  const Profile: React.ComponentType;
  export default Profile;
}
