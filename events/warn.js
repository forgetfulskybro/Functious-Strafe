const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const color = require('../functions/colorCodes.js').default;

export default async (client, message) => {
  console.log(color('%', `%e[Gateway]%7 :: ${message}`));
};
