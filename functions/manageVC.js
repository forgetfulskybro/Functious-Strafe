const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const getRoom = require('./getRoom.js').default;

const { EmbedBuilder } = require('@strafechat/strafe.js');
const errorHandler = require('../functions/errorHandler.js').default;

const { applyVars } = require('./text.js');
const getMember = require('../functions/getMember.js').default;

function clearSessionTimeout(client, userId, session) {
  if (session?.timeout) {
    clearTimeout(session.timeout);
    session.timeout = null;
  }
  const observed =
    client.observedVoiceUsers?.get(userId) ??
    client.observedVoiceBots?.get(userId) ??
    null;
  if (observed?.timeout) {
    clearTimeout(observed.timeout);
    observed.timeout = null;
  }
}

async function processError(client, error, message) {
  const userId = message?.author?.id;
  if (userId) {
    const session = client.manageVC.get(userId);
    clearSessionTimeout(client, userId, session);
    client.manageVC.delete(userId);
  }
  return await errorHandler({
    type: "function",
    message,
    error,
    config: {},
  });
} 

function sendReply(message, MVC, payload, endSession) {
  const send = () => {
    if (!MVC?.inChannel && typeof message.room?.send === "function") {
      return message.room.send(payload);
    }
    return message.reply(payload);
  };
  const sent = Promise.resolve().then(send).catch(() => null);

  if (MVC?.inChannel) {
    setTimeout(() => {
      Promise.resolve()
        .then(() => message.delete())
        .then(() => sent)
        .then((m) => Promise.all([m, endSession ? MVC.prompt : null]
          .filter((target) => target && typeof target.delete === "function")
          .map((target) => target.delete())))
        .catch(() => {});
    }, 7000);
  }

  return sent;
}

async function manageVC(client, message) {
  const MVC = client.manageVC.get(message.author.id);
  if (!MVC) return;
  const db = await client.database.getGuild(MVC.guildId);
  const channel = await getRoom(client, MVC.channelId);
  let content = message.content
  let member;
  let result;
  let guild;
  
  if (content.toLowerCase() === `cancel`) {
    clearSessionTimeout(client, message.author.id, MVC);
    client.manageVC.delete(message.author.id);
    return sendReply(message, MVC, { embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Cancelled the message collector. React to the voice channel menu to start a new one.")] })
  }
  
  switch (MVC.type) {
    case "channelName":
      if (content.length > 100) content = content.slice(0, 100);
      
      try {
        result = new EmbedBuilder()
          .setColor(db.theme)
          .setTitle("Voice Channel Renamed")
          .setDescription(applyVars("Channel name has been updated.\n\n**From:** {channelName}\n**To:** {content}", { "channelName": channel.name, "content": content }))
      
        await channel.edit({
          name: content
        });
      } catch (err) {
        result = null;
        await processError(client, err, message)
      }
      break;
    
    case "userLimit":
      if (isNaN(content)) return sendReply(message, MVC, { embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Invalid limit text. Make sure to provide a number when setting the limit.")] })
      if (Number(content) > 99) content = "99";
      if (Number(content) < 0) content = 0;
      
      const limitText = content === "0" || content === 0 ? "Unlimited" : applyVars("{number} users max", { "number": content });
      const oldLimitText = channel.userLimit === 0 ? "Unlimited" : applyVars("{number} users max", { "number": channel.userLimit });
      
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle("User Limit Updated")
        .setDescription(applyVars("The maximum number of users has been changed.\n\n**From:** {oldText}\n**To:** {newText}", { "oldText": oldLimitText, "newText": limitText }))
      
      try {
        await channel.edit({
          userLimit: Number(content)
        });
      } catch (err) {
        result = null;
        await processError(client, err, message)
      }
      break;
    
    case "blockUser":
      guild = await client.spaces.resolve(MVC.guildId);
      member = await getMember(guild, content)
      if (!member) return sendReply(message, MVC, { embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Invalid user. Make sure to provide a user's mention or ID.")] });
      
      if (client.observedVoiceUsers.get(member.id)) {
        const tempChannel = await guild.rooms.create({
          name: `Blocked User`,
          type: 4,
          parent: db.parentChannel
        }).catch(() => {})
        
        if (tempChannel) {
          await guild.members.edit(member.id, { room: tempChannel.id }).then(async () => await tempChannel.delete()).catch(() => { });
        }
      }
      
      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle("User Blocked")
        .setDescription(applyVars("{username} has been blocked from joining your voice channel.\n\n**User:** {userMention}", { "username": member.user.username, "userMention": `<@${member.user.id}>` }))
      
      try {
        await channel.permissionOverwrites.edit(member.id, {
          Connect: false,
        });
      }  catch (err) {
        result = null;
        await processError(client, err, message)
      }
      break;
    
    case "unblockUser":
      guild = await client.spaces.resolve(MVC.guildId);
      member = await getMember(guild, content)
      if (!member) return sendReply(message, MVC, { embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Invalid user. Make sure to provide a user's mention or ID.")] });

      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle("User Access Granted")
        .setDescription(applyVars("{username} can now join your voice channel.\n\n**User:** {userMention}", { "username": member.user.username, "userMention": `<@${member.user.id}>` }));

      try {
        await channel.permissionOverwrites.edit(member.id, {
          Connect: true,
        });
      } catch (err) {
        result = null;
        await processError(client, err, message);
      }
      break;

    case "changeRegion":
      const regionInput = content.toLowerCase().replace(/\s/g, '');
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

      const region = regionMap[regionInput];
      if (!region) {
        return sendReply(message, MVC, { embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Provided region is invalid. Make sure to type an available region listed above.")] });
      }

      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle("Region Updated")
        .setDescription(applyVars("Successfully changed your region to `{newRegion}`.", { "newRegion": region }));

      try {
        await channel.edit({
          rtc_region: region === 'automatic' ? null : region
        });
      } catch (err) {
        result = null;
        await processError(client, err, message);
      }
      break;

    case "transferOwner":
      guild = await client.spaces.resolve(MVC.guildId);
      member = await getMember(guild, content);
      if (!member) return sendReply(message, MVC, { embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Invalid user. Make sure to provide a user's mention or ID.")] });
      if (member.user.bot) return sendReply(message, MVC, { embeds: [new EmbedBuilder().setColor(db.theme).setDescription("You cannot give voice channel ownership to a bot. Make sure to provide a user's mention or ID.")] });

      result = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle("Owner Transferred")
        .setDescription(applyVars("Successfully transferred ownership to `{username}` ({userMention}).", { "username": member.user.username, "userMention": `<@${member.user.id}>` }));

      try {
        await client.database.updateGuild(MVC.guildId, {
          tempChannels: db.tempChannels.map(vc =>
            vc.channelId === MVC.channelId ? { ...vc, ownerId: member.id } : vc
          )
        });

        await channel.permissionOverwrites.edit(member.id, {
          Connect: true,
        });
      } catch (err) {
        result = null;
        await processError(client, err, message);
      }
      break;

    case "closeChannel":
      if (content.toLowerCase() !== 'confirm') {
        return sendReply(message, MVC, { embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Invalid response. To confirm closing your VC, type `confirm`")] });
      }

      try {
        client.observedVoiceUsers.delete(message.author.id);
        const updatedTemps = db.tempChannels.filter(vc => vc.channelId !== MVC.channelId);        
        await client.database.updateGuild(MVC.guildId, {
          tempChannels: updatedTemps
        });

        await channel.delete();

        result = new EmbedBuilder()
          .setColor(db.theme)
          .setTitle("Channel Closed")
          .setDescription("Successfully closed your channel.");
      } catch (err) {
        result = null;
        await processError(client, err, message);
      }
      break;
  }
  
  if (result) {
    clearSessionTimeout(client, message.author.id, MVC);
    client.manageVC.delete(message.author.id);
    sendReply(message, MVC, { embeds: [result] }, true);
  }
}

export default manageVC;