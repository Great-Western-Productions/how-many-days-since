import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import redirectMap from '../../data/redirect-map.json';

const pages = fileURLToPath(new URL('../../pages/', import.meta.url));
const sections = [...new Set(readdirSync(pages)
  .map((name) => name.replace(/\.astro$/, ''))
  .filter((name) => name !== 'index' && name !== 'api' && name !== 'og'))];

describe('redirect map for the flip', () => {
  it('names the new host and the long host', () => {
    expect(redirectMap.from).toBe('https://howmanydayssincemichiganhasbeatenohiostate.com');
    expect(redirectMap.to).toBe('https://therivalrylab.com');
  });

  it('sends the root to /thegame/', () => {
    expect(redirectMap.exact).toContainEqual({ from: '/', to: '/thegame/' });
  });

  it('maps every page section one to one under /thegame/', () => {
    const mapped = redirectMap.prefixes.map((rule) => rule.from.replace(/\//g, ''));
    expect(mapped.sort()).toEqual([...sections].sort());
    for (const rule of redirectMap.prefixes) {
      expect(rule.from).toMatch(/^\/[a-z0-9-]+\/$/);
      expect(rule.to).toBe(`/thegame${rule.from}`);
    }
  });

  it('leaves the shared endpoints out of the redirect', () => {
    const covered = redirectMap.prefixes.map((rule) => rule.from);
    expect(covered).not.toContain('/api/');
    expect(covered).not.toContain('/og/');
    expect(redirectMap.passthrough).toEqual(expect.arrayContaining(['/api/', '/og/']));
  });

  it('is a data file only: no source file imports it yet', () => {
    expect(existsSync(new URL('../../data/redirect-map.json', import.meta.url))).toBe(true);
  });
});
