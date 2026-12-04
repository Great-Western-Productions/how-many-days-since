import { describe, expect, it } from 'vitest';
import { gameBaseFor, gameHref, isPlatformHost, resolveGameRequest, stripGamePrefix } from '../host';

describe('isPlatformHost', () => {
  it('matches therivalrylab.com with or without www, a port, or capitals', () => {
    expect(isPlatformHost('therivalrylab.com')).toBe(true);
    expect(isPlatformHost('www.therivalrylab.com')).toBe(true);
    expect(isPlatformHost('TheRivalryLab.com:443')).toBe(true);
  });

  it('leaves the long domain and local hosts on the root layout', () => {
    expect(isPlatformHost('howmanydayssincemichiganhasbeatenohiostate.com')).toBe(false);
    expect(isPlatformHost('localhost:4321')).toBe(false);
    expect(isPlatformHost(null)).toBe(false);
    expect(isPlatformHost('nottherivalrylab.com')).toBe(false);
  });
});

describe('stripGamePrefix', () => {
  it('maps /thegame paths to the root layout', () => {
    expect(stripGamePrefix('/thegame')).toBe('/');
    expect(stripGamePrefix('/thegame/')).toBe('/');
    expect(stripGamePrefix('/thegame/record/2024/')).toBe('/record/2024/');
  });

  it('leaves other paths alone', () => {
    expect(stripGamePrefix('/')).toBe('/');
    expect(stripGamePrefix('/record/')).toBe('/record/');
    expect(stripGamePrefix('/thegames/')).toBe('/thegames/');
  });
});

describe('gameHref', () => {
  it('prefixes page links on the platform host only', () => {
    expect(gameHref('/thegame', '/')).toBe('/thegame/');
    expect(gameHref('/thegame', '/record/2024/')).toBe('/thegame/record/2024/');
    expect(gameHref('', '/')).toBe('/');
    expect(gameHref('', '/record/2024/')).toBe('/record/2024/');
  });
});

describe('gameBaseFor', () => {
  it('is /thegame on the platform host and empty elsewhere', () => {
    expect(gameBaseFor('therivalrylab.com')).toBe('/thegame');
    expect(gameBaseFor('howmanydayssincemichiganhasbeatenohiostate.com')).toBe('');
  });
});

describe('resolveGameRequest', () => {
  const lab = 'therivalrylab.com';
  const long = 'howmanydayssincemichiganhasbeatenohiostate.com';

  it('rewrites /thegame/ pages on the platform host to the shared routes', () => {
    expect(resolveGameRequest(lab, '/thegame/')).toEqual({ rewriteTo: '/', redirectTo: null });
    expect(resolveGameRequest(lab, '/thegame/record/2024/')).toEqual({ rewriteTo: '/record/2024/', redirectTo: null });
    expect(resolveGameRequest(lab, '/thegame/api/health')).toEqual({ rewriteTo: '/api/health', redirectTo: null });
  });

  it('adds the trailing slash before rewriting, keeping the prefix', () => {
    expect(resolveGameRequest(lab, '/thegame')).toEqual({ rewriteTo: null, redirectTo: '/thegame/' });
    expect(resolveGameRequest(lab, '/thegame/record/2024')).toEqual({ rewriteTo: null, redirectTo: '/thegame/record/2024/' });
  });

  it('serves the long domain as before', () => {
    expect(resolveGameRequest(long, '/')).toEqual({ rewriteTo: null, redirectTo: null });
    expect(resolveGameRequest(long, '/record/2024')).toEqual({ rewriteTo: null, redirectTo: '/record/2024/' });
  });

  it('does not serve /thegame/ on the long domain', () => {
    expect(resolveGameRequest(long, '/thegame/')).toEqual({ rewriteTo: null, redirectTo: null });
  });

  it('leaves other platform paths to the routes (the apex is not built yet)', () => {
    expect(resolveGameRequest(lab, '/')).toEqual({ rewriteTo: null, redirectTo: null });
  });
});
