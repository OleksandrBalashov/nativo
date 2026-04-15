import { test, expect } from '@playwright/test';

// User Story: A new user tries to register, encounters validation errors,
// corrects them. An existing user logs in. A user resets their password.

test.describe('Registration flow with validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/register');
  });

  test('register page shows all required form fields', async ({ page }) => {
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('input[name="full_name"]')).toBeVisible();
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
    await expect(page.locator('input[name="confirmPassword"]')).toBeVisible();

    // Google OAuth button is available
    const googleButton = page.getByRole('button', { name: /Google/i });
    await expect(googleButton).toBeVisible();
  });

  test('short password is rejected (min 8 chars)', async ({ page }) => {
    await page.locator('input[name="full_name"]').fill('Test User');
    await page.locator('input[name="email"]').fill('test@example.com');

    // Fill country/city if present
    const countrySelect = page.locator('select[name="country"]');
    if ((await countrySelect.count()) > 0) {
      await countrySelect.selectOption({ index: 1 });
      await page.waitForTimeout(500);
    }
    const citySelect = page.locator('select[name="city"]');
    if ((await citySelect.count()) > 0) {
      await citySelect.selectOption({ index: 1 });
    }

    await page.locator('input[name="password"]').fill('Abc1');
    await page.locator('input[name="confirmPassword"]').fill('Abc1');

    await page.locator('#main-content button[type="submit"], main > div > div button[type="submit"]').first().click();

    const errorBanner = page.locator('[role="alert"]').first();
    await expect(errorBanner).toBeVisible();
    await expect(errorBanner).toContainText('8');
  });

  test('all-lowercase password is rejected (needs uppercase + digit)', async ({ page }) => {
    await page.locator('input[name="full_name"]').fill('Test User');
    await page.locator('input[name="email"]').fill('test@example.com');

    const countrySelect = page.locator('select[name="country"]');
    if ((await countrySelect.count()) > 0) {
      await countrySelect.selectOption({ index: 1 });
      await page.waitForTimeout(500);
    }
    const citySelect = page.locator('select[name="city"]');
    if ((await citySelect.count()) > 0) {
      await citySelect.selectOption({ index: 1 });
    }

    await page.locator('input[name="password"]').fill('abcdefgh');
    await page.locator('input[name="confirmPassword"]').fill('abcdefgh');

    await page.locator('#main-content button[type="submit"], main > div > div button[type="submit"]').first().click();

    const errorBanner = page.locator('[role="alert"]').first();
    await expect(errorBanner).toBeVisible();
  });

  test('mismatched passwords are rejected', async ({ page }) => {
    await page.locator('input[name="full_name"]').fill('Test User');
    await page.locator('input[name="email"]').fill('test@example.com');

    const countrySelect = page.locator('select[name="country"]');
    if ((await countrySelect.count()) > 0) {
      await countrySelect.selectOption({ index: 1 });
      await page.waitForTimeout(500);
    }
    const citySelect = page.locator('select[name="city"]');
    if ((await citySelect.count()) > 0) {
      await citySelect.selectOption({ index: 1 });
    }

    await page.locator('input[name="password"]').fill('StrongPass1');
    await page.locator('input[name="confirmPassword"]').fill('DifferentPass1');

    await page.locator('#main-content button[type="submit"], main > div > div button[type="submit"]').first().click();

    const errorBanner = page.locator('[role="alert"]').first();
    await expect(errorBanner).toBeVisible();
  });

  test('register page has link to login', async ({ page }) => {
    const loginLink = page.locator('a[href="/login"]').first();
    await expect(loginLink).toBeVisible();
    await loginLink.click();
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('Login flow with validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('login page shows email, password, submit and Google button', async ({ page }) => {
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('input[placeholder="your@email.com"]')).toBeVisible();
    await expect(page.locator('input[placeholder="••••••••"]')).toBeVisible();

    const submitButton = page.locator('#main-content button[type="submit"], main > div > div button[type="submit"]').first();
    await expect(submitButton).toBeVisible();
    await expect(submitButton).toBeEnabled();

    const googleButton = page.getByRole('button', { name: /Google/i });
    await expect(googleButton).toBeVisible();
  });

  test('submitting empty form triggers native validation', async ({ page }) => {
    const submitButton = page.locator('#main-content button[type="submit"], main > div > div button[type="submit"]').first();
    await submitButton.click();

    // Should stay on login page — browser blocks submit due to required fields
    await expect(page).toHaveURL(/\/login/);

    const emailInput = page.locator('input[placeholder="your@email.com"]');
    const isInvalid = await emailInput.evaluate(
      (el: HTMLInputElement) => !el.checkValidity(),
    );
    expect(isInvalid).toBe(true);
  });

  test('login page has links to register and forgot-password', async ({ page }) => {
    await expect(page.locator('a[href="/register"]').first()).toBeVisible();
    await expect(page.locator('a[href="/forgot-password"]')).toBeVisible();
  });

  test('navigating to register from login works', async ({ page }) => {
    await page.locator('a[href="/register"]').first().click();
    await expect(page).toHaveURL(/\/register/);
    await expect(page.locator('h1')).toBeVisible();
  });
});

test.describe('Password reset flow', () => {
  test('forgot-password page accepts email and shows submit', async ({ page }) => {
    await page.goto('/forgot-password');

    await expect(page.locator('h1')).toBeVisible();
    const emailInput = page.locator('input[placeholder="your@email.com"]');
    await expect(emailInput).toBeVisible();

    const submitButton = page.locator('#main-content button[type="submit"], main > div > div button[type="submit"]').first();
    await expect(submitButton).toBeVisible();

    // Has link back to login
    await expect(page.locator('a[href="/login"]').first()).toBeVisible();
  });

  test('reset-password page without token shows invalid-link', async ({ page }) => {
    await page.goto('/reset-password');

    // Wait for any loading spinner to disappear
    await page.waitForSelector('.animate-spin', { state: 'hidden', timeout: 10000 }).catch(() => {});

    // Should show a link to /forgot-password (try again)
    const forgotPasswordLink = page.locator('a[href="/forgot-password"]');
    await expect(forgotPasswordLink).toBeVisible({ timeout: 10000 });
  });
});

test.describe('Auth navigation flow from homepage', () => {
  test('clicking login in header navigates to /login', async ({ page }) => {
    await page.goto('/');

    const loginLink = page.locator('header a[href="/login"]').first();
    await expect(loginLink).toBeVisible();
    await loginLink.click();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('clicking register in header navigates to /register', async ({ page }) => {
    await page.goto('/');

    const registerLink = page.locator('header a[href="/register"]').first();
    await expect(registerLink).toBeVisible();
    await registerLink.click();

    await expect(page).toHaveURL(/\/register/);
    await expect(page.locator('h1')).toBeVisible();
  });
});
