import getRoom from '../functions/getRoom.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder } from '@strafechat/strafe.js';
import * as __req1 from '../functions/errorHandler.js';
const errorHandler = __req1.default ?? __req1;

export default async (client, message, userId, emojiId) => {
  if (client.manageVC.get(userId)) return;
  
  const emote = message.emoji?.id ? `<:${emojiId}:${message.emoji.id}>` : emojiId;
  const source = message.message;
  const connected = client.observedVoiceUsers.get(userId);
  const db = await client.database.getGuild(connected.spaceId);
  const tempVC = db.tempChannels?.find((vc) => vc.channelId === connected.roomId);
  if (!tempVC || tempVC.ownerId !== userId) return;
  
  const guild = client.spaces.resolve(connected.spaceId);
  
  let result;
  let type;
  switch (emote) {
    case "✏️":
      type = "channelName";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Rename Voice Channel`)
        .setDescription(`Type the new name for your voice channel and send it.\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;
    
    case "👥":
      type = "userLimit";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Set User Limit`)
        .setDescription(`Type a number to set how many users can join your voice channel.

**0** = Unlimited users
**1-99** = That many users max\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;
    
    case "⛔":
      type = "blockUser";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Block User`)
        .setDescription(`Type a user's mention (@username) or ID to prevent them from joining your voice channel.

If they are currently in your channel, they will be removed.\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;
    
    case "✅":
      type = "unblockUser";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Allow User Access`)
        .setDescription(`Type a user's mention (@username) or ID to let them join your voice channel.

This will remove any block on the user.\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;
    
    case "🌍":
      const regionMap = {
        'automatic': 'automatic',
        'australia': 'australia',
        'brazil': 'brazil',
        'chile': 'chile',
        'eucentral': 'eu-central',
        'eu-central': 'eu-central',
        'eueast': 'eu-east',
        'eu-east': 'eu-east',
        'euwest': 'eu-west',
        'eu-west': 'eu-west',
        'india': 'india',
        'singapore': 'singapore',
        'southafrica': 'southafrica',
        'south africa': 'southafrica',
        'southkorea': 'south-korea',
        'south korea': 'south-korea',
        'korea': 'south-korea',
        'useast': 'us-east',
        'us-east': 'us-east',
        'ussouth': 'us-south',
        'us-south': 'us-south',
        'uswest': 'us-west',
        'us-west': 'us-west'
      };

    function groupRegions(reg) {
      const grouped = {};
    
      Object.entries(reg).forEach(([key, value]) => {
        if (!grouped[value]) {
          grouped[value] = [];
        }
        grouped[value].push(key);
      });
    
      const result = Object.entries(grouped).map(([canonical, aliases]) => {
        return canonical;
      });
    
      return result;
    }
      
      type = "changeRegion";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Change Region`)
        .setDescription(`Type the new region for your voice channel and send it.
**Available Regions**:\`${(groupRegions(regionMap)).join(', ')}\`\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;

    case "👑":
      type = "transferOwner";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Transfer Owner`)
        .setDescription(`Type the user's mention (@username) or ID to transfer ownership to them.\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;

    case "❌":
      type = "closeChannel";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Close Channel`)
        .setDescription(`Are you sure you want to close your channel? To confirm type \`confirm\`\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;

    case "🔒":
      try {
        const channel = guild.rooms.resolve(connected.roomId);
        const everyone = guild.roles.everyone ?? guild.roles.cache.find((r) => r.name === "@everyone");

        let isPrivate = !connected?.private;
        connected.private = isPrivate;
        
        await channel.permissionOverwrites.edit(userId, {
          Connect: true,
        });
        
        await channel.permissionOverwrites.edit(everyone.id, {
          Connect: !isPrivate,
        });
      
        type = "private";
        const statusText = isPrivate 
          ? "Your voice channel is now private. Only you can join."
          : "Your voice channel is now public. Everyone can join.";
        
        result = new EmbedBuilder()
          .setColor(db.theme)
          .setTitle(`${guild.name} - Privacy Updated`)
          .setDescription(statusText);
      } catch (error) {
        result = null;
        await errorHandler({
          type: "function",
          message,
          error,
          config: {},
          sendInChannel: false,
        });
      }
        break;
  }
  
  if (result) {
    const inChannel = !!source?.roomId && source.roomId === connected.roomId;

    if (inChannel) {
      let channelTarget = guild.rooms.resolve(source?.roomId) ?? null;
      if (!channelTarget) {
        try { channelTarget = await getRoom(client, source?.roomId); } catch { channelTarget = null; }
      }

      if (channelTarget && typeof channelTarget.send === "function") {
        channelTarget.send({ content: `<@${userId}>`, embeds: [result] }).then((d) => {
          if (type !== "private") client.manageVC.set(userId, { type, channelId: connected.roomId, guildId: connected.spaceId, inChannel: true, prompt: d });
          const timeout = setTimeout(() => {
            if (client.manageVC.get(userId)) {
              d.edit({ content: "This message collector has ended", embeds: [result] });
              client.manageVC.delete(userId)
            }
          }, 60000);

          connected.timeout = timeout;
        }).catch(() => {});
        return;
      }
    }

    const user = client.users.resolve(userId);
    try {
      const DM = await user.createPM();
      await DM.send({ embeds: [result] }).then((d) => { 
        if (type !== "private") client.manageVC.set(userId, { type, channelId: connected.roomId, guildId: connected.spaceId })
        const timeout = setTimeout(() => {
          if (client.manageVC.get(userId)) {
            d.edit({ content: "This message collector has ended", embeds: [result] });
            client.manageVC.delete(userId)
          }
        }, 60000);
        
        connected.timeout = timeout;
      })
    } catch (e) {
      if (client.reactions.get(userId)) return;
      const fallbackChannel = db.config?.manage
        ? guild.rooms.resolve(db.config.manage)
        : guild.rooms.resolve(source?.roomId);
      if (!fallbackChannel) return;
      fallbackChannel.send(`<@${userId}>, if you want to edit your Voice Channel settings then enable Direct Messages for this space.`).then((m) => { 
        client.reactions.set(userId, Date.now() + 2500);
        setTimeout(() => client.reactions.delete(userId), 2500)
        setTimeout(() => m.delete(), 8000);
      }).catch(() => {})
      
    }
  }
};
