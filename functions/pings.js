const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const mongoose = require('mongoose');

export default async function pings(client) {
  const start = Date.now();
  let databasePing = null;

  try {
    if (mongoose.connection.db) {
      await mongoose.connection.db.admin().ping();
      databasePing = Date.now() - start;
    }
  } catch {
    databasePing = null;
  }

  return {
    gatewayPing: typeof client.ws?.ping === 'number' ? client.ws.ping : -1,
    databasePing,
  };
}

export function startPingReporter(client, intervalMs = 60_000) {
  if (!client?.vanta?.measure) return null;
  if (client.pingReporter) return client.pingReporter;

  let running = false;

  const report = async () => {
    if (running) return;
    running = true;

    try {
      const { gatewayPing, databasePing } = await pings(client);
      const memory = Number((process.memoryUsage().heapUsed / 1048576).toFixed(2));
      const measurements = [];

      if (typeof gatewayPing === 'number' && gatewayPing >= 0) {
        measurements.push({
          name: 'ping.gateway',
          value: gatewayPing,
          unit: 'ms',
          tags: { type: 'gateway' },
        });
      }

      if (typeof databasePing === 'number') {
        measurements.push({
          name: 'ping.db',
          value: databasePing,
          unit: 'ms',
          tags: { type: 'database' },
        });
      }

      measurements.push({
        name: 'ping.memory',
        value: memory,
        unit: 'MB',
        tags: { type: 'memory' },
      });

      await Promise.allSettled(
        measurements.map((measurement) => client.vanta.measure(measurement)),
      );
    } catch (err) {
      console.error('[pings] Failed to report metrics:', err);
    } finally {
      running = false;
    }
  };

  void report();
  const timer = setInterval(() => void report(), intervalMs);
  timer.unref?.();

  client.pingReporter = { report, stop: () => clearInterval(timer) };
  return client.pingReporter;
}
