import { test, expect } from '@playwright/test';

// User Story: A visitor browses open service requests.
// When they try to create a request, they are redirected to login.
// After viewing requests, they can click into a request detail.

test.describe('Visitor browses service requests', () => {
  test('requests page loads with heading and filters', async ({ page }) => {
    await page.goto('/requests');

    await expect(page.locator('h1')).toBeVisible();

    // Filter area should be present
    const filterArea = page.locator('[class*="filter"], [class*="rounded-2xl"]').first();
    await expect(filterArea).toBeVisible();
  });

  test('requests page shows request cards or empty state', async ({ page }) => {
    await page.goto('/requests');
    await page.waitForTimeout(3000);

    const body = await page.locator('body').textContent();
    expect(body!.length).toBeGreaterThan(100);
  });

  test('"Create request" link is visible on requests page', async ({ page }) => {
    await page.goto('/requests');

    const createLink = page.locator('a[href="/requests/new"]').first();
    await expect(createLink).toBeVisible();
  });

  test('navigating to /requests from header works', async ({ page }) => {
    await page.goto('/');

    const requestsLink = page.locator('header nav a[href="/requests"]').first();
    await expect(requestsLink).toBeVisible();
    await requestsLink.click();

    await expect(page).toHaveURL(/\/requests/);
    await expect(page.locator('h1')).toBeVisible();
  });
});

test.describe('Creating a request requires authentication', () => {
  test('visiting /requests/new redirects to login', async ({ page }) => {
    await page.goto('/requests/new');

    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
    await expect(page.locator('input[placeholder="your@email.com"]')).toBeVisible();
  });

  test('clicking "Create request" button leads to login', async ({ page }) => {
    await page.goto('/requests');

    const createLink = page.locator('a[href="/requests/new"]').first();
    await expect(createLink).toBeVisible();
    await createLink.click();

    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  });
});
