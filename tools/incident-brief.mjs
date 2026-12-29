import { readFile } from 'node:fs/promises';
import { incidentBrief } from '../controller/brief.mjs';

async function input() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 512000) throw Error('Size');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

try {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== '--demo')) throw Error('Arguments');
  const text = args.length
    ? await readFile(new URL('../examples/brief.json', import.meta.url), 'utf8')
    : await input();
  const result = incidentBrief(JSON.parse(text));
  console.log(JSON.stringify(result, null, 2));
} catch {
  console.error(
    'Cannot prepare brief. Check input size, alert shape, observation rows and history IDs. Use --demo for an example.',
  );
  process.exitCode = 1;
}
