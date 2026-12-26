import { expect, test } from '@playwright/test';

test.describe('compra', () => {
  test('adiciona um produto (cart:add) e finaliza o pedido', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('add-p1').click();
    await expect(page.getByTestId('cart-badge')).toHaveText('1');

    await page.getByTestId('nav-cart').click();
    await page.getByTestId('checkout').click();
    await expect(page.getByTestId('order-confirmation')).toBeVisible();
  });
});
