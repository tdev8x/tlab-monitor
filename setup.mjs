import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const token = () => randomBytes(32).toString('hex');
function create(file, content, mode = 0o600) {
  try {
    writeFileSync(file, content, { flag: 'wx', mode });
    console.log('Created', file);
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    console.log('Kept', file);
  }
}

mkdirSync('secrets', { recursive: true, mode: 0o700 });
const dir = lstatSync('secrets');
if (!dir.isDirectory() || (process.platform !== 'win32' && dir.mode & 0o077)) {
  throw new Error('Use a private secrets directory (0700)');
}
// Different container UIDs read individual files via Compose bind mounts.
for (const name of ['ingest', 'approve', 'read', 'db_app'])
  create('secrets/' + name, token(), 0o444);
create(
  '.env',
  readFileSync('.env.example', 'utf8').replace(/^DB_PASSWORD=$/m, 'DB_PASSWORD=' + token()),
);
create('targets.json', '{}\n', 0o644);
