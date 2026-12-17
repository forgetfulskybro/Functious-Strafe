const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const color = require('../functions/colorCodes.js').default;

export default async (_client, reason) => {
  
  console.log(color('%', `%4[Gateway]%7 :: Session invalidated (${reason}) - reconnecting`));
};
