const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const {finalizeCustomSetup, cancelCustomSetup, addReactionToSession, removeReactionFromSession} = require('../functions/customRoleSetup.js').default;

export default async (client, message, userId, session, reactionChan, reactionMsg, emojiId, event = 'add') => {
  if (!session?.custom) return;

  const reactedMessage = message.message ?? reactionMsg;
  const isControl = reactedMessage?.id === session.controlMessageId;
  const isReaction = reactedMessage?.id === session.reactionMessageId;
  if (!isControl && !isReaction) return;

  if (event === 'remove') {
    if (isReaction) removeReactionFromSession(session, message);
    return;
  }

  if (isControl) {
    if (emojiId === client.config?.emojis?.check) {
      const db = await client.database.getGuild(session.guildId || reactedMessage?.spaceId);
      return finalizeCustomSetup(client, session, userId, db);
    }

    if (emojiId === client.config?.emojis?.cross) {
      const db = await client.database.getGuild(session.guildId || reactedMessage?.spaceId);
      return cancelCustomSetup(client, db, session, 'cancel');
    }

    return;
  }

  addReactionToSession(session, message);
};
