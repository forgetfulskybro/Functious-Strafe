import { removeGuild as removeReminderGuild } from '../functions/checkReactionReminders.js';
import { removeGuild as removeTagGuild } from '../functions/tagIndex.js';
import cleanupSpace from '../functions/cleanupSpaceDelete.js';

export default async (client, space) => {
  if (!space?.id) return;

  removeTagGuild(space.id);
  await cleanupSpace(client, space).catch(() => {});
  await removeReminderGuild(client, space.id, space.name).catch(() => {});
};
