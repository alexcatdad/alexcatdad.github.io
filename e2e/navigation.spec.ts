import { expect, test } from '@playwright/test';

test.describe('Navigation', () => {
  test('home page loads with correct content', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
  });

  test('nav links navigate to all pages', async ({ page }) => {
    await page.goto('/');

    await page.click('a[href="/work"]');
    await expect(page).toHaveURL('/work');

    await page.click('a[href="/open-source"]');
    await expect(page).toHaveURL('/open-source');

    await page.click('a[href="/stats"]');
    await expect(page).toHaveURL('/stats');

    await page.click('a[href="/bored"]');
    await expect(page).toHaveURL('/bored');

    // /bored hides the site nav (immersive game UI), use its exit link
    await page.click('a[href="/"]');
    await expect(page).toHaveURL('/');
  });

  test('mobile viewport: hamburger menu works', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    // Desktop nav should be hidden
    const desktopNav = page.locator('nav .hidden.lg\\:flex').first();
    await expect(desktopNav).not.toBeVisible();

    // Hamburger button should be visible
    const menuBtn = page.locator('#mobile-menu-btn');
    await expect(menuBtn).toBeVisible();

    // Click to open mobile menu
    await menuBtn.click();
    const mobileMenu = page.locator('#mobile-menu');
    await expect(mobileMenu).toBeVisible();

    // Click a link in mobile menu
    await page.click('#mobile-menu a[href="/work"]');
    await expect(page).toHaveURL('/work');
  });
});

test('canonical and social URLs use the production domain', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  for (const path of [
    '/',
    '/work/',
    '/cv/',
    '/work/print/',
    '/stats/',
    '/open-source/',
    '/bored/',
  ]) {
    await page.goto(`${path}?source=test#section`, { waitUntil: 'domcontentloaded' });
    const target = ['/cv/', '/work/print/'].includes(path) ? '/work/' : path;
    const url = `https://escu.dev${target}`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', url);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      await page.title()
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  }
  await page.close();
});
