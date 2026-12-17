const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { spawn } = require('node:child_process');
const { Status } = require('@strafechat/strafe.js');
const color = require('./colorCodes.js').default;

const WATCHDOG_MS = 30_000;
const STUCK_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const MIN_RESTART_GAP_MS = 20_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const log = (message) => console.log(color('%', `%e[Supervisor]%7 :: ${message}`));

export function relaunch(reason) {
  log(`Restarting the bot process (${reason})`);

  try {
    const child = spawn(process.execPath, process.argv.slice(1), {
      stdio: 'inherit',
      env: process.env,
    });

    child.on('error', (error) => {
      log(`Could not start a replacement process: ${error?.message ?? error}`);
      process.exit(1);
    });
    child.unref();
    setTimeout(() => process.exit(0), 1500).unref?.();
  } catch (error) {
    log(`Could not start a replacement process: ${error?.message ?? error}`);
    process.exit(1);
  }
}

export async function loginWithRetry(client, token, attempts = 5) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await client.login(token);
    } catch (error) {
      if (error?.code === 'TokenInvalid') throw error;
      log(`Login failed (attempt ${attempt}/${attempts}): ${error?.message ?? error}`);
      if (attempt === attempts) throw error;
      await sleep(Math.min(60_000, 5_000 * attempt));
    }
  }

  return null;
}

export function installSupervisor(client, token) {
  let restarting = false;
  let lastReady = Date.now();
  let lastRestart = 0;

  const markReady = () => {
    lastReady = Date.now();
  };

  client.on('clientReady', markReady);
  client.on('gatewayReady', markReady);

  async function relogin(reason) {
    if (restarting) return false;
    if (Date.now() - lastRestart < MIN_RESTART_GAP_MS) return false;

    restarting = true;
    lastRestart = Date.now();

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      log(`${reason} - reconnecting (attempt ${attempt}/${MAX_ATTEMPTS})`);
      await client.destroy().catch(() => {});

      const wait = Math.min(60_000, 2_000 * 2 ** (attempt - 1));
      await sleep(wait);

      try {
        await client.login(token);
        log('Reconnected to the gateway');
        restarting = false;
        lastReady = Date.now();
        return true;
      } catch (error) {
        if (error?.code === 'TokenInvalid') {
          log('The instance refused the token; check TOKEN. Not restarting.');
          process.exit(1);
        }
        log(`Reconnect failed: ${error?.message ?? error}`);
      }
    }

    restarting = false;
    relaunch('could not reconnect to the gateway');
    return false;
  }

  client.on('invalidated', (reason) => {
    log(`Session invalidated (${reason ?? 'unknown reason'})`);
    void relogin('invalidated');
  });

  client.on('error', (error) => {
    if (client.isReady()) return;
    log(`Error while disconnected: ${error?.message ?? error}`);
  });

  const timer = setInterval(() => {
    if (restarting) return;

    const status = client.ws?.status;

    if (status === Status.Ready) {
      lastReady = Date.now();
      return;
    }

    if (status === Status.Idle || status === Status.Disconnected) {
      void relogin('gateway stopped');
      return;
    }

    
    
    if (Date.now() - lastReady > STUCK_MS) {
      void relogin('gateway stuck');
    }
  }, WATCHDOG_MS);
  timer.unref?.();

  return {
    relogin,
    markReady,
    stop: () => clearInterval(timer),
  };
}
