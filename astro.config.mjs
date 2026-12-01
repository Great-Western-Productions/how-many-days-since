import { defineConfig } from 'astro/config';
import node from '@astrojs/node';

import robotsTxt from 'astro-robots-txt';

import sitemap from '@astrojs/sitemap';

import { readFileSync } from 'node:fs';

const SITE = 'https://howmanydayssincemichiganhasbeatenohiostate.com';
const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

// The record and team-season pages render per request, so the sitemap
// integration cannot find them by walking static routes. List them from the
// same data that answers them.
const archivePages = [
  ...readJson('./src/data/rivalry-games.json').map((game) => `${SITE}/record/${game.year}/`),
  ...readJson('./src/data/rivalry-lab-snapshot.json').ratings.teamSeasons.map((entry) => `${SITE}/teams/${entry.teamId}/${entry.season}/`),
];

const BUILD_TIME = new Date().toISOString();

export default defineConfig({
  site: 'https://howmanydayssincemichiganhasbeatenohiostate.com',
  output: 'server',
  adapter: node({ mode: 'standalone' }),

  // The counters read their dates from src/data/rivalry-games.json through
  // src/lib/rivalry-anchors.ts. Nothing here carries a game date.
  vite: {
    define: {
      'import.meta.env.IMAGE_ROTATION_INTERVAL': JSON.stringify(5000), // Image rotation interval in milliseconds
    },
  },

  integrations: [
    robotsTxt(),
    // Every URL carries `lastmod`. The pages render from bundled data, so a
    // deploy is the only thing that changes any of them, and the build time is
    // the honest answer for all of them.
    sitemap({ customPages: archivePages, serialize: (item) => ({ ...item, lastmod: BUILD_TIME }) }),
  ],
});
