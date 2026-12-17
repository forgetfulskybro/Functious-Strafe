const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { checkTagMessage } = require('../functions/tagIndex.js');

export default async (client, _oldMessage, newMessage) => {
  if (!newMessage?.spaceId) return;

  let message = newMessage;
  if (message.partial) {
    message = await message.fetch().catch(() => null);
    if (!message) return;
  }

  if (!message.content) return;
  await checkTagMessage(client, message, null, { edited: true }).catch(() => {});
};
