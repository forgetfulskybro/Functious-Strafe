const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const color = require('../functions/colorCodes.js').default;

export default async (client) => {
  console.log(color('%', '%e[Gateway]%7 :: Connection dropped, reconnecting'));
};
