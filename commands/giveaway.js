import getRoom from '../functions/getRoom.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import * as __req0 from '../api/trackSettings.js';
import { EmbedBuilder, PermissionFlagsBits } from '@strafechat/strafe.js';
import * as __giveaways from '../models/giveaways.js';
const Giveaways = __giveaways.default ?? __giveaways;
import * as __dhms from '../functions/dhms.js';
const dhms = __dhms.default ?? __dhms;
import * as __checkGiveaways from '../functions/checkGiveaways.js';
const { handleNew, handleDelete } = __checkGiveaways.default ?? __checkGiveaways;
const regex = new RegExp(/^channel:\s*(?:<#(\d+)>|#?([\w-]+)|(\d+))$/i);
const { trackResource } = __req0;
import * as __req1 from '../functions/dashboardHelp.js';

import { applyVars } from '../functions/text.js';
const {dashboardHelpText} = { ...(__req1.default ?? {}), ...__req1 };
const MAX_BONUS_ROLES = 20;

function roleList(guild) {
  const roles = guild?.roles;
  if (!roles) return [];
  const cache = roles.cache ?? roles;
  if (typeof cache?.values === 'function') return [...cache.values()];
  if (Array.isArray(roles)) return roles;
  return Object.values(roles);
}

async function findBonusRole(guild, value) {
  const text = String(value ?? '').trim();
  if (!text) return null;

  let roles = roleList(guild);
  if (!roles.length && typeof guild?.roles.fetch === 'function') {
    const fetched = await guild.roles.fetch().catch(() => null);
    roles = roleList({ roles: fetched });
  }

  const idMatch = text.match(/^<@&(\d+)>$/) || text.match(/^(\d{15,25})$/);
  if (idMatch) {
    const id = idMatch[1];
    if (!roles.length) return { id };
    return roles.find((role) => String(role.id) === id) ?? null;
  }

  const name = text.replace(/^@/, '').toLowerCase();
  if (!name || !roles.length) return null;
  return roles.find((role) => String(role.name ?? '').toLowerCase() === name) ?? null;
}

function parseBonusEntry(value) {
  const match = String(value ?? '').trim().match(/^(.*)[:=](\d+)$/);
  if (!match) return null;

  const role = match[1].trim();
  const entries = Number(match[2]);
  if (!role || !Number.isInteger(entries) || entries < 1 || entries > 100) return null;
  return { role, entries };
}

export default {
    config: {
        name: `giveaway`,
        usage: "help",
        cooldown: 5000,
        permissions: { name: "Manage Guild", bitField: PermissionFlagsBits.ManageSpace },
        available: true,
        aliases: ["gw"],
    },
  run: async (client, message, args, db) => {
    if (!args || args.length === 0 || args[0] === "help") {
      return message.reply({
        embeds: [new EmbedBuilder()
          .setTitle("Viewing Giveaway Messages Help")
          .setDescription(
            `**Explanation**\nThis is a little help menu that shows all commands for creating, deleting, and rerolling giveaways. Use the commands below to setup giveaways.\n\n` +
            `**Creating**\n\`${db.prefix}giveaway [Time, e.g. 20m] | [Winners] | [Prize] | [Requirement (Optional)] [Channel (Optional), e.g. channel:#giveaways]\`\n\n` +
            `**Creating with settings**\n\`${db.prefix}giveaway 20m | 3 | A t-shirt | channel:#giveaways | dm:yes | ping:no | multiwin:no | image:https://... | bonus:@Booster:3\`\n\n` +
            `**Role bonuses** - repeat \`bonus:@Role:3\` to give members with that role extra entries.\n\`${db.prefix}giveaway 20m | 3 | A t-shirt | bonus:@Booster:3 | bonus:@Staff:1\`\n\n` +
            `**Deleting**\n\`${db.prefix}giveaway delete [Message ID]\`\n\n` +
            `**Rerolling**\n\`${db.prefix}giveaway reroll Provide a giveaway's message ID to reroll its winners.\`` +
            `\n\n${dashboardHelpText(client, db, message.spaceId, "giveaways")}`
          )
          .setColor(db.theme)]
      });
    }

    if (args[0] === "reroll") {
      let winners;
      let picked = [];
      const options = args.join(` `).split(`|`).map(x => x.trim()).filter(x => x);
      const msgId = args[1];

      const check = await Giveaways.findOne({ messageId: msgId });
      if (!check) return message.reply({ embeds: [new EmbedBuilder().setDescription(`Provide a valid giveaway message ID to reroll its winners.\n**Usage**:\n\`${db.prefix}giveaway reroll Provide a giveaway's message ID to reroll its winners.\``).setColor(`#FF0000`)] });
      winners = options[1] ? options[1] : check.winners === 1 ? winners = 1 : null;
      if (!winners) return message.reply({ embeds: [new EmbedBuilder().setDescription("Please provide a winner number (e.g. 1, 2, 3) or use `all` to reroll all winners!").setColor(`#FF0000`)] });
      if (winners !== "all" && isNaN(winners) || winners > 5 || winners < 1) return message.reply({ embeds: [new EmbedBuilder().setDescription("Please provide a winner number (e.g. 1, 2, 3) or use `all` to reroll all winners!").setColor(`#FF0000`)] });

      if (!check.ended) return message.reply({ embeds: [new EmbedBuilder().setDescription("This giveaway hasn't ended yet!").setColor(`#FF0000`)] });
      if (check.owner !== message.author.id) return message.reply({ embeds: [new EmbedBuilder().setDescription("You can't reroll this giveaway because you didn't host it!").setColor(`#FF0000`)] });
      if (check.users.length === 0) return message.reply({ embeds: [new EmbedBuilder().setDescription("There are no users in this giveaway to reroll!").setColor(`#FF0000`)] })
      if (check.picking.length === 0) return message.reply({ embeds: [new EmbedBuilder().setDescription("There are no more users that can be picked for rerolling!").setColor(`#FF0000`)] })

      if (winners === "all") {
        check.pickedWinners = [];
        for (let i = 0; i < check.winners; i++) {
          let winner = check.picking[Math.floor(Math.random() * check.picking.length)];
          if (winner) {
            const filtered = check.picking.filter(object => object.userID != winner.userID)
            check.picking = filtered;
            check.pickedWinners.push({ id: winner.userID })
            picked.push({ id: winner.userID })
          }
        }
        await check.save();
      } else {
        if (winners > check.pickedWinners.length) return message.reply({ embeds: [new EmbedBuilder().setDescription(`There are only ${check.pickedWinners.length} winner(s) to pick from!
Example: \`${db.prefix}giveaway reroll ${msgId} [Winner Number, E.g. 1, 2, all] \``).setColor(`#FF0000`)] })

        let winner = check.picking[Math.floor(Math.random() * check.picking.length)];
        const filtered = check.picking.filter(object => object.userID != winner.userID)
        check.picking = filtered;
        const filtered2 = check.pickedWinners.filter(object => object.id != check.pickedWinners[winners - 1].id)
        check.pickedWinners = filtered2;
        check.pickedWinners.push({ id: winner.userID })
        await check.save();
        picked.push({ id: winner.userID })
      }

      const embed = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(check.prize)
        .setDescription(`Giveaway was rerolled\n\nEnded: <t:${Math.floor((check.endDate) / 1000)}:R>\n${applyVars("Hosted by {user}", { user: `<@${check.owner}>` })}\nParticipants: ${check.users.length}\nWinner(s): ${check.pickedWinners.map(w => `<@${w.id}>`).join(", ")}${check.requirement ? `\nRequirement: ${check.requirement}` : ``}`)

      try {
        const newMsg = await (await getRoom(client, check.channelId))?.messages?.fetch(check.messageId);
        newMsg.edit({ embeds: [embed] });
      } catch { }
      (await getRoom(client, check.channelId))?.send({ content: applyVars("This giveaway was rerolled! New winner(s) {users} won the giveaway for {prize}", { users: picked.map(w => `<@${w.id}>`).join(", "), prize: `[${check.prize}](${client.urls?.web ?? 'https://app.strafe.chat'}/channels/${check.serverId}/${check.channelId}/${check.messageId})` }) });
    } else if (args[0] === "delete") {
      const msgId = args[1];
      if (!msgId) return message.reply({ embeds: [new EmbedBuilder().setDescription(`Provide a valid giveaway message ID to delete it.\n**Usage**:\`${db.prefix}giveaway delete [Message ID]\``).setColor(`#FF0000`)] })

      const check = await Giveaways.findOne({ messageId: msgId });
      if (!check) return message.reply({ embeds: [new EmbedBuilder().setDescription(`Provide a valid giveaway message ID to delete it.\n**Usage**:\n\`${db.prefix}giveaway delete [Message ID]\``).setColor(`#FF0000`)] });
      if (check.owner !== message.author.id) return message.reply({ embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("You're not the owner of this giveaway. Only the owner of giveaways can delete them.")] });

      await Giveaways.findOneAndUpdate({ messageId: msgId }, { ended: true });
      handleDelete(msgId);
      try {
        const newMsg = await (await getRoom(client, check.channelId))?.messages?.fetch(check.messageId);
        newMsg.delete().catch(() => { });
      } catch { };

      return message.reply({ content: `${applyVars("Successfully deleted giveaway {giveawayName}", { "giveawayName": `**${check.prize}**` })}` });
    } else {
      const me = (message.space?.members.me ?? (message.space ? await message.space.members.fetchMe() : null));
      const check = await Giveaways.find({ serverId: message.spaceId, ended: false })
      if (check.length === 15) return message.reply({ embeds: [new EmbedBuilder().setDescription("This space has 15 giveaways currently running. Wait until one finishes before making anymore!").setColor(`#FF0000`)] });

      const options = args.join(` `).split(`|`).map(x => x.trim()).filter(x => x);
      const prize = options[2] ? options[2].slice(0, 500) : null;
      const winners = options[1];
      const time = options[0];
      const reactions = [client.config.emojis.confetti, client.config.emojis.stop];

      let requirement = null;
      let channel = message.room;
      let dmWinners = false;
      let pingWinners = true;
      let allowMultipleWins = false;
      let imageUrl = null;
      const bonusByRole = new Map();

      const namedFlags = ['dm:', 'ping:', 'multiwin:', 'image:', 'bonus:'];

      for (let i = 3; i < options.length; i++) {
        const opt = options[i];
        const optLower = opt.toLowerCase();

        if (/^channel:/i.test(opt)) {
          const match = opt.match(regex);
          if (match) {
            const channels = await message.space.rooms.fetch();
            const found = match[1]
              ? channels.find(e => e.id === match[1])
              : channels.find(e => e.name === match[2] || e.id === match[3]);
            if (!found || found.type === 4 || found.type === 5) {
              return message.reply({ embeds: [new EmbedBuilder().setDescription(`Please provide a valid channel mention or channel ID.
Example: \`${db.prefix}giveaway 20m | 3 | A t-shirt | channel:#giveaways\`\n\n> Note: If you are using a channel ID, provide it after the requirement text`).setColor(`#FF0000`)] });
            }
            channel = found;
          }
        } else if (/^dm:/i.test(opt)) {
          dmWinners = ['yes', 'true', '1'].includes(optLower.replace('dm:', ''));
        } else if (/^ping:/i.test(opt)) {
          pingWinners = !['no', 'false', '0'].includes(optLower.replace('ping:', ''));
        } else if (/^multiwin:/i.test(opt)) {
          allowMultipleWins = ['yes', 'true', '1'].includes(optLower.replace('multiwin:', ''));
        } else if (/^image:/i.test(opt)) {
          const url = opt.replace(/^image:/i, '').trim();
          if (/^https?:\/\/.+/i.test(url)) imageUrl = url;
        } else if (/^bonus:/i.test(opt)) {
          const parsed = parseBonusEntry(opt.replace(/^bonus:/i, ''));
          if (!parsed) {
            return message.reply({ embeds: [new EmbedBuilder().setDescription(`Bonus entries must use \`bonus:@Role:3\` or \`bonus:@Role=3\`.: \`${db.prefix}giveaway 20m | 3 | A t-shirt | bonus:@Booster:3\``).setColor(`#FF0000`)] });
          }

          const role = await findBonusRole(message.space, parsed.role);
          if (!role) {
            return message.reply({ embeds: [new EmbedBuilder().setDescription("I couldn't find that role. Use a role mention, ID, or exact role name.").setColor(`#FF0000`)] });
          }

          if (!bonusByRole.has(String(role.id)) && bonusByRole.size >= MAX_BONUS_ROLES) {
            return message.reply({ embeds: [new EmbedBuilder().setDescription("A giveaway can have at most 20 bonus roles.").setColor(`#FF0000`)] });
          }

          bonusByRole.set(String(role.id), parsed.entries);
        } else {
          const existing = requirement ? requirement + ' ' : '';
          const stripped = namedFlags.some(f => opt.toLowerCase().startsWith(f)) ? '' : opt;
          if (stripped) requirement = (existing + stripped).trim().slice(0, 500) || null;
        }
      }

      if (!time) return message.reply({ embeds: [new EmbedBuilder().setDescription(`Please provide a valid time.
Example: \`${db.prefix}giveaway 20m | 3 | A t-shirt\``).setColor(`#FF0000`)] });
      if (Array.from({ length: 119999 }, (_, i) => i + 1).includes(dhms(time))) return message.reply({ embeds: [new EmbedBuilder().setDescription(`Giveaways can only be 2 minutes or above in time!
Example: \`${db.prefix}giveaway 20m | 3 | A t-shirt\``).setColor(`#FF0000`)] });
      if (time > 31556952000) return message.reply({ embeds: [new EmbedBuilder().setDescription(`Please provide a time shorter than 365 days.
Example: \`${db.prefix}giveaway 20m | 3 | A t-shirt\``).setColor(`#FF0000`)] });
      if (!isNaN(time) || dhms(time) <= 0) return message.reply({ embeds: [new EmbedBuilder().setDescription(`You failed to follow the giveaway format.
Example: \`${db.prefix}giveaway 20m | 3 | A t-shirt\``).setColor(`#FF0000`)] });
      if (!winners) return message.reply({ embeds: [new EmbedBuilder().setDescription(`Please provide the amount of winners. Maximum: 5
Example: \`${db.prefix}giveaway 20m | 3 | A t-shirt\``).setColor(`#FF0000`)] });
      if (winners <= 0 || isNaN(winners)) return message.reply({ embeds: [new EmbedBuilder().setDescription(`You failed to properly specific how many winners there are
Example: \`${db.prefix}giveaway 20m | 3 | A t-shirt\``).setColor(`#FF0000`)] });
      if (winners > 50) return message.reply({ embeds: [new EmbedBuilder().setDescription(`When making a giveaway, you can only have a maximum of 50 winners.
Example: \`${db.prefix}giveaway 20m | 3 | A t-shirt\``).setColor(`#FF0000`)] });
      if (!options[2]) return message.reply({ embeds: [new EmbedBuilder().setDescription(`Please provide the prize.
Example: \`${db.prefix}giveaway 20m | 3 | A t-shirt\``).setColor(`#FF0000`)] });

      const bonusEntries = [...bonusByRole.entries()].map(([roleId, entries]) => ({
        roleId,
        entries,
      }));

      const embed = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(prize)
        .setDescription(
          `Time: <t:${Math.floor((dhms(time) + Date.now()) / 1000)}:R>\n` +
          `${applyVars("Hosted by {user}", { user: `<@${message.author.id}>` })}\n` +
          `Winners: ${winners}` +
          (requirement ? `\n\nRequirement:\n${requirement.slice(0, 700)}` : ``)
        )
        .setFooter({ text: `${applyVars("React with {emoji}", { emoji: client.config.emojis.confetti })} to enter!` });

      if (imageUrl) embed.setImage(imageUrl);

      const chanPerms = me.permissionsIn(channel);
      if (!chanPerms.has(PermissionFlagsBits.SendMessages)) return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("I do not have permission to send messages in {channel}", { channel: `<#${channel.id}>` })).setColor(`#FF0000`)] });
      if (!chanPerms.has(PermissionFlagsBits.ViewRoom)) return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("I do not have permission to view {channel}", { channel: `<#${channel.id}>` })).setColor(`#FF0000`)] });
      if (!chanPerms.has(PermissionFlagsBits.AddReactions)) return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("I do not have permission to add reactions in {channel}", { channel: `<#${channel.id}>` })).setColor(`#FF0000`)] });

      if (channel !== message.room) { message.reply(applyVars("Successfully sent giveaway to {channel}", { channel: `<#${channel.id}>` })); }
      else message.delete().catch(() => {});

      channel.send({ embeds: [embed] }).then(async msg => {
        for (const reaction of reactions) {
          await msg.react(reaction).catch(() => {});
        }

        const giveawayData = await Giveaways.create({
          owner: message.author.id,
          serverId: message.spaceId,
          channelId: channel.id,
          messageId: msg.id,
          time: dhms(time),
          now: Date.now(),
          prize,
          winners,
          requirement,
          dmWinners,
          pingWinners,
          allowMultipleWins,
          imageUrl,
          bonusEntries,
        });

        await trackResource(client, {
          groupId: message.spaceId,
          userId: message.author.id,
          category: 'giveaways',
          key: 'giveaway',
          action: 'create',
          label: 'Giveaway',
          value: {
            messageId: msg.id,
            channelId: channel.id,
            prize,
            winners,
            durationMs: dhms(time),
            requirement,
            bonusEntries,
          },
          previous: null,
        });

        handleNew(giveawayData);
      });
    }
  }
};
