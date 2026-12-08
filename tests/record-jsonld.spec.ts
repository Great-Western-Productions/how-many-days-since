import { test, expect, type Page } from '@playwright/test';

const SITE = 'https://howmanydayssincemichiganhasbeatenohiostate.com';

/** The SportsEvent block on a record page, parsed from its JSON-LD scripts. */
async function sportsEvent(page: Page, year: number) {
  await page.goto(`/record/${year}/`);
  const blocks = await page.locator('script[type="application/ld+json"]').evaluateAll((nodes) => nodes.map((node) => JSON.parse(node.textContent ?? '')));
  const events = blocks.filter((block) => block['@type'] === 'SportsEvent');
  expect(events).toHaveLength(1);
  return events[0];
}

test('1965 is a football game in Ann Arbor with Michigan at home', async ({ page }) => {
  const event = await sportsEvent(page, 1965);
  expect(event).toMatchObject({
    '@context': 'https://schema.org',
    name: 'Ohio State vs. Michigan, 1965',
    url: `${SITE}/record/1965/`,
    sport: 'Football',
    startDate: '1965-11-20',
    location: { '@type': 'Place', name: 'Ann Arbor' },
    homeTeam: { '@type': 'SportsTeam', name: 'Michigan' },
    awayTeam: { '@type': 'SportsTeam', name: 'Ohio State' },
  });
  await expect(page.getByTestId('game-facts')).toContainText('Ann Arbor');
});

test('1973, a tie, still names both teams and a full date', async ({ page }) => {
  const event = await sportsEvent(page, 1973);
  expect(event.startDate).toBe('1973-11-24');
  expect(event.homeTeam.name).toBe('Michigan');
  expect(event.awayTeam.name).toBe('Ohio State');
});

test('2026 puts Ohio State at home in Columbus', async ({ page }) => {
  const event = await sportsEvent(page, 2026);
  expect(event.startDate).toBe('2026-11-28');
  expect(event.location.name).toBe('Columbus');
  expect(event.homeTeam.name).toBe('Ohio State');
});

test('the generic WebPage block stays alongside the event', async ({ page }) => {
  await page.goto('/record/1965/');
  const types = await page.locator('script[type="application/ld+json"]').evaluateAll((nodes) => nodes.map((node) => JSON.parse(node.textContent ?? '')['@type']));
  expect(types).toEqual(['WebPage', 'SportsEvent']);
});

for (const [year, start] of [[1984, '1984-11-17'], [2006, '2006-11-18'], [2026, '2026-11-28']] as const) {
  test(`${year} carries endDate, image and eventStatus`, async ({ page }) => {
    const event = await sportsEvent(page, year);
    expect(event.startDate).toBe(start);
    expect(event.endDate).toBe(start);
    expect(event.image).toBe(`${SITE}/og/record/${year}.png`);
    expect(event.eventStatus).toBe('https://schema.org/EventScheduled');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', event.image);
  });
}
