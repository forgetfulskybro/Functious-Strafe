const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { readdirSync } = require('node:fs');
const { fileURLToPath } = require('node:url');
const color = require('../functions/colorCodes.js').default;

export default async (client) => {
  const dir = fileURLToPath(new URL('../events', import.meta.url));
  const events = readdirSync(dir).filter((file) => file.endsWith('.js'));

  for (const file of events) {
    const name = file.split('.')[0];
    const evt = require(`../events/${file}`).default;
    client.event.set(name, evt.bind(null, client));
    client.on(name, evt.bind(null, client));
  }

  console.log(color('%', `%b[Event_Handler]%7 :: Loaded %e${client.event.size} %7events`));
};
