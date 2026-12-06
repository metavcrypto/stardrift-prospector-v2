// Hand-in program for StarDrift Prospector (Node 22, standard library only).
// It copies game/ and screenshots/ into the output directory and writes the
// dossier the judge reads, using the kit's vendored library unchanged.
// Outside the grader, point MAKEFUN_OUTPUT_DIR at a local directory:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty. buildDossier refuses an entry that
// breaks one, which is cheaper to learn here than at the gate.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`dossier.json written: ${dossier.length} bytes`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: buildDossier refused the entry: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
