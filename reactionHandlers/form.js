import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import * as __req0 from '../functions/formHelpers.js';
const {handleFormReaction} = { ...(__req0.default ?? {}), ...__req0 };

export default async (client, reaction, userId, reactionMsg, eventType = "add") => {
  try {
    return await handleFormReaction(client, reaction, userId, reactionMsg, eventType);
  } catch (err) {
    console.error("[Forms] Reaction handler error:", err);
    return false;
  }
};
