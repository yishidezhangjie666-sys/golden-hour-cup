import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const source = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const captures = join(source, 'screenshots');
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const renders = existsSync(captures)
    ? readdirSync(captures, { withFileTypes: true }).filter(entry => !entry.name.startsWith('.'))
    : [];
  if (renders.length < 3 || renders.length > 4 || renders.some(entry => !entry.isFile())) {
    throw new Error('Add 3 or 4 real browser renders from shots.json under screenshots/ before building the submission dossier.');
  }
  mkdirSync(output, { recursive: true });
  cpSync(join(source, 'game'), join(output, 'game'), { recursive: true });
  mkdirSync(join(output, 'screenshots'), { recursive: true });
  for (const { name } of renders) cpSync(join(captures, name), join(output, 'screenshots', name));
  const dossier = buildDossier(output, caps);
  writeFileSync(join(output, 'dossier.json'), dossier);
} catch (error) {
  console.error(`Golden Hour Cup packaging: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
