import { createHash, randomUUID } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, relative, resolve, sep } from 'node:path';

const startMarker = '<!-- docs-sync:start -->';
const endMarker = '<!-- docs-sync:end -->';
// The implementation review report belongs to its own writer and must keep its
// exact machine-readable format. Never append generated reference sections to it.
const excludedDocuments = new Set([
  'docs/review/implementation-review.md',
  'docs/review/.implementation-review.pending',
]);
const rulebook = '.specify/memory/constitution.md';
const featureSetting = '.specify/feature.json';
const configFiles = [
  'package.json', 'package-lock.json', 'vite.config.ts', 'tsconfig.json', '.env.example',
  'vercel.json', 'supabase/config.toml', 'AGENTS.md',
];
const sourceExtensions = new Set([
  '.css', '.html', '.js', '.json', '.md', '.mjs', '.svelte', '.svg', '.sql',
  '.toml', '.ts', '.txt', '.webmanifest', '.yaml', '.yml',
]);
const featureTopics = {
  frontend: [/^src\/(?:routes|lib\/(?:components|features|styles))\//, /^static\//, /^src\/service-worker/],
  ui: [/^src\/lib\/(?:components|styles)\//, /\.css$/, /^static\//],
  ux: [/^src\/(?:routes|lib\/features)\//, /^src\/service-worker/],
  database: [/^supabase\//, /^src\/lib\/server\//],
  api: [/^src\/(?:hooks|routes\/)/, /^src\/lib\/server\//],
  backend: [/^src\/(?:hooks|lib\/server\/|routes\/api\/)/, /^supabase\//],
  techstack: [/^(?:package|svelte\.config|vite\.config|tsconfig|vercel|supabase\/config)/],
};
const relevantRules = {
  frontend: ['FR-001', 'FR-014', 'FR-015', 'FR-016', 'SC-006'],
  ui: ['FR-014', 'FR-015'],
  ux: ['FR-002', 'FR-007', 'FR-009', 'FR-010', 'FR-014', 'FR-016'],
  database: ['FR-003', 'FR-004', 'FR-006', 'FR-008', 'FR-009', 'FR-018'],
  api: ['FR-002', 'FR-003', 'FR-006', 'FR-008', 'FR-010', 'FR-013'],
  backend: ['FR-005', 'FR-008', 'FR-009', 'FR-012', 'FR-013', 'FR-018'],
};

const root = process.cwd();
const toPortable = (path) => path.split(sep).join('/');
const hash = (value) => createHash('sha256').update(value).digest('hex');

function getStat(path) {
  try {
    return lstatSync(resolve(root, path));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function filesIn(path) {
  if (!getStat(path)?.isDirectory()) return [];
  const paths = [];
  for (const entry of readdirSync(resolve(root, path), { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const child = path + '/' + entry.name;
    if (entry.isDirectory()) paths.push(...filesIn(child));
    if (entry.isFile()) paths.push(child);
  }
  return paths.sort();
}

const read = (path) => readFileSync(resolve(root, path), 'utf8');

function splitManaged(content, path) {
  const indexes = (marker) => Array.from(content.matchAll(new RegExp('^' + marker + '\\r?$', 'gm')), (match) => match.index);
  const starts = indexes(startMarker);
  const ends = indexes(endMarker);
  if (!starts.length && !ends.length) return { before: content, after: '', exists: false };
  if (starts.length !== 1 || ends.length !== 1 || starts[0] >= ends[0]) {
    throw new Error(path + ' has incomplete or duplicate docs-sync markers.');
  }
  return {
    before: content.slice(0, starts[0]),
    after: content.slice(ends[0] + endMarker.length),
    exists: true,
  };
}

function syncSection(content, section, path) {
  const { before, after, exists } = splitManaged(content, path);
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const rendered = section.replaceAll('\n', eol);
  if (exists) return before + rendered + after;
  const separator = content.endsWith(eol + eol) ? '' : content.endsWith(eol) ? eol : eol + eol;
  return content + separator + rendered + eol;
}

function href(from, to) {
  return toPortable(relative(dirname(from), to))
    .split('/')
    .map((segment) =>
      encodeURIComponent(segment).replace(/[()]/g, (char) => (char === '(' ? '%28' : '%29'))
    )
    .join('/');
}

function managedSection(path, sources, examples, evidence) {
  const topic = path.split('/').at(-1).replace(/\.md$/, '');
  const matcher = featureTopics[topic];
  const inputs = matcher ? sources.filter(({ path: file }) => matcher.some((pattern) => pattern.test(file))) : sources;
  const summary = [
    startMarker,
    '## Generated project references',
    '',
    'Refreshed by the local documentation sync. Update the business rule and linked specification requirement when clinic policy changes.',
    '',
    '- [Project rulebook](' + href(path, rulebook) + ') · version ' + evidence.version +
      ' · revision ' + evidence.governanceRevision + '.',
  ];
  if (path !== evidence.specPath) {
    summary.push('- [Approved feature specification](' + href(path, evidence.specPath) + ') · revision ' + evidence.revision + '.');
  }
  if (inputs.length) {
    summary.push('- Code inputs: ' + inputs.length + ' · revision ' + hash(JSON.stringify(inputs)).slice(0, 12) + '.');
    summary.push('', ...inputs.slice(0, 12).map(({ path: file }) => '- [`' + file + '`](' + href(path, file) + ')'));
    if (inputs.length > 12) summary.push('- ' + (inputs.length - 12) + ' more matching files included in the revision.');
  } else {
    summary.push('- Code inputs: none in this area yet.');
  }

  const ruleIds = new Set(relevantRules[topic]);
  const ruleLines = evidence.rules.filter(({ id }) => ruleIds.has(id)).map(({ line }) => line);
  if (ruleLines.length) summary.push('', '### Related approved rule text', '', ...ruleLines);

  for (const file of examples.filter((file) => file.startsWith('examples/' + topic + '/') || file.startsWith('examples/shared/'))) {
    const example = read(file).trimEnd();
    if (example.includes(startMarker) || example.includes(endMarker)) {
      throw new Error(file + ' contains a reserved documentation sync marker.');
    }
    const fence = '`'.repeat(Math.max(3, ...Array.from(example.matchAll(/\x60+/g), (match) => match[0].length + 1)));
    summary.push('', '### Example from [' + file + '](' + href(path, file) + ')', '', fence + extname(file).slice(1), example, fence);
  }
  summary.push('', endMarker);
  return summary.join('\n');
}

function collectEvidence() {
  const featureDirectory = JSON.parse(read(featureSetting)).feature_directory;
  if (typeof featureDirectory !== 'string' || featureDirectory !== 'docs/implementation') {
    throw new Error(featureSetting + ' must point to docs/implementation.');
  }
  if (!getStat('docs')?.isDirectory() || !getStat('docs/implementation')?.isDirectory() ||
      !getStat(featureDirectory)?.isDirectory()) {
    throw new Error('The configured feature folder must be inside the real docs directory.');
  }
  const specPath = featureDirectory + '/phase00-setup.md';
  if (!getStat(specPath)?.isFile()) throw new Error(specPath + ' is missing.');
  const spec = splitManaged(read(specPath), specPath);
  const authoredSpec = spec.before + spec.after;
  const rules = Array.from(authoredSpec.matchAll(/^- \*\*((?:FR|SC)-\d{3})\*\* .+$/gm), (match) => ({
    id: match[1],
    line: match[0].trimEnd(),
  }));
  const governance = read(rulebook);
  const version = governance.match(/^\*\*Version\*\*:\s*([^\s|]+)/m)?.[1] ?? 'unrecorded';
  return {
    specPath,
    rules,
    version,
    governanceRevision: hash(governance).slice(0, 12),
    revision: hash(authoredSpec.trimEnd()).slice(0, 12),
  };
}

function synchronize(check) {
  const evidence = collectEvidence();
  const sourcePaths = [
    ...configFiles.filter((path) => getStat(path)?.isFile()),
    ...['src', 'supabase', 'tests', 'static'].flatMap(filesIn)
      .filter((path) => sourceExtensions.has(extname(path))),
  ].sort();
  const sources = Array.from(new Set(sourcePaths), (path) => ({
    path,
    revision: hash(readFileSync(resolve(root, path))),
  }));
  const examples = filesIn('examples').filter((path) => sourceExtensions.has(extname(path)));
  const changes = [];
  for (const path of filesIn('docs').filter(
    (file) => file.endsWith('.md') && !excludedDocuments.has(file)
  )) {
    const previous = read(path);
    const next = syncSection(previous, managedSection(path, sources, examples, evidence), path);
    if (next !== previous) changes.push({ path, previous, next });
  }
  if (check) {
    for (const { path } of changes) console.error('Out of date: ' + path);
    process.exitCode = changes.length ? 1 : 0;
    if (!changes.length) console.log('Documentation is in sync.');
    return;
  }
  for (const { path, previous, next } of changes) {
    if (read(path) !== previous) throw new Error(path + ' changed during sync. Retry the update.');
    const temp = resolve(root, path + '.docs-sync-' + randomUUID());
    try {
      writeFileSync(temp, next, { flag: 'wx' });
      renameSync(temp, resolve(root, path));
    } finally {
      rmSync(temp, { force: true });
    }
  }
  if (changes.length) console.log('Updated ' + changes.length + ' documentation file(s).');
}

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && !['--check', '--watch'].includes(args[0]))) {
  console.error('Usage: node scripts/sync-docs.mjs [--check | --watch]');
  process.exitCode = 1;
} else if (args[0] === '--watch') {
  let lastError;
  const refresh = () => {
    try {
      synchronize(false);
      lastError = undefined;
    } catch (error) {
      if (error.message !== lastError) console.error(error.message);
      lastError = error.message;
    }
  };
  refresh();
  console.log('Watching local code, approved rules, and examples. Press Ctrl+C to stop.');
  setInterval(refresh, 1500);
} else {
  try {
    synchronize(args[0] === '--check');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
