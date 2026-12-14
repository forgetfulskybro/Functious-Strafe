import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import * as __req1 from '../functions/reload.js';
const Reload = __req1.default ?? __req1;
import { EmbedBuilder } from '@strafechat/strafe.js';

export default {
  config: {
    name: "reload",
    cooldown: 0,
    available: "Owner",
    permissions: {},
    aliases: ["r"]
  },
  run: async (client, message, args, db) => {
    if (!client.config.owners.includes(message.author.id)) return;

    const validTypes = ['command', 'event', 'function', 'reactionhandler'];
    const firstArg = args[0]?.toLowerCase();

    let type, namesInput;

    if (!firstArg) {
      const usageEmbed = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle("Reload Usage")
        .setDescription(
          `**Auto-detect:** \`${db.prefix}reload <filename>\`\n**Specify type:** \`${db.prefix}reload <type> <filename>\`\n**Multiple files:** \`${db.prefix}reload <filename1>, <filename2>, ...\`\n\n**Types:** \`command\`, \`event\`, \`function\`, \`reactionHandler\``
        );
      return message.reply({ embeds: [usageEmbed] });
    }

    if (validTypes.includes(firstArg)) {
      type = firstArg === 'reactionhandler' ? 'reactionHandler' : firstArg;
      namesInput = args.slice(1).join(' ');
    } else {
      type = null;
      namesInput = args.join(' ');
    }

    const names = namesInput.split(',').map(n => n.trim()).filter(n => n.length > 0);

    if (names.length === 0) {
      const usageEmbed = new EmbedBuilder()
        .setColor("#FF0000")
        .setTitle("Reload Usage")
        .setDescription(
          `❌ Please provide at least one file name.\n\n**Auto-detect:** \`${db.prefix}reload <filename>\`\n**Specify type:** \`${db.prefix}reload <type> <filename>\`\n**Multiple files:** \`${db.prefix}reload <filename1>, <filename2>, ...\``
        );
      return message.reply({ embeds: [usageEmbed] });
    }

    try {
      const result = await Reload(client, message, type, names);
      if (!result) return;
      return message.reply({ embeds: [result] });
    } catch (err) {
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor("#FF0000")
            .setDescription(`Error: ${err.message}`),
        ],
      });
    }
  }
};