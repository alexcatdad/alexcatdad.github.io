import { expect, test } from '@playwright/test';
import resume from '../src/content/resume/alex.json';

const publicProjects = resume.projects.flatMap(({ name, url }) => (url ? [{ name, url }] : []));

test.describe('Open Source Page', () => {
  test('shows each public résumé project with its repository link', async ({ page }) => {
    await page.goto('/open-source');
    await expect(page.getByRole('heading', { name: 'Open Source', exact: true })).toBeVisible();

    const cards = page.locator('[data-project-card]');
    await expect(cards).toHaveCount(publicProjects.length);

    for (const { name, url } of publicProjects) {
      const card = cards.filter({ has: page.getByRole('heading', { name, exact: true }) });
      await expect(card).toBeVisible();
      await expect(
        card.getByRole('link', { name: `View ${name} repository on GitHub` })
      ).toHaveAttribute('href', url);
    }

    await expect(page.getByRole('heading', { name: 'Paw', exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Catnap', exact: true })).toHaveCount(0);
    await expect(page.locator('a[href="https://github.com/alexcatdad/catnap"]')).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: 'View PR Nanny repository on GitHub' })
    ).toHaveAttribute('href', 'https://github.com/alexcatdad/pr-nanny');
  });

  test('can read project highlights on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/open-source');

    const scratchpad = resume.projects.find(({ name }) => name === 'Scratchpad');
    const card = page.locator('[data-project-card]').filter({
      has: page.getByRole('heading', { name: 'Scratchpad', exact: true }),
    });
    const details = card.locator('details');
    await expect(card.getByText(scratchpad?.description ?? '', { exact: true })).toBeVisible();
    await expect(details).not.toHaveAttribute('open');
    await details.getByText('Project highlights').click();
    await expect(
      details.getByText(scratchpad?.highlights?.[0] ?? '', { exact: true })
    ).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  });
});
