const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { baseEmbed, replyEmbed } = require('../functions/embeds.js');
const pings = require('../functions/pings.js').default;
const Giveaways = require('../models/giveaways.js').default;
const Polls = require('../models/polls.js').default;
const Users = require('../models/users.js').default;

const { dependencies } = require('../package.json');

function formatUptime(milliseconds) {
  let totalSeconds = milliseconds / 1000;
  const years = Math.floor(totalSeconds / 31536000);
  totalSeconds %= 31536000;
  const days = Math.floor(totalSeconds / 86400);
  totalSeconds %= 86400;
  const hours = Math.floor(totalSeconds / 3600);
  totalSeconds %= 3600;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);

  const parts = [];
  if (years) parts.push(`${years}y`);
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);

  return parts.join(', ');
}

export default {
  config: {
    name: 'info',
    description: 'Stats on the bot.',
    usage: false,
    cooldown: 15000,
    available: true,
    permissions: {},
    aliases: ['stats', 'botinfo', 'bi'],
  },
  run: async (client, message, args, db) => {
    const { gatewayPing, databasePing } = await pings(client);
    const [birthdayCount, giveawayCount, pollCount] = await Promise.all([
      Users.countDocuments({ 'birthday.day': { $ne: null } }).catch(() => 0),
      Giveaways.countDocuments().catch(() => 0),
      Polls.countDocuments().catch(() => 0),
    ]);
    const uptime = formatUptime(Math.floor(process.uptime() * 1000));
    const memory = Number((process.memoryUsage().heapUsed / 1048576).toFixed(2));
    const gateway = gatewayPing >= 0 ? `${Math.round(gatewayPing)}ms` : 'unavailable';
    const database = databasePing === null ? 'unavailable' : `${databasePing}ms`;
    const spaces = client.spaces.cache.size;
    const library = dependencies['@strafechat/strafe.js'] ?? 'unknown';

    const embed = baseEmbed(client, db?.theme)
      .setAuthor({ name: 'Information' })
      .addFields(
        {
          name: '**Statistics**',
          value: [
            `> **Spaces**: \`${spaces.toLocaleString()}\``,
            `> **Birthdays**: \`${birthdayCount.toLocaleString()}\``,
            `> **Giveaways**: \`${giveawayCount.toLocaleString()}\``,
            `> **Polls**: \`${pollCount.toLocaleString()}\``,
            `> **Library**: [Strafe.js](https://strafe.js.org) \`${library}\``,
          ].join('\n'),
          inline: true,
        },
        {
          name: '**System**',
          value: [
            `> **Uptime**: \`${uptime}\``,
            `> **Ping**: \`${gateway}\``,
            `> **Memory**: \`${memory} MB\``,
            `> **Database**: \`${database}\``,
            `> **Node.js**: \`${process.version}\``,
          ].join('\n'),
          inline: true,
        },
      )
      .addFields({
        name: '**Links**',
        value: [
          '[Website](https://functious.vercel.app)',
          '[GitHub](https://github.com/forgetfulskybro/functious-strafe)',
          '[Ko-Fi](https://ko-fi.com/forgetfulskybro)',
        ].join(' • '),
        inline: false,
      });

    return replyEmbed(client, message, embed);
  },
};
