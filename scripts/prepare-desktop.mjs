import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.join(projectRoot, 'desktop-dist');
// The upstream main branch ships as a single-page app with one JavaScript file.
const frontendFiles = ['index.html', 'styles.css', 'app.js'];

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });

for (const file of frontendFiles) {
  await cp(path.join(projectRoot, file), path.join(outputDir, file));
}

console.log(`Prepared Tauri frontend in ${path.relative(projectRoot, outputDir)}`);
