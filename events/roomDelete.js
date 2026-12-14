import { removeChannel } from '../functions/checkReactionReminders.js';
import cleanupRoom from '../functions/cleanupRoomDelete.js';

export default async (client, room) => {
  if (!room?.spaceId) return;

  await cleanupRoom(client, room).catch(() => {});
  await removeChannel(client, room.spaceId, room.id, room.name).catch(() => {});
};
