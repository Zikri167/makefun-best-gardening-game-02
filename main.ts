// main.ts — builds the submission output for Four Seasons Garden.
// Copies game/ and screenshots/ into the output directory, then writes
// dossier.json with the vendored makefun-game helper. Node 22, stdlib only.
import { cpSync, mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(name: string): void {
  const from = join(repoDir, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ directory next to main.ts`);
  cpSync(from, join(outputDir, name), { recursive: true });
}

function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return n;
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  copyTree('game');
  copyTree('screenshots');

  const dossier = buildDossier(repoDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const gameFiles = countFiles(join(outputDir, 'game'));
  const shots = readdirSync(join(outputDir, 'screenshots')).filter((f) => f.endsWith('.jpg')).length;
  console.log(`Four Seasons Garden build complete:`);
  console.log(`  edition: v3 season-calendar build`);
  console.log(`  game files copied: ${gameFiles}`);
  console.log(`  screenshots copied: ${shots}`);
  console.log(`  dossier.json: ${dossier.byteLength} bytes (${(dossier.byteLength / 1024).toFixed(1)} KiB) -> ${outputDir}`);
  console.log(`  scenes: cover, rain, harvest, winter (seed 7)`);
}

try {
  main();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier failed [${err.limit ?? 'dossier'}]: ${err.message}`);
  } else {
    console.error(`build failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exitCode = 1;
}
