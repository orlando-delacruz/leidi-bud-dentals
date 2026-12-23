import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./sync-docs.mjs', import.meta.url));
const feature = 'docs/implementation';
const originalSpec = '# Specification\n\n- **FR-008** Staff can reschedule.\n';

async function workspace(t) {
  const tempRoot = await realpath(tmpdir());
  const root = await mkdtemp(join(tempRoot, 'leidi-docs-test-'));
  t.after(async () => {
    const target = await realpath(root);
    assert.equal(dirname(target), tempRoot);
    assert.match(basename(target), /^leidi-docs-test-/);
    await rm(target, { recursive: true, force: true });
  });
  const write = async (path, content) => {
    const file = join(root, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
  };
  const read = (path) => readFile(join(root, path), 'utf8');
  const run = (...args) => spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: 'utf8',
  });
  await write('.specify/feature.json', JSON.stringify({ feature_directory: feature }));
  await write('.specify/memory/constitution.md', '# Rules\n\n**Version**: 1.0.0\n');
  await write(`${feature}/phase00-setup.md`, originalSpec);
  await write('docs/backend.md', '# Backend\r\n\r\nKeep this prose.\r\n\r\n- [x] Approved check\r\n');
  return { root, write, read, run };
}

test('sync reflects code, approved wording, and examples while keeping authored text', async (t) => {
  const { write, read, run } = await workspace(t);
  await write('src/lib/server/booking.ts', 'export const revision = 1;');
  await write('examples/backend/booking.ts', 'const reference = "DEMO-1";\n');
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  const initial = await read('docs/backend.md');
  assert.ok(initial.startsWith('# Backend\r\n\r\nKeep this prose.\r\n\r\n- [x] Approved check\r\n'));
  assert.match(initial, /src\/lib\/server\/booking\.ts/);
  assert.match(initial, /Staff can reschedule/);
  assert.match(initial, /const reference = "DEMO-1";/);
  assert.equal(run('--check').status, 0);

  await write('src/lib/server/booking.ts', 'export const revision = 2;');
  assert.equal(run('--check').status, 1);
  assert.equal(await read('docs/backend.md'), initial);
  assert.equal(run().status, 0);
  assert.notEqual(await read('docs/backend.md'), initial);

  await write(`${feature}/phase00-setup.md`, originalSpec.replace('can reschedule', 'can reschedule after review'));
  await write('examples/backend/booking.ts', 'const reference = "DEMO-2";\n');
  assert.equal(run().status, 0);
  const updated = await read('docs/backend.md');
  assert.match(updated, /can reschedule after review/);
  assert.match(updated, /DEMO-2/);
  assert.doesNotMatch(updated, /DEMO-1/);
  assert.equal(run('--check').status, 0);
});

test('a broken managed section stops synchronization before writing documents', async (t) => {
  const { write, read, run } = await workspace(t);
  await write('docs/backend.md', '# Backend\n<!-- docs-sync:start -->\nKeep this.\n');
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /docs\/backend\.md.*markers/i);
  assert.equal(await read('docs/backend.md'), '# Backend\n<!-- docs-sync:start -->\nKeep this.\n');
  assert.equal(await read(`${feature}/phase00-setup.md`), originalSpec);
});

test('sync leaves the canonical implementation review report untouched', async (t) => {
  const { write, read, run } = await workspace(t);
  const report =
    '# Implementation review\r\n\r\n## Executive summary\r\n\r\nSentinel report content.\r\n\r\n' +
    '<!-- implementation-review:v1\r\n{"findings":[],"history":[]}\r\n-->\r\n';
  await write('docs/review/implementation-review.md', report);
  await write('src/lib/server/review.ts', 'export const revision = 1;');

  const first = run();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(await read('docs/review/implementation-review.md'), report);
  assert.doesNotMatch(await read('docs/review/implementation-review.md'), /docs-sync:start/);
  assert.equal(run('--check').status, 0);
});

test('watch refreshes the docs when a source file is added', async (t) => {
  const { root, write, read, run } = await workspace(t);
  assert.equal(run().status, 0);
  const child = spawn(process.execPath, [script, '--watch'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] });
  const closed = once(child, 'close');
  try {
    const output = await Promise.race([
      once(child.stdout, 'data').then(([chunk]) => chunk.toString()),
      closed.then(() => ''),
      delay(5000, '', { ref: false }),
    ]);
    assert.match(output, /Watching local code/);
    await write('src/lib/server/closure.ts', 'export const closure = true;');
    for (let attempt = 0; attempt < 40; attempt += 1) {
      if ((await read('docs/backend.md')).includes('src/lib/server/closure.ts')) return;
      if (child.exitCode !== null) break;
      await delay(200);
    }
    assert.fail('watch did not update the backend guide after adding the source file');
  } finally {
    child.kill();
    await closed;
  }
});
