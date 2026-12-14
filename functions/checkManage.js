import getRoom from './getRoom.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import * as __req0 from '../models/guilds.js';
const db = __req0.default ?? __req0;

async function checkManage(client) {
  let guilds;
  try {
    guilds = await db.find({
      $and: [
        { "config.manageMessage": { $type: "string" } },
        { "config.manage": { $type: "string" } }
      ]
    });
  } catch {
    return;
  }
  if (!guilds || guilds.length === 0) return;

  for (const guild of guilds) {
    const messageId = guild.config?.manageMessage;
    const channelId = guild.config?.manage;

    if (!messageId || !channelId) continue;

    try {
      const channel = await getRoom(client, channelId);
      if (!channel) continue;

      await channel.messages?.fetch(messageId).catch(() => {});
    } catch {}
  }
}

export default checkManage;
