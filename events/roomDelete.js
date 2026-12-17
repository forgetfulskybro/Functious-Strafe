const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { removeChannel } = require('../functions/checkReactionReminders.js');
const cleanupRoom = require('../functions/cleanupRoomDelete.js').default;

export default async (client, room) => {
  if (!room?.spaceId) return;

  await cleanupRoom(client, room).catch(() => {});
  await removeChannel(client, room.spaceId, room.id, room.name).catch(() => {});
};
