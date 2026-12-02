import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const games = JSON.parse(readFileSync(new URL('../src/data/rivalry-games.json', import.meta.url), 'utf8')) as Array<{ year: number; winner: string }>;
const tiedYears = games.filter((game) => game.winner === 'Tie').map((game) => game.year);
const snapshot = JSON.parse(readFileSync(new URL('../src/data/rivalry-lab-snapshot.json', import.meta.url), 'utf8')) as { ratings: { teamSeasons: Array<{ teamId: string; season: number }> } };
const capturedEvents = (page: any) => page.evaluate(() => JSON.parse(sessionStorage.getItem('analytics-events') ?? '[]'));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    type AnalyticsWindow = Window & { analyticsEvents: unknown[]; gtag: (...args: unknown[]) => void };
    const analyticsWindow = window as unknown as AnalyticsWindow;
    analyticsWindow.analyticsEvents = JSON.parse(sessionStorage.getItem('analytics-events') ?? '[]');
    analyticsWindow.gtag = (...args: unknown[]) => {
      analyticsWindow.analyticsEvents.push(args);
      sessionStorage.setItem('analytics-events', JSON.stringify(analyticsWindow.analyticsEvents));
    };
  });
});

test.describe('Record', () => {
  test('links Every Meeting to the internal game and covered team-season archives', async ({ page }) => {
    await page.goto('/record/');

    const meeting = page.locator('[data-game^="2025"]');
    await expect(meeting.getByRole('link', { name: /Ohio State/ })).toHaveAttribute(
      'href',
      '/teams/ohio-state/2025/'
    );
    await expect(meeting.getByRole('link', { name: /Michigan/ })).toHaveAttribute(
      'href',
      '/teams/michigan/2025/'
    );
    await expect(meeting.getByRole('link', { name: '27-9' })).toHaveAttribute(
      'href',
      '/record/2025/'
    );
  });

  test('tracks internal archive and season opens', async ({ page }) => {
    await page.goto('/record/');
    const meeting = page.locator('[data-game^="2025"]');
    await meeting.getByRole('link', { name: '27-9' }).click();
    await expect.poll(() => capturedEvents(page)).toContainEqual(['event', 'record_game_opened', { game_year: 2025 }]);

    await page.goBack();
    await meeting.getByRole('link', { name: /Ohio State/ }).click();
    await expect.poll(() => capturedEvents(page)).toContainEqual(['event', 'team_season_opened', { team: 'ohio-state', season: 2025 }]);
  });

  test('renders a covered game with its archival facts, internal team links, and adjacent meetings', async ({ page }) => {
    await page.goto('/record/2025/');

    await expect(page).toHaveTitle(/2025 Ohio State vs Michigan/i);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://howmanydayssincemichiganhasbeatenohiostate.com/record/2025/'
    );
    await expect(page.getByTestId('game-score')).toContainText('OHIO STATE 27');
    await expect(page.getByTestId('game-score')).toContainText('9 MICHIGAN');
    await expect(page.getByTestId('game-facts')).toContainText('Nov 29, 2025');
    await expect(page.getByTestId('game-facts')).toContainText('Ann Arbor');
    await expect(page.getByRole('link', { name: 'Ohio State 2025 season' })).toHaveAttribute('href', '/teams/ohio-state/2025/');
    await expect(page.getByRole('link', { name: 'Michigan 2025 season' })).toHaveAttribute('href', '/teams/michigan/2025/');
    await expect(page.getByRole('link', { name: /CFBD advanced box score/i })).toHaveAttribute('href', /collegefootballdata\.com\/boxscore\//);
    await expect(page.getByRole('link', { name: /previous meeting: 2024/i })).toHaveAttribute('href', '/record/2024/');
    await expect(page.getByRole('link', { name: /next meeting: 2026/i })).toHaveAttribute('href', '/record/2026/');
  });

  test('prints the year in the Date fact and leaves the hero line as it was', async ({ page }) => {
    await page.goto('/record/1965/');

    await expect(page.getByTestId('game-facts').locator('div', { has: page.getByText('Date', { exact: true }) }).locator('dd')).toHaveText('Nov 20, 1965');
    await expect(page.locator('.game-hero small')).toContainText('Nov 20 · Ann Arbor');
    await expect(page.locator('.game-hero small')).not.toContainText('1965');
  });

  test('renders the 2026 meeting from the record', async ({ page }) => {
    await page.goto('/record/2026/');

    await expect(page).toHaveTitle(/2026 Ohio State vs Michigan/i);
    await expect(page.getByTestId('game-facts')).toContainText('Nov 28, 2026');
    await expect(page.getByTestId('game-facts')).toContainText('Columbus');
    await expect(page.getByRole('link', { name: /previous meeting: 2025/i })).toHaveAttribute('href', '/record/2025/');
    expect((await page.request.get('/og/record/2026.png')).status()).toBe(200);
  });

  test('colors every tied meeting in neutral ink instead of a team palette', async ({ page }) => {
    expect(tiedYears).toEqual([1992, 1973, 1949, 1941, 1910, 1900]);

    for (const year of tiedYears) {
      await page.goto(`/record/${year}`);

      const hero = page.getByTestId('game-score');
      await expect(hero.locator('span')).toHaveText(['TIE', 'TIE']);
      await expect(hero.locator('.osu, .mich')).toHaveCount(0);
      await expect(hero.locator('.tie')).toHaveCount(2);
      await expect(hero.locator('.tie').first()).toHaveCSS('color', 'rgb(17, 17, 17)');
      await expect(hero.locator('.tie').last()).toHaveCSS('color', 'rgb(17, 17, 17)');
    }
  });

  test('shows the Team Seasons and Advanced Boxscore panels on a year with snapshot data', async ({ page }) => {
    await page.goto('/record/2018/');

    await expect(page.getByRole('heading', { name: 'TEAM SEASONS' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'ADVANCED BOXSCORE' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'CFBD ADVANCED BOX SCORE' })).toBeVisible();
  });

  test('omits the Team Seasons and Advanced Boxscore panels on a year the snapshot lacks', async ({ page }) => {
    await page.goto('/record/1965/');

    await expect(page.getByTestId('game-facts')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'TEAM SEASONS' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'ADVANCED BOXSCORE' })).toHaveCount(0);
    await expect(page.getByText('is not in the public snapshot')).toHaveCount(0);
    await expect(page.getByText('is not included in the public snapshot')).toHaveCount(0);
  });

  test('names both teams on a tied meeting outside the hero', async ({ page }) => {
    const summary = 'The 1992 Ohio State-Michigan rivalry meeting: Ohio State 13, Michigan 13 (tie).';
    await page.goto('/record/1992/');

    await expect(page).toHaveTitle('1992 Ohio State vs Michigan | Ohio State-Michigan');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', summary);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', summary);

    await expect(page.getByTestId('game-facts')).toContainText('Ohio State rank');
    await expect(page.getByTestId('game-facts')).toContainText('Michigan rank');
    await expect(page.getByTestId('game-facts')).not.toContainText('Tie rank');

    await expect(page.getByRole('link', { name: 'Ohio State 1992 season' })).toHaveAttribute('href', '/teams/ohio-state/1992/');
    await expect(page.getByRole('link', { name: 'Michigan 1992 season' })).toHaveAttribute('href', '/teams/michigan/1992/');
    await expect(page.getByRole('link', { name: /Tie 1992 season/ })).toHaveCount(0);
  });

  test('tracks each side of a tied meeting under its own team', async ({ page }) => {
    await page.goto('/record/1992/');
    await page.getByRole('link', { name: 'Ohio State 1992 season' }).click();
    await expect.poll(() => capturedEvents(page)).toContainEqual(['event', 'team_season_opened', { team: 'ohio-state', season: 1992 }]);

    await page.goBack();
    await page.getByRole('link', { name: 'Michigan 1992 season' }).click();
    await expect.poll(() => capturedEvents(page)).toContainEqual(['event', 'team_season_opened', { team: 'michigan', season: 1992 }]);
  });

  test('names both teams in the facts and links of every tied meeting', async ({ page }) => {
    for (const year of tiedYears) {
      await page.goto(`/record/${year}`);

      await expect(page.getByTestId('game-facts')).toContainText('Ohio State rank');
      await expect(page.getByTestId('game-facts')).toContainText('Michigan rank');
      // Covered seasons link and name the team; years before the snapshot carry no panel.
      if (year >= 1970) {
        await expect(page.getByTestId('team-seasons')).toContainText(`Ohio State ${year} season`);
        await expect(page.getByTestId('team-seasons')).toContainText(`Michigan ${year} season`);
        await expect(page.getByTestId('team-seasons')).not.toContainText('Tie');
      } else {
        await expect(page.getByTestId('team-seasons')).toHaveCount(0);
      }
    }
  });

  test('tracks an external CFBD boxscore when one is available', async ({ page }) => {
    await page.goto('/record/2025/');
    await page.getByRole('link', { name: /CFBD advanced box score/i }).click();

    await expect.poll(() => capturedEvents(page)).toContainEqual(['event', 'cfbd_boxscore_opened', { game_year: 2025 }]);
  });

  test('renders every snapshot team-season with its available profile and canonical URL', async ({ page }) => {
    await page.goto('/teams/ohio-state/2025/');

    await expect(page).toHaveTitle(/2025 Ohio State Season/i);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://howmanydayssincemichiganhasbeatenohiostate.com/teams/ohio-state/2025/'
    );
    await expect(page.getByTestId('season-record')).toContainText('12-2');
    await expect(page.getByTestId('season-profile')).toContainText('OBSERVED');
    await expect(page.getByRole('link', { name: /2025 rivalry meeting/i })).toHaveAttribute('href', '/record/2025/');
  });

  test('carries the drought the result ended and the one the loser was serving', async ({ page }) => {
    await page.goto('/record/2025/');
    await expect(page.getByTestId('drought-context')).toContainText('2,191 DAYS');
    await expect(page.getByTestId('drought-context')).toContainText('364 DAYS SINCE THEIR PRIOR WIN');
  });

  test('resets no drought on a tied meeting', async ({ page }) => {
    for (const year of tiedYears) {
      await page.goto(`/record/${year}`);
      await expect(page.getByTestId('drought-context')).toContainText('A tie resets nothing');
    }
  });

  test('sets both season lines beside each other on a covered meeting', async ({ page }) => {
    await page.goto('/record/2025/');
    const lines = page.getByTestId('season-lines');
    const totals = lines.locator('.season-table-wrap:not(.season-table-advanced)');

    await expect(totals.getByRole('columnheader', { name: 'OHIO STATE' })).toBeVisible();
    await expect(totals.getByRole('columnheader', { name: 'MICHIGAN' })).toBeVisible();
    await expect(lines.getByRole('row', { name: /^Record/ })).toContainText('12-2');
    await expect(lines.getByRole('row', { name: /^Record/ })).toContainText('9-4');
    await expect(lines.getByRole('row', { name: /^Coach/ })).toContainText('Ryan Day');
    // Per-game averages arrive as raw quotients and none of them print unrounded.
    await expect(lines).toContainText('33.4 PPG');
    await expect(lines).not.toContainText(/\d\.\d{4}/);
  });

  test('names its own columns on the separately scrolling box-score table', async ({ page }) => {
    await page.goto('/record/2025/');
    const advanced = page.locator('.season-table-advanced');

    await expect(advanced.getByRole('columnheader', { name: 'OHIO STATE' })).toBeVisible();
    await expect(advanced.getByRole('columnheader', { name: 'MICHIGAN' })).toBeVisible();
    await expect(advanced.getByRole('row', { name: /^Yards per play/ })).toContainText('6.74');
  });

  test('reads the held-out model run in the same order the page names the sides', async ({ page }) => {
    await page.goto('/record/2011/');
    const model = page.getByTestId('model-retrodiction');

    await expect(model).toContainText('MICHIGAN 27.5');
    await expect(model).toContainText('OHIO STATE 25.2');
    await expect(model).toContainText('Michigan 54.3%');
    await expect(model).toContainText('CORRECT WINNER');
  });

  test('declines to score the model on a drawn meeting', async ({ page }) => {
    await page.goto('/record/1992/');
    await expect(page.getByTestId('model-retrodiction')).toContainText('NO WINNER TO CALL');
  });

  test('leaves the snapshot blocks off a meeting the model never rated', async ({ page }) => {
    await page.goto('/record/1897/');

    await expect(page.getByTestId('drought-context')).toBeVisible();
    await expect(page.getByTestId('season-lines')).toHaveCount(0);
    await expect(page.getByTestId('model-retrodiction')).toHaveCount(0);
  });

  test('holds the media guide closed until it is opened, then frames the archive reader', async ({ page }) => {
    await page.goto('/teams/ohio-state/2023/');
    const panel = page.getByTestId('media-guide');
    const frame = panel.locator('iframe');

    await expect(panel).toBeVisible();
    expect(await frame.getAttribute('src')).toBeNull();
    await expect(panel).toContainText('Ohio State football 2023 Media Guide');

    await panel.locator('summary').click();
    await expect(frame).toHaveAttribute('src', 'https://archive.org/embed/ohio-state-football-2023-media-guide-c');
  });

  test('frames Michigan guides from Michigan items', async ({ page }) => {
    await page.goto('/teams/michigan/2019/');
    await page.getByTestId('media-guide').locator('summary').click();

    await expect(page.getByTestId('media-guide').locator('iframe'))
      .toHaveAttribute('src', 'https://archive.org/embed/michigan-football-2019-media-guide');
  });

  test('omits the media guide panel for a season the archive has not scanned', async ({ page }) => {
    await page.goto('/teams/ohio-state/1975/');

    await expect(page.getByTestId('season-profile')).toBeVisible();
    await expect(page.getByTestId('media-guide')).toHaveCount(0);
  });

  test('rounds the season scoring averages rather than printing the raw quotient', async ({ page }) => {
    await page.goto('/teams/michigan/2019/');
    await expect(page.getByTestId('season-profile')).toContainText('31.7 PPG · 20.7 ALLOWED/G');
    await expect(page.getByTestId('season-profile')).not.toContainText(/\d\.\d{4}/);
  });

  test('rounds the season scoring margin and labels it per game', async ({ page }) => {
    await page.goto('/teams/michigan/1997/');
    await expect(page.getByTestId('season-totals')).toHaveText('12 GAMES · 322 FOR · 114 AGAINST · +17.3 MARGIN/G');

    await page.goto('/teams/michigan/2008/');
    await expect(page.getByTestId('season-totals')).toHaveText('12 GAMES · 243 FOR · 347 AGAINST · -8.7 MARGIN/G');
  });

  test('serves every generated game and snapshot team-season route', async ({ page }) => {
    const routes = [
      ...games.map((game) => `/record/${game.year}`),
      ...snapshot.ratings.teamSeasons.map((season) => `/teams/${season.teamId}/${season.season}`),
    ];

    const responses = await Promise.all(routes.map((route) => page.request.get(route)));

    expect(responses.filter((response) => !response.ok()).map((response) => response.url())).toEqual([]);
  });

  test('shows the observed drought statistics section and longest Ohio State drought', async ({ page }) => {
    await page.goto('/record/');

    await expect(page.getByRole('heading', { name: 'RIVALRY DROUGHTS' })).toBeVisible();
    await expect(page.getByTestId('ohio-state-longest')).toContainText('1944');
    await expect(page.getByTestId('ohio-state-longest')).toContainText('1952');
    await expect(page.locator('.drought-summary')).toHaveCount(0);
  });

  test('keeps the Record page readable on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/record/');

    await expect(page.getByRole('heading', { name: 'RIVALRY DROUGHTS' })).toBeVisible();
    await expect(page.locator('.drought-comparison')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('renders all 122 meetings and filters them', async ({ page }) => {
    await page.goto('/record/');
    await expect(page).toHaveTitle(/All-Time Record/i);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('THE RECORD');
    await expect(page.locator('[data-game]')).toHaveCount(122);
    await page.getByLabel('Filter games').fill('2025');
    await expect(page.locator('[data-game^="2025"]')).toBeVisible();
    await expect(page.locator('[data-game^="2024"]')).toBeHidden();
  });

  test('includes drought history in each Every Meeting row', async ({ page }) => {
    await page.goto('/record/');

    await expect(page.getByText('DROUGHT HISTORY', { exact: true })).toHaveCount(0);
    await expect(page.locator('[data-game^="2025"] [data-drought-context]')).toContainText('Michigan');
  });
});

test.describe('Rivalry Lab', () => {
  test('links the Lab and the methodology page to each other on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/rivalry-lab/');
    await expect(page.getByRole('link', { name: 'METHOD & SOURCES →' })).toHaveAttribute('href', '/rivalry-lab/about/');

    await page.goto('/rivalry-lab/about/');
    await expect(page.getByRole('link', { name: 'OPEN THE LAB' }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('shows observed and derived season profiles with snapshot provenance', async ({ page }) => {
    await page.goto('/rivalry-lab/');
    await page.locator('[data-osu]').selectOption('1995');
    await page.locator('[data-mich]').selectOption('2023');
    await page.getByRole('button', { name: 'BUILD MATCHUP →' }).click();

    await expect(page.getByTestId('season-profile-ohio-state')).toContainText('John Cooper');
    await expect(page.getByTestId('season-profile-ohio-state')).toContainText('NO. 2 OF 144');
    await expect(page.getByTestId('season-profile-michigan')).toContainText('Jim Harbaugh');
    await expect(page.getByTestId('season-profile-michigan')).toContainText('NO. 2 OF 704');
    await expect(page.getByTestId('snapshot-provenance')).toContainText('srs-elo-v1');
  });

  test('loads server-derived matchup values and runs a simulation', async ({ page }) => {
    await page.goto('/rivalry-lab/');
    await expect(page.getByRole('heading', { level: 1, name: 'RIVALRY LAB' })).toBeVisible();
    await expect(page.locator('[data-seed]')).toHaveCount(0);
    const latestSeason = (teamId: string) => String(Math.max(
      ...snapshot.ratings.teamSeasons.filter((season) => season.teamId === teamId).map((season) => season.season)
    ));
    await expect(page.locator('[data-osu]')).toHaveValue(latestSeason('ohio-state'));
    await expect(page.locator('[data-mich]')).toHaveValue(latestSeason('michigan'));
    await page.getByRole('button', { name: 'BUILD MATCHUP →' }).click();
    await expect(page.getByRole('heading', { name: 'TALE OF THE TAPE' })).toBeVisible();
    await page.getByRole('button', { name: 'SIMULATE MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE', exact: true }).click();
    await expect(page.locator('[data-game-score]')).toContainText('TYPICAL SCORE');
  });

  test('tracks built and simulated matchups with coverage but no seed', async ({ page }) => {
    await page.goto('/rivalry-lab/');
    await page.locator('[data-osu]').selectOption('1995');
    await page.locator('[data-mich]').selectOption('2023');
    await page.getByRole('button', { name: 'BUILD MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE', exact: true }).click();

    await expect.poll(() => capturedEvents(page)).toContainEqual(['event', 'rivalry_lab_matchup_built', {
      osu_season: 1995,
      michigan_season: 2023,
      era_mode: 'neutral',
      simulation_coverage: 'score-and-schedule',
    }]);
    await expect.poll(() => capturedEvents(page)).toContainEqual(['event', 'rivalry_lab_simulation_run', {
      osu_season: 1995,
      michigan_season: 2023,
      simulation_count: 5_000,
      simulation_coverage: 'score-and-schedule',
    }]);
    expect(JSON.stringify(await capturedEvents(page))).not.toContain('seed');
  });

  test('explains and plays one selected matchup without series controls or turning points', async ({ page }) => {
    await page.goto('/rivalry-lab/');
    await page.locator('[data-osu]').selectOption('1995');
    await page.locator('[data-mich]').selectOption('2023');
    await page.getByRole('button', { name: 'BUILD MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE MATCHUP →' }).click();

    const playOne = page.getByRole('button', { name: 'SIMULATE', exact: true });
    await expect(playOne).toBeVisible();
    await expect(page.locator('[data-view="pregame"]')).toContainText(/SIMULATE plays this matchup [\d,]+ times/);
    expect(await playOne.evaluate((button) => button.getBoundingClientRect().top)).toBeGreaterThan(
      await page.locator('[data-win-probability]').evaluate((section) => section.getBoundingClientRect().top)
    );
    await expect(page.getByText(/BEST OF 10|SIM 100|1,000|10,000/i)).toHaveCount(0);

    await playOne.click();
    await expect(page.locator('[data-game-score]')).toContainText('TYPICAL SCORE');
    await expect(page.locator('[data-game-coverage]')).toHaveCount(0);
    await expect(page.getByText(/KEY TURNING POINT/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /POSTGAME|RUN AGAIN/i })).toHaveCount(0);
    await expect(page.locator('[data-view="postgame"]')).toHaveCount(0);
    await page.screenshot({ path: 'tmp/screenshots/rivalry-lab-single-game.png', fullPage: true });
  });

  test('keeps Tape focused on selected-season profiles and moves derived matchup outputs to Pregame', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/rivalry-lab/');
    await page.locator('[data-osu]').selectOption('1995');
    await page.locator('[data-mich]').selectOption('2023');
    await page.getByRole('button', { name: 'BUILD MATCHUP →' }).click();

    await expect(page.getByRole('heading', { name: 'TALE OF THE TAPE' })).toBeVisible();
    await expect(page.locator('[data-view="tape"] [data-context]')).toContainText('1995 OHIO STATE × 2023 MICHIGAN');
    await expect(page.getByTestId('season-profile-ohio-state')).toContainText('OBSERVED SCORING');
    await expect(page.getByTestId('season-profile-michigan')).toContainText('DERIVED SRS RANKINGS');
    await expect(page.locator('[data-tape]')).toHaveCount(0);

    await page.getByRole('button', { name: 'SIMULATE MATCHUP →' }).click();
    for (const step of ['GRADE BOTH SEASONS', 'TURN THE GAPS INTO POINTS', 'SET THE EXPECTED SCORE', 'TURN THE MARGIN INTO A CHANCE']) {
      await expect(page.getByRole('heading', { name: step })).toBeVisible();
    }
    await expect(page.locator('.step em').first()).toHaveText('DERIVED');
    await expect(page.locator('[data-input-list]')).toContainText('OFFENSE RATING');
    await expect(page.locator('[data-osu-driver]')).toContainText(/expects Ohio State to score [\d.]+ points (more|fewer) than an average team/);
    await expect(page.locator('[data-expected-score]')).toContainText('27 MICH');
    await expect(page.locator('[data-expected-score]')).toContainText('24 OSU');
    await expect(page.locator('[data-win-probability]')).toBeVisible();
    const stepOrder = await page.evaluate(() => {
      const tops = ['[data-input-list]', '[data-osu-driver]', '[data-expected-score]', '[data-win-probability]', '[data-pregame-play]']
        .map((selector) => document.querySelector(selector)!.getBoundingClientRect().top);
      return tops.every((top, index) => index === 0 || top > tops[index - 1]);
    });
    expect(stepOrder).toBe(true);
    await page.screenshot({ path: 'tmp/screenshots/rivalry-lab-pregame-desktop.png', fullPage: true });
  });

  test('keeps the 1995 Ohio State and 2023 Michigan pregame readable on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/rivalry-lab/');
    await page.locator('[data-osu]').selectOption('1995');
    await page.locator('[data-mich]').selectOption('2023');
    await page.getByRole('button', { name: 'BUILD MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE MATCHUP →' }).click();

    await expect(page.locator('[data-expected-score]')).toBeVisible();
    await expect(page.locator('[data-input-list]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: 'tmp/screenshots/rivalry-lab-pregame-mobile.png', fullPage: true });
    await page.getByRole('button', { name: 'SIMULATE', exact: true }).click();
    await expect(page.locator('[data-game-score]')).toContainText('TYPICAL SCORE');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: 'tmp/screenshots/rivalry-lab-game-mobile.png', fullPage: true });
  });

  test('shows rich-data context for the 2014 Ohio State and 2023 Michigan pregame and game on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/rivalry-lab/');
    await page.locator('[data-osu]').selectOption('2014');
    await page.locator('[data-mich]').selectOption('2023');
    await page.getByRole('button', { name: 'BUILD MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE MATCHUP →' }).click();

    await expect(page.locator('[data-simulation-coverage]')).toContainText('RICH DATA');
    await expect(page.locator('[data-simulation-coverage]')).toContainText('Imported game data is active for both selected seasons.');
    await page.screenshot({ path: 'tmp/screenshots/rivalry-lab-enriched-pregame-desktop.png', fullPage: true });
    await page.getByRole('button', { name: 'SIMULATE', exact: true }).click();
    await expect(page.locator('[data-model-call]')).toBeVisible();
    await page.screenshot({ path: 'tmp/screenshots/rivalry-lab-enriched-game-desktop.png', fullPage: true });
  });

  test('shows rich-data context for the 2014 Ohio State and 2023 Michigan on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/rivalry-lab/');
    await page.locator('[data-osu]').selectOption('2014');
    await page.locator('[data-mich]').selectOption('2023');
    await page.getByRole('button', { name: 'BUILD MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE MATCHUP →' }).click();

    await expect(page.locator('[data-simulation-coverage]')).toContainText('RICH DATA');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: 'tmp/screenshots/rivalry-lab-enriched-pregame-mobile.png', fullPage: true });
    await page.getByRole('button', { name: 'SIMULATE', exact: true }).click();
    await expect(page.locator('[data-model-call]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: 'tmp/screenshots/rivalry-lab-enriched-game-mobile.png', fullPage: true });
  });

  test('shows the model call with the full breakdown after one Simulate action', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/rivalry-lab/');
    await page.locator('[data-osu]').selectOption('2014');
    await page.locator('[data-mich]').selectOption('2023');
    await page.getByRole('button', { name: 'BUILD MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE', exact: true }).click();

    const call = page.locator('[data-model-call]');
    await expect(call).toBeVisible();
    await expect(call.getByRole('heading', { name: "THE MODEL'S RESULTS" })).toBeVisible();
    await expect(call.locator('[data-call-favorite]')).toContainText(/WAS FAVORED$|^UPSET:/);
    await expect(call.locator('[data-call-share]')).toContainText(/won \d+% of them\./);
    await expect(call.locator('[data-call-one-score]')).toContainText(/% OF GAMES ENDED WITHIN ONE SCORE/);
    await expect(call.locator('[data-call-upset]')).toContainText(/^UNDERDOG CHECK · \w+.* HAD A \d+% CHANCE PREGAME AND WON \d+% OF THE GAMES \([+-]?\d+ PTS\)/);
    await expect(page.locator('[data-game-score]')).toContainText('TYPICAL SCORE');
    await expect(call.locator('[data-call-extremes]')).toContainText('BIGGEST OHIO STATE WIN');
    await expect(call.locator('[data-call-extremes]')).toContainText('BIGGEST MICHIGAN WIN');
    await expect(page.locator('[data-run-game-label], [data-timeline], [data-game-stats]')).toHaveCount(0);

    await expect(call.locator('.margin-row')).toHaveCount(6);
    await expect(call.locator('[data-breakdown-facts]')).toContainText('OVERTIME RATE');
    await expect(call.locator('[data-breakdown-facts]')).toContainText('BLOWOUTS');
    await expect(call.locator('[data-breakdown-facts]')).toContainText('RICH DATA');
    await expect(call.locator('[data-breakdown-versions]')).toContainText('drive-v2');
    await expect(call.locator('[data-breakdown-versions]')).toContainText('opp-adjust-v1');
    await page.screenshot({ path: 'tmp/screenshots/rivalry-lab-model-call.png', fullPage: true });

    await expect(page.getByText(/BEST OF 10|SIM 100|1,000 GAMES|RUN COUNT/i)).toHaveCount(0);
    expect(await page.evaluate(() => document.querySelectorAll('input[type="number"], button[data-run]:not([data-run="1"])').length)).toBe(0);
  });

  test('keeps the model call readable on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/rivalry-lab/');
    await page.getByRole('button', { name: 'BUILD MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE MATCHUP →' }).click();
    await page.getByRole('button', { name: 'SIMULATE', exact: true }).click();

    await expect(page.locator('[data-model-call]')).toBeVisible();
    await expect(page.locator('.margin-row')).toHaveCount(6);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: 'tmp/screenshots/rivalry-lab-model-call-mobile.png', fullPage: true });
  });
});
