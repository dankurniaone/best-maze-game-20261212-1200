// TURNVAULT, a maze where gravity turns in quarter steps, handed in for
// the make.fun maze bounty.
// Node 22, standard library only. The game itself is the static game/
// folder: plain files a desktop browser loads offline, no build step and
// no network request. This program copies game/ and screenshots/ beside
// it into /output and writes /output/dossier.json with the vendored
// make.fun library, which is the summary the judge reads.
//
// Play it locally with `node serve.ts`, then open the printed address.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }));
  console.log('TURNVAULT handed in: game/, screenshots/ and dossier.json are in', out);
} catch (err) {
  if (err instanceof DossierError) console.error('dossier refused:', err.message);
  throw err;
}
