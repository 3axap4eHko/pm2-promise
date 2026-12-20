'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');

class Client {
  constructor(options = {}) {
    this.options = options;
  }

  list(callback) {
    queueMicrotask(() => callback(null, this.options, 'extra'));
    return this;
  }

  start(script, options, callback) {
    callback(null, [script, options], this);
    return this;
  }

  stop(error, callback) {
    queueMicrotask(() => callback(error));
  }

  restart(error) {
    throw error;
  }

  close(callback) {
    callback();
  }

  exitCli() {
    return false;
  }

  get status() {
    return this.options.status;
  }
}

const original = Object.getOwnPropertyDescriptors(Client.prototype);
require.cache[require.resolve('pm2')] = { loaded: true, exports: { custom: Client } };
const pm2 = require('..');

test('loading the wrapper leaves the PM2 prototype and constructor intact', () => {
  assert.deepEqual(Object.getOwnPropertyDescriptors(Client.prototype), original);
  assert.equal(pm2.constructor, pm2.custom);
  assert.ok(pm2 instanceof Client);
});

test('require and default import share a client', async () => {
  assert.equal((await import('../index.js')).default, pm2);
});

test('PM2 can still dispatch methods by arity', () => {
  assert.equal(pm2.list.length, 1);
  assert.equal(pm2.start.length, 3);
});

test('custom clients preserve their own options, receiver and synchronous members', async () => {
  const options = { status: 'ready' };
  const client = new pm2.custom(options);
  assert.equal(client.status, 'ready');
  assert.equal(client.exitCli(), false);
  assert.equal(await client.list(), options);
  assert.notEqual(await pm2.list(), options);
});

test('promise calls resolve the first result, including falsy and missing values', async () => {
  const result = pm2.start('app.js', false);
  assert.ok(result instanceof Promise);
  assert.deepEqual(await result, ['app.js', false]);
  assert.equal(await new pm2.custom(false).list(), false);
  assert.equal(await pm2.close(), undefined);
});

test('callback calls preserve the return value, arguments and synchronous exceptions', t => {
  const options = { instances: 2 };
  const callback = t.mock.fn();
  assert.equal(pm2.start('app.js', options, callback), pm2);
  assert.deepEqual(callback.mock.calls[0].arguments, [null, ['app.js', options], pm2]);
  const error = new Error('invalid options');
  assert.throws(() => pm2.restart(error, callback), e => e === error);
  assert.equal(callback.mock.callCount(), 1);
});

test('promise calls reject the original error once without logging', async t => {
  const log = t.mock.method(console, 'error', () => {});
  const error = new Error('failed');
  await assert.rejects(pm2.stop(error), e => e === error);
  await assert.rejects(pm2.restart(error), e => e === error);
  assert.equal(log.mock.callCount(), 0);
});
