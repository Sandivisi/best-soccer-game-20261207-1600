// Street Strikers — the hand-in program for make.fun.
// It copies game/ and screenshots/ into the output directory and writes
// dossier.json with buildDossier from vendor/makefun-game.ts.
// Runs on Node 22 with the standard library only, no network, no install.
// The output directory is only ever created and copied into, never deleted,
// so running twice (even over an existing output) is safe and byte-identical.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));

// The repository root is where this file lives; the grader may point
// MAKEFUN_INPUT_DIR elsewhere, so honour it when it is set.
const inputDir = process.env.MAKEFUN_INPUT_DIR || here;
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const gameDir = join(inputDir, 'game');
const shotsDir = join(inputDir, 'screenshots');

if (!existsSync(join(gameDir, 'index.html'))) {
  throw new Error(`Street Strikers: no game/index.html under ${inputDir}`);
}

mkdirSync(outputDir, { recursive: true });
mkdirSync(join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });

cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});

writeFileSync(join(outputDir, 'dossier.json'), dossier);
