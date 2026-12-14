import color from '../functions/colorCodes.js';

export default async (_client, reason) => {
  
  console.log(color('%', `%4[Gateway]%7 :: Session invalidated (${reason}) - reconnecting`));
};
