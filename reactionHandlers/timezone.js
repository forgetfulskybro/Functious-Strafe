const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { EmbedBuilder } = require('@strafechat/strafe.js');

export default async (client, message, userId) => {
  const db = await client.database.getGuild(message.spaceId);
  if (!db?.timezoneConvert) return;

  const userData = await client.database.getUser(userId, false);
  if (!userData?.timezone) return;

  const channel = message.room;
  if (!channel) return;

  const msg = await channel.messages.fetch(message.id).catch(() => null);
  if (!msg) return;

  const convert = client.functions.get("parseTime")(msg.content, userData.timezone);
  const user = await client.users.fetch(userId);
  if (!user) return;

  const displayName = user.globalName || user.username || 'User';
  const avatar = user.displayAvatarURL({ dynamic: true }) ?? undefined;

  await channel
    .send({
      embeds: [
        new EmbedBuilder()
          .setColor(db.theme)
          .setAuthor({ name: displayName, iconURL: avatar })
          .setDescription(convert.message),
      ],
    })
    .then(() => msg.delete().catch(() => {}))
    .catch(() => {});
};
