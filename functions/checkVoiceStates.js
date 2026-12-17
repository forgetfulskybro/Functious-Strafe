const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const db = require('../models/guilds.js').default;

function entryRoomId(entry) {
  return typeof entry === 'string' ? entry : entry?.channelId ?? entry?.id ?? null;
}

let running = false;

async function roomIsEmpty(space, roomId) {
  try {
    const states = await space.voiceStates.fetch(roomId);
    for (const _state of states?.values?.() ?? []) return false;
    return true;
  } catch {
    for (const voiceState of space?.voiceStates?.cache?.values?.() ?? []) {
      if (voiceState?.roomId === roomId) return false;
    }
    return null;
  }
}

async function checkVoiceStates(client) {
  if (running) return;
  running = true;

  try {
    const guilds = await db.find({
      tempChannels: { $exists: true, $type: 'array' },
      $expr: { $gt: [{ $size: '$tempChannels' }, 0] },
    });

    for (const guild of guilds) {
      const guildId = guild.id;
      if (!guildId) continue;

      const space =
        client.spaces.cache.get(guildId) ??
        (await client.spaces.fetch(guildId).catch(() => null));
      if (!space) continue;

      const deletedChannels = [];
      for (const temp of guild.tempChannels) {
        const channelId = entryRoomId(temp);
        if (!channelId) continue;

        const empty = await roomIsEmpty(space, channelId);
        if (empty !== true) continue;

        await space.rooms.delete(channelId).catch(() => {});
        deletedChannels.push(channelId);
      }

      if (deletedChannels.length > 0) {
        const remaining = guild.tempChannels.filter(
          (entry) => !deletedChannels.includes(entryRoomId(entry)),
        );
        await client.database
          .updateGuild(guildId, { tempChannels: [...remaining] })
          .catch(() => {});
      }
    }
  } finally {
    running = false;
  }
}

export default checkVoiceStates;
