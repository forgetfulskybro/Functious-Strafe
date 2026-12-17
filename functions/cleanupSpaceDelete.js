const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const {removeGuild} = require('../functions/checkReactionReminders.js');
const Forms = require('../models/forms.js').default;
const FormSubmissions = require('../models/formSubmissions.js').default;

export default async (client, guild) => {
  if (!guild?.id) return;

  for (const [userId, data] of client.observedVoiceUsers || []) {
    if (data?.spaceId === guild.id) client.observedVoiceUsers.delete(userId);
  }
  for (const [userId, data] of client.observedVoiceBots || []) {
    if (data?.spaceId === guild.id) client.observedVoiceBots.delete(userId);
  }

  removeGuild(client, guild.id, guild.name).catch(() => {});
  await Promise.all([
    Forms.deleteMany({ guildId: guild.id }).catch(() => {}),
    FormSubmissions.deleteMany({ guildId: guild.id }).catch(() => {}),
  ]);
};
