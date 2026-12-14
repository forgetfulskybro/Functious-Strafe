import * as __req0 from '../models/guilds.js';
const db = __req0.default ?? __req0;

function entryRoomId(entry) {
  return typeof entry === 'string' ? entry : entry?.channelId ?? entry?.id ?? null;
}

function roomOccupied(client, space, roomId) {
  for (const voiceState of space?.voiceStates?.cache?.values?.() ?? []) {
    if (voiceState?.roomId === roomId) return true;
  }

  for (const map of [client.observedVoiceUsers, client.observedVoiceBots]) {
    for (const entry of map ?? []) {
      if (entry?.roomId === roomId) return true;
    }
  }

  return false;
}

async function checkVoiceStates(client) {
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
      if (roomOccupied(client, space, channelId)) continue;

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
}

export default checkVoiceStates;
