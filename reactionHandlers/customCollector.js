import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import * as __req0 from '../functions/customRoleSetup.js';
const {finalizeCustomSetup, cancelCustomSetup, addReactionToSession, removeReactionFromSession,} = { ...(__req0.default ?? {}), ...__req0 };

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
