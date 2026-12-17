const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const color = require('../functions/colorCodes.js').default;

export default async (client, error) => {
  console.log(color('%', '%4[Error_Handling]%7 :: Client/Websocket Error%c'));
  console.error(error);
};
