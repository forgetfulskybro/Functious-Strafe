const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { readdirSync } = require('node:fs');
const { fileURLToPath } = require('node:url');
const color = require('../functions/colorCodes.js').default;

export default async (client) => {
  const dir = fileURLToPath(new URL('../functions', import.meta.url));
  const functions = readdirSync(dir).filter((file) => file.endsWith('.js'));

  for (const file of functions) {
    const fn = require(`../functions/${file}`).default;
    client.functions.set(file.split('.')[0], fn);
  }

  console.log(color('%', `%b[Function_Handler]%7 :: Loaded %e${client.functions.size} %7functions`));
};
