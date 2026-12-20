'use strict';

const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { test } = require('node:test');
const { promisify } = require('node:util');

const run = promisify(execFile);

test('npm pack includes only the entry point, README and manifest', {
  skip: !process.env.npm_execpath && 'run with npm test to check the npm archive',
}, async () => {
  const { stdout } = await run(process.execPath, [
    process.env.npm_execpath, 'pack', '--dry-run', '--json', '--ignore-scripts',
  ]);
  const [archive] = Object.values(JSON.parse(stdout));
  assert.deepEqual(archive.files.map(file => file.path).sort(), [
    'README.md', 'index.js', 'package.json',
  ]);
});
