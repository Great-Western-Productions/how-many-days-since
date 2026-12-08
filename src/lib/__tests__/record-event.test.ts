import { describe, expect, it } from 'vitest';
import games from '../../data/rivalry-games.json';
import { recordEventSchema, type RecordGame } from '../record-event';

const byYear = (year: number) => games.find((game) => game.year === year) as RecordGame;
const URL = 'https://howmanydayssincemichiganhasbeatenohiostate.com/record/1965/';
const IMAGE = 'https://howmanydayssincemichiganhasbeatenohiostate.com/og/record/1965.png';
const PAGE = { url: URL, image: IMAGE };

describe('recordEventSchema', () => {
  it('describes 1965 as a football game in Ann Arbor with Michigan at home', () => {
    expect(recordEventSchema(byYear(1965), PAGE)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'SportsEvent',
      name: 'Ohio State vs. Michigan, 1965',
      url: URL,
      sport: 'Football',
      startDate: '1965-11-20',
      endDate: '1965-11-20',
      image: IMAGE,
      eventStatus: 'https://schema.org/EventScheduled',
      location: { '@type': 'Place', name: 'Ann Arbor', address: { '@type': 'PostalAddress', addressLocality: 'Ann Arbor', addressCountry: 'US' } },
      homeTeam: { '@type': 'SportsTeam', name: 'Michigan' },
      awayTeam: { '@type': 'SportsTeam', name: 'Ohio State' },
    });
  });

  it('puts Ohio State at home when the game was in Columbus', () => {
    const schema = recordEventSchema(byYear(2026), PAGE)!;
    expect(schema.startDate).toBe('2026-11-28');
    expect(schema.homeTeam?.name).toBe('Ohio State');
    expect(schema.awayTeam?.name).toBe('Michigan');
  });

  it('names both teams for a tie, not the record\'s "Tie" placeholder', () => {
    const schema = recordEventSchema(byYear(1973), PAGE)!;
    expect(schema.name).toBe('Ohio State vs. Michigan, 1973');
    expect(schema.homeTeam?.name).toBe('Michigan');
    expect(schema.awayTeam?.name).toBe('Ohio State');
  });

  it('leaves home and away out when the location is not one of the two campuses', () => {
    const schema = recordEventSchema({ ...byYear(1965), location: 'Cleveland' }, PAGE)!;
    expect(schema.location?.name).toBe('Cleveland');
    expect(schema).not.toHaveProperty('homeTeam');
    expect(schema).not.toHaveProperty('awayTeam');
  });

  it('leaves location and sides out when the record has no location', () => {
    const schema = recordEventSchema({ ...byYear(1965), location: null }, PAGE)!;
    expect(schema).not.toHaveProperty('location');
    expect(schema).not.toHaveProperty('homeTeam');
  });

  it('ends on its start date, carries the page image and is scheduled', () => {
    const schema = recordEventSchema(byYear(2006), { url: URL, image: 'https://example.test/og/record/2006.png' })!;
    expect(schema.startDate).toBe('2006-11-18');
    expect(schema.endDate).toBe('2006-11-18');
    expect(schema.image).toBe('https://example.test/og/record/2006.png');
    expect(schema.eventStatus).toBe('https://schema.org/EventScheduled');
  });

  it('returns null when the date cannot be read, since startDate is required', () => {
    expect(recordEventSchema({ ...byYear(1965), date: null }, PAGE)).toBeNull();
    expect(recordEventSchema({ ...byYear(1965), date: 'Someday' }, PAGE)).toBeNull();
  });

  it('gives every game in the archive a valid ISO startDate in its own year', () => {
    for (const game of games) {
      const schema = recordEventSchema(game as RecordGame, PAGE)!;
      expect(schema.startDate).toMatch(new RegExp(`^${game.year}-\\d{2}-\\d{2}$`));
      expect(schema.endDate).toBe(schema.startDate);
      expect(Number.isNaN(Date.parse(schema.startDate))).toBe(false);
      expect(() => JSON.parse(JSON.stringify(schema))).not.toThrow();
    }
  });
});
