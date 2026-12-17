const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { removeGuild: removeReminderGuild } = require('../functions/checkReactionReminders.js');
const { removeGuild: removeTagGuild } = require('../functions/tagIndex.js');
const cleanupSpace = require('../functions/cleanupSpaceDelete.js').default;

export default async (client, space) => {
  if (!space?.id) return;

  removeTagGuild(space.id);
  await cleanupSpace(client, space).catch(() => {});
  await removeReminderGuild(client, space.id, space.name).catch(() => {});
};
