const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { readdirSync } = require('node:fs');
const { fileURLToPath } = require('node:url');
const color = require('../functions/colorCodes.js').default;

export default async (client) => {
  const dir = fileURLToPath(new URL('../commands', import.meta.url));
  const commands = readdirSync(dir).filter((file) => file.endsWith('.js'));

  for (const file of commands) {
    const pull = require(`../commands/${file}`).default;
    client.commands.set(pull.config.name, pull);
    if (pull.config.aliases) pull.config.aliases.forEach((alias) => client.aliases.set(alias, pull.config.name));
  }

  console.log(color('%', `%b[Command_Handler]%7 :: Loaded %e${client.commands.size} %7commands`));
};
