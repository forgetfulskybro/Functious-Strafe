const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { RoomType } = require('@strafechat/strafe.js');
const errorHandler = require('../functions/errorHandler.js').default;
const managePanel = require('../functions/managePanel.js').default;

function memberName(member) {
  return (
    member?.displayName ||
    member?.user?.globalName ||
    member?.user?.username ||
    'Member'
  );
}

function renderName(template, member) {
  const name = memberName(member);
  const username = member?.user?.username || name;
  return String(template)
    .replace(/\{(user|username)\}/gi, (_match, key) =>
      key.toLowerCase() === 'user' ? name : username,
    )
    .slice(0, 26);
}

function roomIdOf(state) {
  return state?.roomId ?? state?.room?.id ?? null;
}

function entryRoomId(entry) {
  return typeof entry === 'string' ? entry : entry?.channelId ?? entry?.id ?? null;
}

async function roomOccupied(space, roomId) {
  try {
    const states = await space.voiceStates.fetch(roomId);
    for (const _state of states?.values?.() ?? []) return true;
    return false;
  } catch {
    for (const voiceState of space?.voiceStates?.cache?.values?.() ?? []) {
      if (voiceState?.roomId === roomId) return true;
    }
    return null;
  }
}

export default async (client, oldState, newState) => {
  const state = newState ?? oldState;
  const userId = state?.id ?? state?.userId ?? null;
  const space = state?.space ?? oldState?.space ?? null;
  const spaceId = space?.id ?? state?.spaceId ?? null;
  if (!userId || !spaceId) return;

  const resolvedSpace =
    space ??
    client.spaces.cache.get(spaceId) ??
    (await client.spaces.fetch(spaceId).catch(() => null));
  if (!resolvedSpace) return;

  const db = await client.database.getGuild(spaceId).catch(() => null);
  if (!db) return;

  let tempChannels = Array.isArray(db.tempChannels) ? db.tempChannels : [];
  const parentId = db.config?.customParent || db.parentChannel;
  const childId = db.childChannel;
  const newRoomId = roomIdOf(newState);
  const oldRoomId = roomIdOf(oldState);

  let member =
    newState?.member ??
    oldState?.member ??
    resolvedSpace.members.cache.get(userId) ??
    null;
  const isBot = Boolean(member?.user?.bot);
  const target = isBot ? client.observedVoiceBots : client.observedVoiceUsers;

  const trackedRoomId =
    client.observedVoiceUsers.get(userId)?.roomId ??
    client.observedVoiceBots.get(userId)?.roomId ??
    null;

  const leftRooms = new Set();
  if (oldRoomId && oldRoomId !== newRoomId) leftRooms.add(oldRoomId);
  if (trackedRoomId && trackedRoomId !== newRoomId) leftRooms.add(trackedRoomId);

  for (const roomId of leftRooms) {
    const wasTemp = tempChannels.some((entry) => entryRoomId(entry) === roomId);
    if (!wasTemp) continue;

    const occupied = await roomOccupied(resolvedSpace, roomId);
    if (occupied !== false) continue;

    await resolvedSpace.rooms.delete(roomId).catch(() => {});
    tempChannels = tempChannels.filter((entry) => entryRoomId(entry) !== roomId);
    await client.database
      .updateGuild(spaceId, { tempChannels })
      .catch(() => {});
  }

  client.observedVoiceUsers.delete(userId);
  client.observedVoiceBots.delete(userId);

  if (
    newRoomId &&
    (newRoomId === trackedRoomId ||
      tempChannels.some((entry) => entryRoomId(entry) === newRoomId))
  ) {
    target.set(userId, { userId, roomId: newRoomId, spaceId });
    return;
  }

  if (!parentId || !childId || newRoomId !== childId) return;

  member = member ?? (await resolvedSpace.members.fetch(userId).catch(() => null));
  if (!member) return;

  try {
    target.set(userId, { userId, roomId: newRoomId, spaceId });

    const name = memberName(member);
    const baseName = db.config?.channelName
      ? renderName(db.config.channelName, member)
      : `${name}${name.toLowerCase().endsWith('s') ? "'" : "'s"} Channel`;
    const roomName = db.config?.counting
      ? `${baseName} (${tempChannels.length + 1})`.slice(0, 26)
      : baseName;

    const voiceRoom = await resolvedSpace.rooms.create({
      name: roomName,
      type: RoomType.SpaceVoice,
      parent: parentId,
      userLimit: db.config?.channelLimit || 0,
      bitrate: 64000,
    });

    target.set(userId, { userId, roomId: voiceRoom.id, spaceId });

    await client.database.updateGuild(spaceId, {
      tempChannels: [
        ...tempChannels,
        { ownerId: userId, channelId: voiceRoom.id, parentChannel: parentId },
      ],
    });

    await resolvedSpace.members
      .edit(userId, { room: voiceRoom.id })
      .catch(() => {});

    if (db.config?.managevc) {
      await managePanel.sendManagePanel(client, voiceRoom, db, true).catch(() => {});
    }
  } catch (error) {
    target.delete(userId);
    await errorHandler({
      type: 'function',
      message: null,
      error,
      config: { client, userId },
      sendInChannel: false,
    }).catch(() => {});
  }
};
