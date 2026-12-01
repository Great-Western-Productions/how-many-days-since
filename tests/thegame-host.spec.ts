import { test, expect } from '@playwright/test';

const LONG = 'https://howmanydayssincemichiganhasbeatenohiostate.com';
const lab = { extraHTTPHeaders: { 'x-forwarded-host': 'therivalrylab.com' } };

test.describe('therivalrylab.com serves The Game under /thegame/', () => {
  test.use(lab);

  const pages = ['/', '/countdown/', '/preview/', '/record/', '/record/2024/', '/rivalry-lab/', '/teams/ohio-state/2024/', '/days-since-ohio-state-beat-michigan/', '/mo-carmen/'];

  for (const path of pages) {
    test(`/thegame${path} canonicalises to the long domain`, async ({ page }) => {
      const response = await page.goto(`/thegame${path}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${LONG}${path}`);
    });
  }

  test('internal page links stay under /thegame/', async ({ page }) => {
    await page.goto('/thegame/');
    const hrefs = await page.locator('nav.site-nav a').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    expect(hrefs).toContain('/thegame/');
    expect(hrefs).toContain('/thegame/record/');
    expect(hrefs.filter((href) => href?.startsWith('/') && !href.startsWith('/thegame/'))).toEqual([]);
  });

  test('adds the trailing slash without losing the prefix', async ({ request }) => {
    const response = await request.get('/thegame/record', { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers().location).toContain('/thegame/record/');
  });
});

test.describe('the long domain keeps The Game at the root', () => {
  test('root links are unprefixed and the canonical is the root', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${LONG}/`);
    const hrefs = await page.locator('nav.site-nav a').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
    expect(hrefs).toContain('/record/');
    expect(hrefs.some((href) => href?.startsWith('/thegame'))).toBe(false);
  });
});
