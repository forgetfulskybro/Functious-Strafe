const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

require('dotenv/config');
const { Client, Collection } = require('@strafechat/strafe.js');
const ReactionCollector = require('./functions/reactionCollector.js').default;
const DatabaseHandler = require('./handlers/database.js').default;
const { installSupervisor, loginWithRetry, relaunch } = require('./functions/supervisor.js');
const config = require('./config.js').default;
const color = require('./functions/colorCodes.js').default;
const VantaHandler = require('./handlers/vanta.js').default;
const { startPingReporter } = require('./functions/pings.js');

const client = new Client({
  instance: process.env.STRAFE_INSTANCE || 'app.strafe.chat',
  presence: { status: 'online', customStatus: 'Looking for f!help' },
});

client.config = config;

if (process.env.VANTA && process.env.VANTA !== 'null' && process.env.VANTA.trim() !== '') {
  client.vanta = new VantaHandler({
    apiKey: process.env.VANTA,
    source: 'bot',
    debug: false,
  });
  client.vanta
    .start({
      heartbeat: { slug: 'bot', intervalMs: 60_000, graceMs: 30_000 },
    })
    .then(() => startPingReporter(client))
    .catch(() => {});
} else {
  const noop = async () => null;
  client.vanta = new Proxy({}, { get: () => noop });
}

client.database = new DatabaseHandler(process.env.MONGODB);
client.database.connectToDatabase();
client.database.cacheSweeper(client);
client.createReactionCollector = (options) => new ReactionCollector(client, options);

[
  'used',
  'timeout',
  'messageCollector',
  'messageEdit',
  'reactions',
  'paginate',
  'polls',
  'observedVoiceUsers',
  'observedVoiceBots',
  'scheduleCollector',
  'stickyCollector',
  'reloadSelection',
  'manageVC',
  'formSessions',
].forEach((x) => (client[x] = new Map()));
['aliases', 'commands', 'event', 'functions', 'reactionCollectors'].forEach((x) => (client[x] = new Collection()));

for (const handler of ['command', 'event', 'function']) {
  const mod = require(`./handlers/${handler}.js`);
  await mod.default(client);
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    Promise.resolve(client.vanta?.stop?.())
      .catch(() => {})
      .then(() => client.destroy())
      .catch(() => {})
      .finally(() => process.exit(0));
  });
}

process.on('unhandledRejection', (reason) => {
  console.log(color('%', '%4[Error_Handling]%7 :: Unhandled Rejection/Catch%c'));
  console.log(reason);
});
process.on('uncaughtException', (err) => {
  console.log(color('%', '%4[Error_Handling]%7 :: Uncaught Exception/Catch%c'));
  console.log(err);
  
  relaunch('uncaught exception');
});
process.on('uncaughtExceptionMonitor', (err) => {
  console.log(color('%', '%4[Error_Handling]%7 :: Uncaught Exception/Catch (MONITOR)%c'));
  console.log(err);
});

await loginWithRetry(client, process.env.TOKEN);

installSupervisor(client, process.env.TOKEN);
