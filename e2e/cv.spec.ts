import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import resume from '../src/content/resume/alex.json';
import release from '../src/content/resume/release.json';

const languagePreference = resume.custom.workPreferences.programmingLanguages;

test.describe('Work Page', () => {
  test('shows resume content', async ({ page }) => {
    await page.goto('/work');
    await expect(page.getByRole('heading', { name: 'Alex Alexandrescu' })).toBeVisible();
    await expect(page.getByRole('paragraph').filter({ hasText: languagePreference })).toBeVisible();
    await expect(page.getByText(resume.basics.label, { exact: true })).toBeVisible();
    await expect(
      page.getByLabel('Experience timeline').getByRole('heading', { level: 3 })
    ).toHaveCount(resume.work.length);
    await expect(page.getByRole('link', { name: 'Download JSON' })).toHaveAttribute(
      'href',
      `https://github.com/alexcatdad/alexcatdad/releases/download/${release.tag}/resume.json`
    );
    await expect(page.getByText(/Open to work|Unavailable for new work/)).toHaveCount(0);
    await expect(
      page.getByText(resume.custom.workPreferences.contact, { exact: true })
    ).toBeVisible();
    await page.getByText('How I work', { exact: true }).click();
    await expect(
      page.getByText(resume.custom.workPreferences.location, { exact: true })
    ).toBeVisible();
  });

  test('copies the entire tagged profile without a download', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-write', 'clipboard-read']);
    await page.goto('/');
    await page.getByRole('link', { name: 'Ask your AI assistant about me', exact: true }).click();
    await expect(page.getByRole('link', { name: 'View JSON on GitHub' })).toHaveAttribute(
      'href',
      `https://github.com/alexcatdad/alexcatdad/blob/${release.tag}/resume.json`
    );
    await page.getByRole('button', { name: 'Copy AI prompt' }).click();
    await expect(page.getByText(/Copied the prompt/)).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain('No download is needed');
    expect(copied.split(languagePreference)).toHaveLength(2);
    expect(copied).not.toContain('attached resume.json');
    const raw = readFileSync('src/content/resume/alex.json', 'utf8');
    expect(copied.endsWith(`<profile>\n${raw.trim()}\n</profile>\n`)).toBeTruthy();
  });

  test('offers manual copying when clipboard access fails on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'clipboard', { value: undefined })
    );
    await page.goto('/work');
    await page.getByRole('button', { name: 'Copy AI prompt' }).click();
    const field = page.getByRole('textbox', { name: 'Prompt and complete JSON résumé' });
    await expect(field).toBeVisible();
    expect(
      await field.evaluate(
        (el: HTMLTextAreaElement) => el.selectionEnd - el.selectionStart === el.value.length
      )
    ).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  });

  test('role-specific Markdown and print agree with the timeline', async ({ page }) => {
    await page.goto('/work?role=ai-engineer');
    await expect(page.getByText('Clear filter (AI engineering)')).toBeVisible();
    const timeline = page.getByLabel('Experience timeline');
    await expect(timeline.getByText('Asource', { exact: true })).toBeVisible();
    await expect(timeline.getByText('RCKT', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Print / Save as PDF' })).toHaveAttribute(
      'href',
      '/work/print?role=ai-engineer'
    );
    const downloading = page.waitForEvent('download');
    await page.getByText('Download Markdown').click();
    const markdown = readFileSync(await (await downloading).path(), 'utf8');
    await expect(timeline.getByText('Started Dec 2025', { exact: true })).toBeVisible();
    expect(markdown).toContain('*Started Dec 2025*');
    expect(markdown).not.toMatch(/scheduled end|Dec 2025 — Present/i);
    expect(markdown).toContain('https://github.com/alexcatdad/scratchpad');
    expect(markdown).not.toContain('RCKT');
    expect(markdown).toMatch(languagePreference);
    await page.goto('/work/print?preview&role=ai-engineer');
    await expect(page.locator('#cv-document')).toContainText(languagePreference, {
      useInnerText: true,
    });
    await expect(page.locator('#cv-document')).toContainText('Started Dec 2025', {
      useInnerText: true,
    });
    await expect(page.locator('#cv-document')).toContainText('Asource', { useInnerText: true });
    await expect(page.locator('#cv-document')).not.toContainText('RCKT', { useInnerText: true });
  });

  test('tab navigation switches sections', async ({ page }) => {
    await page.goto('/work');

    // Wait for React island to hydrate
    await page.waitForSelector('button:has-text("Experience")');

    // Click Experience tab
    await page.click('button:has-text("Experience")');
    await expect(page.locator('[data-resume-section="experience"]')).toBeVisible();

    // Click Skills tab
    await page.click('button:has-text("Skills")');
    await expect(page.locator('[data-resume-section="skills"]')).toBeVisible();
  });

  test('shows PDF and Markdown actions without a menu', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/work');
    await expect(page.getByRole('link', { name: 'Print / Save as PDF' })).toHaveAttribute(
      'href',
      '/work/print'
    );
    await expect(page.getByRole('button', { name: 'Download Markdown' })).toBeVisible();
    await expect(page.getByText('Independent consulting', { exact: true })).toBeVisible();
    await expect(page.getByText(/Present . Present/)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('role filtering via query param', async ({ page }) => {
    await page.goto('/work?role=ic-senior');
    await expect(page.getByRole('heading', { name: 'Alex Alexandrescu' })).toBeVisible();
  });

  test('legacy /cv route redirects to /work', async ({ page }) => {
    await page.goto('/cv');
    await expect(page).toHaveURL('/work');
  });

  test('print page renders resume content', async ({ page }) => {
    // Block print dialog from firing
    await page.addInitScript(() => {
      window.print = () => {};
    });
    await page.goto('/work/print');
    await expect(page.getByRole('heading', { name: 'Alex Alexandrescu' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Foundation' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Open Source' })).toBeVisible();
    await expect(page.locator('.print-project a')).toHaveCount(
      resume.projects.filter((project) => project.url).length
    );
  });
});
