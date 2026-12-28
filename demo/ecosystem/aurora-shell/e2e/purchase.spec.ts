import { expect, test } from '@playwright/test';

test.describe('purchase', () => {
  test('adds a product (cart:add) and places the order', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('add-p1').click();
    await expect(page.getByTestId('cart-badge')).toHaveText('1');

    await page.getByTestId('nav-cart').click();
    await page.getByTestId('checkout').click();
    await expect(page.getByTestId('order-confirmation')).toBeVisible();
  });
});
