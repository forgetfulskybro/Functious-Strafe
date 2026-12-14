import { clearReactions } from '../functions/reactionActions.js';
import getRoom from '../functions/getRoom.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder } from '@strafechat/strafe.js';
import * as __req1 from '../functions/checkGiveaways.js';

import { applyVars } from '../functions/text.js';
const {handleDelete} = { ...(__req1.default ?? {}), ...__req1 };

function getEntryWeight(client, userId, guildId, bonusEntries) {
  let weight = 1;
  if (!Array.isArray(bonusEntries) || bonusEntries.length === 0) return weight;
  try {
    const guild = client.spaces.resolve(guildId);
    const member = guild?.members.resolve(userId);
    if (member) {
      for (const bonus of bonusEntries) {
        const hasRole = Array.isArray(member.roles)
          ? member.roles.includes(bonus.roleId)
          : member.roles?.cache?.has?.(bonus.roleId);
        if (hasRole) weight += Number(bonus.entries) || 0;
      }
    }
  } catch {
  }
  return weight;
}

export default async (client, message, userId, db, emojiId, event = "add") => {
  if (emojiId !== client.config.emojis.confetti && emojiId !== client.config.emojis.stop) return;
  if (db.ended) return;
  if (client.reactions.get(userId)) return;

  if (emojiId === client.config.emojis.stop && db.owner === userId) {
    const endDate = Date.now();
    const guildDb = await client.database.getGuild(db.serverId).catch(() => null);
    const theme = guildDb?.theme ?? "#A52F05";

    if (db.users.length === 0) {
      const noUsers = new EmbedBuilder()
        .setColor(theme)
        .setTitle(db.prize)
        .setDescription(
          `Giveaway was ended early\nNo one entered into the giveaway, so there are no winners!\n\nEnded: <t:${Math.floor(endDate / 1000)}:R>\nHosted by {user}: <@${db.owner}>\nWinner(s): None${db.requirement ? `\n\nRequirement:\n${db.requirement}` : ""}`,
        );

      if (db.imageUrl) noUsers.setImage(db.imageUrl);

      await db.updateOne({ ended: true, endDate });
      handleDelete(db.messageId);

      const channel = await getRoom(client, db.channelId);
      const foundMsg = await channel?.messages?.fetch(db.messageId).catch(() => null);
      await clearReactions(foundMsg).catch(() => {});
      return foundMsg?.edit({ embeds: [noUsers] });
    }

    const pool = [...db.picking];
    const winners = [];
    const pickedIds = new Set();
    const allowMultipleWins = db.allowMultipleWins ?? false;

    let workingPool = [];
    for (const u of pool) {
      const weight = getEntryWeight(client, u.userID, db.serverId, db.bonusEntries);
      for (let i = 0; i < weight; i++) workingPool.push(u);
    }

    for (let i = 0; i < db.winners && workingPool.length > 0; i++) {
      const idx = Math.floor(Math.random() * workingPool.length);
      const winner = workingPool[idx];
      winners.push(winner);
      pickedIds.add(winner.userID);

      if (!allowMultipleWins) {
        workingPool = workingPool.filter((u) => u.userID !== winner.userID);
      } else {
        workingPool.splice(idx, 1);
      }
    }

    db.pickedWinners = winners.map((w) => ({ id: w.userID }));

    await db.updateOne({
      ended: true,
      endDate,
      pickedWinners: db.pickedWinners,
    });
    handleDelete(db.messageId);

    const winnersEmbed = new EmbedBuilder()
      .setColor(theme)
      .setTitle(db.prize)
      .setDescription(
        `Giveaway was ended early\n\nEnded: <t:${Math.floor(endDate / 1000)}:R>\nHosted by {user}: <@${db.owner}>\nParticipants: ${db.users.length}\nWinner(s): ${db.pickedWinners.length ? db.pickedWinners.map((w) => `<@${w.id}>`).join(", ") : "None"}${db.requirement ? `\nRequirement: ${db.requirement}` : ""}`,
      );

    if (db.imageUrl) winnersEmbed.setImage(db.imageUrl);

    const channel = await getRoom(client, db.channelId);
    const foundMsg = await channel?.messages?.fetch(db.messageId).catch(() => null);
    await clearReactions(foundMsg).catch(() => {});
    await foundMsg?.edit({ embeds: [winnersEmbed] }).catch(() => {});

    const pingWinners = db.pingWinners ?? true;
    const dmWinnersFlag = db.dmWinners ?? false;

    if (pingWinners) {
      channel
        ?.send({
          content: `Congratulations ${db.pickedWinners.map((w) => `<@${w.id}>`).join(", ")}! ${applyVars("You won the giveaway for {prize}", { prize: `**${db.prize}**` })}\n${client.urls?.web ?? 'https://app.strafe.chat'}/channels/${db.serverId}/${db.channelId}/${db.messageId}`,
        })
        .catch(() => {});
    }

    if (dmWinnersFlag) {
      for (const w of db.pickedWinners) {
        try {
          const user = client.users.resolve(w.id);
          if (user) {
            const dm = await user.createPM();
            await dm.send(
              `🎉 Congratulations! ${applyVars("You won the giveaway for {prize}", { prize: `**${db.prize}**` })}\n${client.urls?.web ?? 'https://app.strafe.chat'}/channels/${db.serverId}/${db.channelId}/${db.messageId}`,
            );
          }
        } catch {
        }
      }
    }

    client.reactions.set(userId, Date.now() + 3000);
    setTimeout(() => client.reactions.delete(userId), 3000);
    return;
  }

  if (emojiId === client.config.emojis.confetti) {
    const userEntry = db.users.find((u) => u.userID === userId);

    if (event === "remove") {
      if (!userEntry) return;

      db.users = db.users.filter((u) => u.userID !== userId);
      db.picking = db.picking.filter((u) => u.userID !== userId);
      await db.save();

      client.reactions.set(userId, Date.now() + 3000);
      setTimeout(() => client.reactions.delete(userId), 3000);

      client.users
        .resolve(userId)
        ?.createPM()
        .then((dm) =>
          dm.send(
            `You left giveaway [${db.prize}](${client.urls?.web ?? 'https://app.strafe.chat'}/channels/${db.serverId}/${db.channelId}/${db.messageId})!\nThere are now **${db.users.length}** user(s) in this giveaway!`,
          ),
        )
        .catch(() => {});
      return;
    }

    if (userEntry) return;

    const weight = getEntryWeight(client, userId, db.serverId, db.bonusEntries);
    db.users.push({ userID: userId });
    for (let i = 0; i < weight; i++) {
      db.picking.push({ userID: userId });
    }
    await db.save();

    client.reactions.set(userId, Date.now() + 3000);
    setTimeout(() => client.reactions.delete(userId), 3000);

    const entryMsg = weight > 1
      ? ` (${weight}x entries due to role bonus)`
      : "";

    client.users
      .resolve(userId)
      ?.createPM()
      .then((dm) =>
        dm.send(
          `You joined giveaway [${db.prize}](${client.urls?.web ?? 'https://app.strafe.chat'}/channels/${db.serverId}/${db.channelId}/${db.messageId})!${entryMsg}\nThere's currently **${db.users.length}** user(s) in this giveaway!`,
        ),
      )
      .catch(() => {});
  }
};
