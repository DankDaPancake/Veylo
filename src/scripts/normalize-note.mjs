import { readFile } from 'node:fs/promises';
import { normalizeNote } from '../lib/ai/note-normalization/index.ts';
import { NOTE_NORMALIZATION_RUNTIME_CONFIG } from '../lib/ai/note-normalization/runtime-config.ts';

const usage = 'Usage: node scripts/normalize-note.mjs --input <synthetic-input.json> [--endpoint <loopback-or-openrouter-url>]\n';

function parseOptions(argv) {
  if (argv.length === 1 && argv[0] === '--help') return { help: true };
  const options = {};
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (!['--input', '--endpoint'].includes(flag) || !value || value.startsWith('--') ||
      Object.hasOwn(options, flag)) throw new Error('Invalid arguments');
    options[flag] = value;
  }
  if (!options['--input']) throw new Error('Missing arguments');
  return { ...options, '--endpoint': options['--endpoint'] ?? NOTE_NORMALIZATION_RUNTIME_CONFIG.endpoint };
}

async function main() {
  let options;
  try {
    options = parseOptions(process.argv.slice(2));
  } catch {
    process.stderr.write(usage);
    return 2;
  }
  if (options.help) {
    process.stdout.write(usage);
    return 0;
  }
  let input;
  try {
    input = JSON.parse(await readFile(options['--input'], 'utf8'));
  } catch {
    process.stderr.write('Input file must be readable UTF-8 JSON.\n');
    return 2;
  }
  const result = await normalizeNote(input, { endpoint: options['--endpoint'] });
  process.stdout.write(`${JSON.stringify(result)}\n`);
  return result.status === 'error' ? 1 : 0;
}

main().then((code) => { process.exitCode = code; }).catch(() => {
  process.stderr.write('Normalization failed before a result could be produced.\n');
  process.exitCode = 1;
});
