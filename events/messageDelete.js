const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const PollDB = require('../models/polls.js').default;
const Giveaways = require('../models/giveaways.js').default;
const { handleDelete } = require('../functions/checkPolls.js');

export default async (client, message) => {
  const messageId = message?.id;
  if (!messageId) return;

  if (client.polls?.has(messageId)) {
    handleDelete(messageId);
    client.polls.delete(messageId);

    await PollDB.findOneAndUpdate({ messageId }, { ended: true }).catch(() => {});
  }

  const spaceId = message.spaceId;
  if (!spaceId) return;

  
  await Giveaways.findOneAndDelete({ messageId }).catch(() => {});

  
  const guild = await client.database
    .guildModel.findOne({ roles: { $elemMatch: { msgId: messageId } } })
    .catch(() => null);

  if (guild) {
    await client.database
      .updateGuildAtomic(guild.id, { $pull: { roles: { msgId: messageId } } })
      .catch(() => null);
  }

  
  const db = await client.database.getGuild(spaceId, false).catch(() => null);
  if (db?.config?.manageMessage === messageId) {
    await client.database
      .updateGuild(spaceId, { 'config.manage': null, 'config.manageMessage': null })
      .catch(() => {});
  }
};
