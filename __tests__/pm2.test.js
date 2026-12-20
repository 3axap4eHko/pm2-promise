'use strict';

const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { existsSync, mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { promisify } = require('node:util');

const run = promisify(execFile);

test('PM2 clients share an isolated daemon without changing the native API', {
  skip: process.platform === 'win32' && 'PM2 uses shared named pipes on Windows',
}, async t => {
  // PM2 reads socket overrides at import time, independently of PM2_HOME.
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('PM2_')) Reflect.deleteProperty(process.env, key);
  }
  const home = mkdtempSync(join(tmpdir(), 'pm2-promise-'));
  process.env.PM2_HOME = home;
  process.env.PM2_NO_INTERACTION = 'true';
  const env = { ...process.env };
  t.after(async () => {
    // PM2 7.1.4 retries RPC forever if the client kills its own daemon.
    const pid = join(home, 'pm2.pid');
    if (existsSync(pid)) {
      await run(process.execPath, [require.resolve('pm2/bin/pm2'), 'kill'], { env });
      assert.equal(existsSync(pid), false);
    }
    rmSync(home, { recursive: true, force: true });
  });

  const native = require('pm2');
  const original = Object.getOwnPropertyDescriptors(native.custom.prototype);
  const pm2 = require('..');
  assert.deepEqual(Object.getOwnPropertyDescriptors(native.custom.prototype), original);
  assert.ok(pm2 instanceof native.custom);
  assert.equal(pm2.exitCli(0), false);
  assert.equal(pm2.pm2_home, home);

  const connection = await pm2.connect();
  try {
    assert.equal(connection.pm2_home, home);
    assert.equal(connection.new_pm2_instance, true);
    assert.deepEqual(await pm2.list(), []);
    assert.equal(await pm2.remoteV2('getVersion', {}), require('pm2/package.json').version);
    const client = new pm2.custom({ cwd: home });
    assert.equal(client.cwd, home);
    await client.connect();
    try {
      const bus = await client.launchBus();
      assert.equal(typeof bus.on, 'function');
      assert.deepEqual(await client.getPID(), []);
    } finally {
      await client.close();
    }
    assert.deepEqual(await pm2.list(), []);
  } finally {
    await pm2.disconnect();
  }
});
