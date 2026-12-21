# pm2-promise

Use PM2 with `await` or callbacks. The wrapper gives you a separate client and
leaves clients from `require('pm2')` unchanged.

## Install

Version 3 requires Node.js 22 or newer and PM2 7.1.4 or a later 7.x release.
Your application supplies PM2 as a peer dependency.

To try this checkout before publication, run `npm pack` in the repository.
Install the resulting archive from your application directory.

```sh
npm pkg set 'overrides[pm2@7.1.4].semver=7.8.6'
npm install --save-exact pm2@7.1.4 ../pm2-promise/pm2-promise-3.0.0.tgz
```

Once version 3.0.0 reaches npm, replace the archive path with
`pm2-promise@3.0.0`.

PM2 7.1.4 pins `semver` 7.7.2. The first command applies the
[security fix](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) in your
application. npm only reads overrides from the root project's `./package.json`.

## List processes

```js
import pm2 from 'pm2-promise';

await pm2.connect();
try {
  const processes = await pm2.list();
  console.log(processes.map(process => process.name));
} finally {
  await pm2.disconnect();
}
```

CommonJS callers can use `const pm2 = require('pm2-promise')`. Both import
styles return the same client. Calling `connect()` can start a local PM2
daemon. Calling `disconnect()` or `close()` releases this client's connections
and leaves the daemon and its managed processes running.

For a temporary daemon, disconnect all clients before stopping it from a
separate PM2 CLI process. In PM2 7.1.4, calling `killDaemon()` from a
connected client can keep Node running while the socket retries.

## Calling conventions

Omit the final callback to receive a promise from a supported operation.
The promise resolves to the first success value or `undefined` if PM2 supplies
none. A callback error or synchronous throw rejects the promise with the
original error. The wrapper adds no logging.

Pass a callback to keep PM2's return value, synchronous exceptions and every
callback argument.

```js
const pm2 = require('pm2-promise');

pm2.connect(error => {
  if (error) throw error;
  pm2.list((error, processes) => {
    pm2.disconnect();
    if (error) throw error;
    console.log(processes);
  });
});
```

Use `new pm2.custom({ cwd: '/srv/app' })` for a separate client with PM2
constructor options. Clients can still share a daemon.

## Migrating from 2.x

Install the PM2 peer alongside the wrapper. Import `pm2-promise` wherever
you use promises. Version 3 no longer changes the shared PM2 prototype.

The wrapper adapts completion callbacks for process management, queries,
messaging and other operations listed in [index.js](./index.js). Use PM2's
programmatic arguments. CLI display and watch modes may never signal
completion. Methods outside the list keep their native behavior.

## Development

Use npm 12.2.3 with Node.js 22.24.0, 24.24.0 or 26.15.1.

```sh
npm ci --ignore-scripts
npm test
npm audit
```

The tests use Node's built-in runner. The integration test starts and stops
a private PM2 daemon. It skips Windows because PM2 uses shared named pipes
there.

## Releasing

Commit the same version in `./package.json` and `./package-lock.json` on
`master`. Omit build metadata such as `+build.1`. Push a new Git tag that
matches `v` followed by the exact package version. A tag such as `v3.0.0`
publishes to `latest`. A prerelease such as `v3.1.0-beta.1` publishes to `next`.

The [publish workflow](./.github/workflows/publish.yml) checks the tagged
commit against the history of `master`, runs the tests and audit, and previews
the package. Only the release job can use npm trusted publishing. To run the
checks without releasing, run **Publish package** manually on `master`.
