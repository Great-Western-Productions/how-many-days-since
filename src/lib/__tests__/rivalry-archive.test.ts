import { describe, expect, it } from 'vitest';
import games from '../../data/rivalry-games.json';
import { formatClock, formatGameDate, meetingPanels, formatPerGame, formatRate, formatScoringMargin, meetingSides, sideClass, sideTone, type RivalrySide } from '../rivalry-archive';

const tiedGames = games.filter((game) => game.winner === 'Tie');

describe('sideTone', () => {
  it('gives each team its own tone', () => {
    expect(sideTone('Ohio State')).toBe('ohio-state');
    expect(sideTone('Michigan')).toBe('michigan');
  });

  it('gives a tie neutral ink rather than the Michigan default', () => {
    expect(sideTone('Tie')).toBe('ink');
  });

  it('keeps every tied meeting in the record off both palettes', () => {
    expect(tiedGames.map((game) => game.year)).toEqual([1992, 1973, 1949, 1941, 1910, 1900]);
    expect(tiedGames.flatMap((game) => [game.winner, game.loser].map((side) => sideClass(side as RivalrySide))))
      .toEqual(Array(12).fill('tie'));
  });
});

describe('sideClass', () => {
  it('maps each tone to its site.css color class', () => {
    expect(sideClass('Ohio State')).toBe('osu');
    expect(sideClass('Michigan')).toBe('mich');
    expect(sideClass('Tie')).toBe('tie');
  });
});

describe('meetingSides', () => {
  it('lists the winner first when a team won', () => {
    const [first, second] = meetingSides({ winner: 'Michigan', loser: 'Ohio State', wScore: 42, lScore: 27, wRank: 5, lRank: 2 });

    expect(first).toEqual({ team: 'Michigan', teamId: 'michigan', score: 42, rank: 5 });
    expect(second).toEqual({ team: 'Ohio State', teamId: 'ohio-state', score: 27, rank: 2 });
  });

  it('names both teams when the record carries Tie on both sides', () => {
    const [first, second] = meetingSides({ winner: 'Tie', loser: 'Tie', wScore: 13, lScore: 13, wRank: null, lRank: null });

    expect(first).toEqual({ team: 'Ohio State', teamId: 'ohio-state', score: 13, rank: null });
    expect(second).toEqual({ team: 'Michigan', teamId: 'michigan', score: 13, rank: null });
  });

  it('names Ohio State and Michigan once each on every meeting in the record', () => {
    for (const game of games) {
      const [first, second] = meetingSides(game);

      expect([first.team, second.team].sort()).toEqual(['Michigan', 'Ohio State']);
      expect([first.teamId, second.teamId].sort()).toEqual(['michigan', 'ohio-state']);
    }
  });

  it('gives all six tied meetings equal scores and no reported rank', () => {
    expect(tiedGames.map((game) => game.year)).toEqual([1992, 1973, 1949, 1941, 1910, 1900]);

    for (const game of tiedGames) {
      const [first, second] = meetingSides(game);

      expect(first.team).toBe('Ohio State');
      expect(second.team).toBe('Michigan');
      expect(first.score).toBe(second.score);
      expect([first.rank, second.rank]).toEqual([null, null]);
    }
  });
});

describe('formatScoringMargin', () => {
  it('rounds the per-game average to a tenth and signs it', () => {
    expect(formatScoringMargin(17.333333333333332)).toBe('+17.3');
    expect(formatScoringMargin(-8.666666666666666)).toBe('-8.7');
  });

  it('signs an even margin as a gain', () => {
    expect(formatScoringMargin(0)).toBe('+0.0');
  });
});

describe('formatPerGame', () => {
  it('rounds a raw snapshot quotient', () => {
    expect(formatPerGame(35.83333333333336)).toBe('35.8');
    expect(formatPerGame(6.737201365187714, 2)).toBe('6.74');
  });

  it('passes a missing observation through untouched', () => {
    expect(formatPerGame(null)).toBeNull();
    expect(formatPerGame(undefined)).toBeNull();
  });
});

describe('formatRate', () => {
  it('reads a stored fraction as a percentage', () => {
    expect(formatRate(0.5263157894736842)).toBe('52.6%');
    expect(formatRate(0.8875)).toBe('88.8%');
  });

  it('passes a missing observation through untouched', () => {
    expect(formatRate(null)).toBeNull();
  });
});

describe('formatClock', () => {
  it('reads possession seconds as minutes and seconds', () => {
    expect(formatClock(1980.5)).toBe('33:01');
    expect(formatClock(1787)).toBe('29:47');
  });

  it('pads a sub-ten-second remainder', () => {
    expect(formatClock(1805)).toBe('30:05');
  });

  it('passes a missing observation through untouched', () => {
    expect(formatClock(null)).toBeNull();
  });
});

describe('formatGameDate', () => {
  it('adds the meeting year to the record\'s month and day', () => {
    expect(formatGameDate('Nov 20', 1965)).toBe('Nov 20, 1965');
    expect(formatGameDate('Nov 28', 2026)).toBe('Nov 28, 2026');
  });

  it('keeps a missing date missing', () => {
    expect(formatGameDate(undefined, 1965)).toBeNull();
    expect(formatGameDate(null, 1965)).toBeNull();
  });

  it('gives every archived meeting a month, day and year', () => {
    for (const game of games) expect(formatGameDate(game.date, game.year)).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
  });
});

describe('meetingPanels', () => {
  it('shows both panels for a year the snapshot covers', () => {
    expect(meetingPanels(2018)).toEqual({ teamSeasons: true, boxscore: true });
  });

  it('shows neither panel for a year before the snapshot starts', () => {
    expect(meetingPanels(1965)).toEqual({ teamSeasons: false, boxscore: false });
  });
});
