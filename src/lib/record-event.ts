/**
 * schema.org SportsEvent for one meeting in the rivalry record, read from the
 * record's own fields so the markup and the page cannot disagree.
 */
export interface RecordGame {
  year: number;
  /** "Nov 20": month and day, with the year in `year`. */
  date: string | null;
  location: string | null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The home campus each location in the record belongs to. Anything else is unknown. */
const HOME_BY_LOCATION: Record<string, { home: string; away: string }> = {
  Columbus: { home: 'Ohio State', away: 'Michigan' },
  'Ann Arbor': { home: 'Michigan', away: 'Ohio State' },
};

const team = (name: string) => ({ '@type': 'SportsTeam' as const, name });

/** "Nov 20" and 1965 become "1965-11-20"; `null` when the date does not parse. */
function isoDate(year: number, date: string | null): string | null {
  const [, month, day] = date?.match(/^([A-Z][a-z]{2})\s+(\d{1,2})$/) ?? [];
  const monthIndex = MONTHS.indexOf(month);
  if (monthIndex < 0) return null;
  const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
  return new Date(`${iso}T00:00:00Z`).toISOString().startsWith(iso) ? iso : null;
}

/**
 * `null` without a readable date, since `startDate` is the one field an event
 * cannot do without. The record holds a date and no kickoff time, so `endDate`
 * is the start date. `location` is left out with no location in the record, and
 * `homeTeam` and `awayTeam` with a location that does not name a home campus.
 */
export function recordEventSchema(game: RecordGame, page: { url: string; image: string }) {
  const startDate = isoDate(game.year, game.date);
  if (!startDate) return null;
  const sides = game.location ? HOME_BY_LOCATION[game.location] : undefined;
  return {
    '@context': 'https://schema.org' as const,
    '@type': 'SportsEvent' as const,
    name: `Ohio State vs. Michigan, ${game.year}`,
    url: page.url,
    image: page.image,
    sport: 'Football',
    startDate,
    endDate: startDate,
    eventStatus: 'https://schema.org/EventScheduled' as const,
    ...(game.location && {
      location: {
        '@type': 'Place' as const,
        name: game.location,
        address: { '@type': 'PostalAddress' as const, addressLocality: game.location, addressCountry: 'US' },
      },
    }),
    ...(sides && { homeTeam: team(sides.home), awayTeam: team(sides.away) }),
  };
}
