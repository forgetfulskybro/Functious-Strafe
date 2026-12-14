import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import * as __req0 from '../commands/mediachannels.js';
const {UPVOTE, DOWNVOTE} = { ...(__req0.default ?? {}), ...__req0 };

export default async function mediaRatingHandler(client, reaction, userId, mc, reactionMsg, emojiId, event) {
  if (emojiId !== UPVOTE && emojiId !== DOWNVOTE) return;
  if (!mc.rating || mc.deleteThreshold <= 0) return;
  if (reactionMsg.author?.id === client.user.id) return;

  let upvotes = 0;
  let downvotes = 0;

  try {
    const upReaction = reactionMsg.reactions?.cache.get(UPVOTE);
    const downReaction = reactionMsg.reactions?.cache.get(DOWNVOTE);

    upvotes = (upReaction?.count ?? 0) - (upReaction?.me ? 1 : 0);
    downvotes = (downReaction?.count ?? 0) - (downReaction?.me ? 1 : 0);
  } catch(e) { return console.log(e) }

  const net = upvotes - downvotes;

  if (net <= -mc.deleteThreshold) {
    await reactionMsg.delete().catch(() => {});
  }
};
