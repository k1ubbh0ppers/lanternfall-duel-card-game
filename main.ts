// Lanternfall Duel — entry point for the make.fun grader.
//
// The playable game is the static site in game/ (index.html plus ES modules
// under game/src/, no build step, no network). This program's only job is
// packaging: copy game/ and screenshots/ into the output directory and ask
// the vendored make.fun library to summarise them into dossier.json.
//
// Local check:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: dossier text budget, at most 4 screenshots of 256 KiB,
// and the game tree limits that keep /output under its entry ceiling.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryTree(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(root, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shots = join(root, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function main(): void {
  copyEntryTree();
  try {
    const dossier = buildDossier(outputDir, CAPS);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
    const kib = (Buffer.byteLength(dossier) / 1024).toFixed(1);
    console.log(`🏮 Lanternfall Duel packaged: dossier.json ${kib} KiB -> ${outputDir}`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`Packaging refused: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
