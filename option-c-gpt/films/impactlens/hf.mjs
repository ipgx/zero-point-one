// Runs the cached HyperFrames CLI (0.9.65) offline: no update check, no telemetry, and every network connection from the
// CLI's Node processes to anything but this machine is refused. Fonts (assets/fonts) and GSAP (the CLI's vendored copy) are local.
// Usage, from this folder: node hf.mjs <command> [args...]      e.g. node hf.mjs check --json
// Set HYPERFRAMES_CLI first: the path of hyperframes/bin/hyperframes.mjs in a local install or the npx cache.
import { spawnSync } from 'node:child_process';
import net from 'node:net';

const HF = process.env.HYPERFRAMES_CLI;

if (process.env.HF_OFFLINE_GUARD) {
  // Preloaded into the CLI with --import. Every TCP/TLS client (fetch, http, https, ws) goes through Socket#connect.
  const local = (h) => h === 'localhost' || h === '::1' || h === '[::1]' || /^127\./.test(h);
  const connect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function (...args) {
    const o = Array.isArray(args[0]) ? args[0][0] : args[0];
    const host = o && typeof o === 'object' ? (o.path ? null : o.host ?? 'localhost')
      : /^\d+$/.test(String(o)) ? (typeof args[1] === 'string' ? args[1] : 'localhost') : null; // null = a pipe
    if (host !== null && !local(host)) {
      console.error(`[offline-guard] refused a connection to ${host}`);
      process.nextTick(() => this.destroy(new Error(`offline-guard: ${host} refused`)));
      return this;
    }
    return connect.apply(this, args);
  };
  // fetch() is refused before any lookup, and the log names the full URL, so a blocked request can be traced to its cause
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const url = String(input?.url ?? input);
    let host = '';
    try { host = new URL(url).hostname; } catch {}
    if (host && !local(host)) {
      console.error(`[offline-guard] refused fetch ${url}`);
      return Promise.reject(new TypeError(`offline-guard: ${host} refused`));
    }
    return realFetch(input, init);
  };
} else {
  if (!HF) { console.error('Set HYPERFRAMES_CLI to the path of hyperframes/bin/hyperframes.mjs'); process.exit(1); }
  const env = {
    ...process.env, HF_OFFLINE_GUARD: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1',
    NODE_OPTIONS: `--import=${import.meta.url} ${process.env.NODE_OPTIONS ?? ''}`.trim(),
  };
  const r = spawnSync(process.execPath, [HF, ...process.argv.slice(2)], { stdio: 'inherit', env });
  process.exit(r.status ?? 1);
}
