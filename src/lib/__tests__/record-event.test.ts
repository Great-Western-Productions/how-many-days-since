import { describe, expect, it } from 'vitest';
import games from '../../data/rivalry-games.json';
import { recordEventSchema, type RecordGame } from '../record-event';

const byYear = (year: number) => games.find((game) => game.year === year) as RecordGame;
const URL = 'https://howmanydayssincemichiganhasbeatenohiostate.com/record/1965/';

describe('recordEventSchema', () => {
  it('describes 1965 as a football game in Ann Arbor with Michigan at home', () => {
    expect(recordEventSchema(byYear(1965), URL)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'SportsEvent',
      name: 'Ohio State vs. Michigan, 1965',
      url: URL,
      sport: 'Football',
      startDate: '1965-11-20',
      location: { '@type': 'Place', name: 'Ann Arbor', address: { '@type': 'PostalAddress', addressLocality: 'Ann Arbor', addressCountry: 'US' } },
      homeTeam: { '@type': 'SportsTeam', name: 'Michigan' },
      awayTeam: { '@type': 'SportsTeam', name: 'Ohio State' },
    });
  });

  it('puts Ohio State at home when the game was in Columbus', () => {
    const schema = recordEventSchema(byYear(2026), URL)!;
    expect(schema.startDate).toBe('2026-11-28');
    expect(schema.homeTeam?.name).toBe('Ohio State');
    expect(schema.awayTeam?.name).toBe('Michigan');
  });

  it('names both teams for a tie, not the record\'s "Tie" placeholder', () => {
    const schema = recordEventSchema(byYear(1973), URL)!;
    expect(schema.name).toBe('Ohio State vs. Michigan, 1973');
    expect(schema.homeTeam?.name).toBe('Michigan');
    expect(schema.awayTeam?.name).toBe('Ohio State');
  });

  it('leaves home and away out when the location is not one of the two campuses', () => {
    const schema = recordEventSchema({ ...byYear(1965), location: 'Cleveland' }, URL)!;
    expect(schema.location?.name).toBe('Cleveland');
    expect(schema).not.toHaveProperty('homeTeam');
    expect(schema).not.toHaveProperty('awayTeam');
  });

  it('leaves location and sides out when the record has no location', () => {
    const schema = recordEventSchema({ ...byYear(1965), location: null }, URL)!;
    expect(schema).not.toHaveProperty('location');
    expect(schema).not.toHaveProperty('homeTeam');
  });

  it('returns null when the date cannot be read, since startDate is required', () => {
    expect(recordEventSchema({ ...byYear(1965), date: null }, URL)).toBeNull();
    expect(recordEventSchema({ ...byYear(1965), date: 'Someday' }, URL)).toBeNull();
  });

  it('gives every game in the archive a valid ISO startDate in its own year', () => {
    for (const game of games) {
      const schema = recordEventSchema(game as RecordGame, URL)!;
      expect(schema.startDate).toMatch(new RegExp(`^${game.year}-\\d{2}-\\d{2}$`));
      expect(Number.isNaN(Date.parse(schema.startDate))).toBe(false);
      expect(() => JSON.parse(JSON.stringify(schema))).not.toThrow();
    }
  });
});
