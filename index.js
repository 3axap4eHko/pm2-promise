'use strict';

const { promisify } = require('node:util');
const { custom: PM2 } = require('pm2');

class PromiseClient extends PM2 {}

// PM2 also exposes CLI commands that never call a completion callback.
const callbackMethods = [
  'connect', 'disconnect', 'close', 'destroy', 'killDaemon', 'kill',
  'launchBus', 'launchModules', 'ping', 'getVersion', 'update', 'deepUpdate',
  'start', 'stop', 'restart', 'reload', 'delete', 'reset', 'scale',
  'list', 'describe', 'getPID', 'getProcessIdByName', 'profile',
  'sendDataToProcessId', 'sendSignalToProcessId', 'sendSignalToProcessName',
  'sendLineToStdin', 'msgProcess', 'trigger', 'attach', 'remote', 'remoteV2',
  'flush', 'reloadLogs', 'logrotate', 'dump', 'autodump', 'clearDump', 'resurrect',
  'startup', 'uninstallStartup', 'serve', 'deploy',
  'get', 'set', 'unset', 'multiset', 'conf',
  'install', 'uninstall', 'autoinstall', 'launchAll', 'deleteModule',
  'package', 'publish', 'generateModuleSample',
  'pullCommitId', 'pullAndRestart', 'pullAndReload', 'backward', 'forward',
  'link', 'agentInfos', 'killAgent', 'clearSetup', 'minimumSetup',
];

for (const name of callbackMethods) {
  const descriptor = Object.getOwnPropertyDescriptor(PM2.prototype, name);
  if (typeof descriptor?.value !== 'function') continue;

  const asPromise = promisify(descriptor.value);
  // PM2's remoteV2 dispatches based on the original method's length.
  descriptor.value = new Proxy(descriptor.value, {
    apply(method, receiver, args) {
      const call = typeof args.at(-1) === 'function' ? method : asPromise;
      return Reflect.apply(call, receiver, args);
    },
  });
  Object.defineProperty(PromiseClient.prototype, name, descriptor);
}

module.exports = new PromiseClient();
module.exports.custom = PromiseClient;
