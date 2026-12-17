const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const getRoom = require('../functions/getRoom.js').default;
const { EmbedBuilder } = require('@strafechat/strafe.js');

const errorHandler = require('../functions/errorHandler.js').default;

function entryRoomId(entry) {
  return typeof entry === 'string' ? entry : (entry?.channelId ?? entry?.id ?? null);
}

function clearManageSession(client, userId, endedText = null) {
  const session = client.manageVC.get(userId);
  if (!session) return;
  if (session.timeout) clearTimeout(session.timeout);
  client.manageVC.delete(userId);
  if (endedText && session.prompt?.edit) {
    const payload = { content: endedText };
    if (session.embed) payload.embeds = [session.embed];
    session.prompt.edit(payload).catch(() => {});
  }
}

function startManageSession(client, userId, data, prompt, embed) {
  clearManageSession(client, userId, "This message collector has ended");
  const session = { ...data, prompt, embed, timeout: null };
  session.timeout = setTimeout(() => {
    if (client.manageVC.get(userId) !== session) return;
    client.manageVC.delete(userId);
    prompt?.edit?.({ content: "This message collector has ended", embeds: [embed] }).catch(() => {});
  }, 60000);
  client.manageVC.set(userId, session);
  return session;
}

async function resolveTempVoice(client, guild, db, userId) {
  const spaceId = guild.id;
  const userIdStr = String(userId);
  const tempChannels = Array.isArray(db.tempChannels) ? db.tempChannels : [];
  const candidates = tempChannels.filter(
    (entry) => !entry?.ownerId || entry.ownerId === userId,
  );
  const findTemp = (roomId) => candidates.find((entry) => entryRoomId(entry) === roomId) ?? null;

  const observed =
    client.observedVoiceUsers.get(userId) ??
    client.observedVoiceBots.get(userId) ??
    null;
  if (observed?.spaceId === spaceId && observed?.roomId) {
    const tempVC = findTemp(observed.roomId);
    if (tempVC) return { tempVC, connected: observed };
  }

  const cachedState = guild.voiceStates?.cache?.get?.(userId);
  if (cachedState?.roomId) {
    const tempVC = findTemp(cachedState.roomId);
    if (tempVC) {
      const connected = { userId, roomId: cachedState.roomId, spaceId };
      client.observedVoiceUsers.set(userId, connected);
      return { tempVC, connected };
    }
  }

  for (const entry of candidates) {
    const roomId = entryRoomId(entry);
    if (!roomId) continue;
    let states = null;
    try {
      states = await guild.voiceStates.fetch(roomId);
    } catch {
      continue;
    }
    for (const state of states?.values?.() ?? []) {
      if (String(state?.id ?? state?.userId) === userIdStr) {
        const connected = { userId, roomId, spaceId };
        client.observedVoiceUsers.set(userId, connected);
        return { tempVC: entry, connected };
      }
    }
  }

  return null;
}

export default async (client, message, userId, action) => {
  const source = message.message ?? message;
  const observed =
    client.observedVoiceUsers.get(userId) ??
    client.observedVoiceBots.get(userId) ??
    null;
  const spaceId = source?.spaceId ?? source?.space?.id ?? observed?.spaceId ?? null;
  if (!spaceId) return;
  const db = await client.database.getGuild(spaceId).catch(() => null);
  if (!db) return;
  let guild = client.spaces.resolve(spaceId) ?? null;
  if (!guild) guild = await client.spaces.fetch(spaceId).catch(() => null);
  if (!guild) return;

  const resolved = await resolveTempVoice(client, guild, db, userId);
  if (!resolved) return;
  const { tempVC, connected } = resolved;
  if (tempVC.ownerId && tempVC.ownerId !== userId) return;

  clearManageSession(client, userId, "This message collector has ended");
  
  let result;
  let type;
  switch (action) {
    case "rename":
      type = "channelName";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Rename Voice Channel`)
        .setDescription(`Type the new name for your voice channel and send it.\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;
    
    case "limit":
      type = "userLimit";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Set User Limit`)
        .setDescription(`Type a number to set how many users can join your voice channel.

**0** = Unlimited users
**1-99** = That many users max\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;
    
    case "block":
      type = "blockUser";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Block User`)
        .setDescription(`Type a user's mention (@username) or ID to prevent them from joining your voice channel.

If they are currently in your channel, they will be removed.\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;
    
    case "unblock":
      type = "unblockUser";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Allow User Access`)
        .setDescription(`Type a user's mention (@username) or ID to let them join your voice channel.

This will remove any block on the user.\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;
    
    case "region":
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

    case "transfer":
      type = "transferOwner";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Transfer Owner`)
        .setDescription(`Type the user's mention (@username) or ID to transfer ownership to them.\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;

    case "close":
      type = "closeChannel";
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(`${guild.name} - Close Channel`)
        .setDescription(`Are you sure you want to close your channel? To confirm type \`confirm\`\n\n**How to cancel:** Type "cancel"
**Time limit:** 1 minute`);
      break;

    case "private":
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
          if (type !== "private") {
            startManageSession(
              client,
              userId,
              { type, channelId: connected.roomId, guildId: connected.spaceId, inChannel: true },
              d,
              result,
            );
          }
        }).catch(() => {});
        return;
      }
    }

    const user = client.users.resolve(userId);
    if (!user) return;
    try {
      const DM = await user.createPM();
      const d = await DM.send({ embeds: [result] });
      if (type !== "private") {
        startManageSession(
          client,
          userId,
          { type, channelId: connected.roomId, guildId: connected.spaceId, inChannel: false },
          d,
          result,
        );
      }
    } catch (e) {
      console.log(e)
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
