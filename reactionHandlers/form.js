const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const {handleFormReaction} = require('../functions/formHelpers.js').default;

export default async (client, reaction, userId, reactionMsg, eventType = "add") => {
  try {
    return await handleFormReaction(client, reaction, userId, reactionMsg, eventType);
  } catch (err) {
    console.error("[Forms] Reaction handler error:", err);
    return false;
  }
};
