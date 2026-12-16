import { expect, test } from '@playwright/test';

test('admin signs in, completes asset CRUD, and signs out at desktop and mobile widths', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/login');
  await page.getByLabel('Work email').fill('browser-lifecycle-admin@test.invalid');
  await page.getByLabel('Password', { exact: true }).fill('BrowserTest!234');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('heading', { name: /Browser Lifecycle Admin/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Browser Lifecycle Admin/ })).toBeVisible();

  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await expect(page.getByRole('link', { name: 'Asset Inventory' })).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/assets/new');
  await page.getByPlaceholder('MacBook Pro 14"').fill('E2E Lifecycle Laptop');
  await page.getByPlaceholder('Apple', { exact: true }).fill('Test Manufacturer');
  await page.getByRole('button', { name: 'Create Asset' }).click();
  await expect(page.getByRole('heading', { name: 'E2E Lifecycle Laptop' })).toBeVisible();

  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByPlaceholder('MacBook Pro 14"').fill('E2E Updated Laptop');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByRole('heading', { name: 'E2E Updated Laptop' })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/assets');
  await expect(page.getByText('E2E Updated Laptop')).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390);
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 768);
  await page.setViewportSize({ width: 1280, height: 900 });
  const updatedAssetRow = page.getByRole('row').filter({ hasText: 'E2E Updated Laptop' });
  page.once('dialog', (dialog) => dialog.accept());
  await updatedAssetRow.getByRole('button', { name: 'Delete' }).click();
  await expect(updatedAssetRow).toHaveCount(0);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to Asset Manager' })).toBeVisible();
});

test('asset-user is routed to its workspace and cannot open the asset inventory', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Work email').fill('browser-member@test.invalid');
  await page.getByLabel('Password', { exact: true }).fill('BrowserTest!234');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/my-assets$/);

  await page.goto('/assets');
  await expect(page).toHaveURL(/\/my-assets$/);
  await expect(page.getByRole('heading', { name: 'Browser Test Member' })).toBeVisible();
  await expect(page.getByText('Request an asset')).toBeVisible();
});
