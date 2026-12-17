const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { EmbedBuilder } = require('@strafechat/strafe.js');
const Collector = require('../functions/messageCollector.js').default;
const EditCollector = require('../functions/messageEdit.js').default;
const errorHandler = require('../functions/errorHandler.js').default;
const { checkTagMessage } = require('../functions/tagIndex.js');
const { checkMessage } = require('../functions/checkReactionReminders.js');
const checkMediaChannel = require('../functions/checkMediaChannel.js').default;
const ScheduleCollector = require('../functions/scheduleCollector.js').default;
const StickyCollector = require('../functions/stickyCollector.js').default;
const manageVC = require('../functions/manageVC.js').default;
const customRoles = require('../functions/customRoleSetup.js').default;
const stickyMessages = require('../functions/stickyMessages.js').default;
const parseTime = require('../functions/parseTime.js').default;
const { baseEmbed, replyEmbed } = require('../functions/embeds.js');
const { prefixFor } = require('../functions/prefix.js');
const color = require('../functions/colorCodes.js').default;

const { applyVars } = require('../functions/text.js');
const { handleFormDM } = require('../functions/formHelpers.js').default;
const MESSAGES = {
  "Events.messageCreate.commandChannels": "This command can only be used in: {channels}",
  "Events.messageCreate.commandDisabled": "This command is disabled in this space.",
  "Events.messageCreate.commandRoles": "You need one of these roles to use this command: {roles}",
  "Events.messageCreate.contact": "Please contact a space administrator to get this settled",
  "Events.messageCreate.duplicate": "There are duplicate roles in your message, please remove them and try again",
  "Events.messageCreate.fix": "If you know the bot has a role higher than your provided roles, you can easily fix this by giving/removing a random permission from the bot's role.",
  "Events.messageCreate.maxRoles": "You can only have a maximum of 30 roles in your message.",
  "Events.messageCreate.noBotRole": "I couldn't find my highest role. Make sure I have a role assigned in this space.",
  "Events.messageCreate.noMessage": "I couldn't find the original message to edit. It may have been deleted.",
  "Events.messageCreate.noPerms": "Need `Add Reactions` permission as the bot heavily relies on them",
  "Events.messageCreate.noReact": "I don't have permission to add reactions so this may not work correctly.",
  "Events.messageCreate.noRoles": "There are no roles in your message, provide some by following this example",
  "Events.messageCreate.perms": "You don't have the required permissions to use this command",
  "Events.messageCreate.perms2": "Permission needed: {permission}",
  "Events.messageCreate.perms3": "If you know you have the correct permission, give any of your roles a random permission. This lets the bot see the updated permissions as sometimes bots can forget what permissions users have.",
  "Events.messageCreate.positions": "There are roles with higher ranks (position) than my highest role in your message, please remove them and try again",
  "Events.messageCreate.prefix": "My prefix is {prefix}",
  "Events.messageCreate.prefix2": "To get started, type {cmd}",
  "Events.messageCreate.stop": "To stop this reaction role collector, send `{prefix}roles stop`\nThis message will delete itself in 3 seconds.",
  "Events.messageCreate.unable": "Unable to send messages in",
  "Events.messageCreate.unavail": "This command is currently unavailable",
  "Events.messageCreate.unknown": "There are unknown roles in your message, please remove them and try again.",
  "Events.messageCreate.wait": "wait {time} before using {cmd} again",
};
function __text(key, vars = {}) {
  return applyVars(MESSAGES[key] ?? key, vars);
}

function botMentioned(client, content) {
  const id = client.user?.id;
  if (!id) return false;
  return content.includes(`<@${id}>`) || content.includes(`<@!${id}>`);
}

function memberHasAnyRole(member, roleIds) {
  if (!member?.roles || !roleIds?.length) return false;
  return roleIds.some((roleId) => member.roles.cache?.has?.(roleId));
}

function policyError(client, message, db, key, vars) {
  return replyEmbed(
    client,
    message,
    new EmbedBuilder()
      .setColor('#FF0000')
      .setDescription(__text(`Events.messageCreate.${key}`, vars)),
  ).catch(() => {});
}

function scheduleChannelSticky(client, message, db, roomId) {
  const channelSticky = db.stickies?.find(
    (sticky) => sticky.channelId === roomId && sticky.enabled,
  );
  if (!channelSticky) return;

  stickyMessages.scheduleSticky(
    client,
    message.spaceId,
    roomId,
    message,
    channelSticky.repostDelayMs,
  );
}

export default async (client, message) => {
  if (!message) return;
  if (message.authorId === '0' || !message.author) return;
  const attachmentCount =
    message.attachments?.size ??
    (Array.isArray(message.attachments) ? message.attachments.length : 0);
  if (!message.content && !(message.embeds?.length > 0) && attachmentCount === 0) return;

  
  void checkTagMessage(client, message).catch(() => {});
  void checkMessage(client, message).catch(() => {});

  if (message.author.bot) return;
  const userId = message.author.id;
  const roomId = message.roomId;
  const db =
    message.spaceId && client.database
      ? await client.database.getGuild(message.spaceId).catch(() => null)
      : null;
  const prefix = prefixFor(client, db);

  
  if (db) {
    if (await checkMediaChannel(client, message, db).catch(() => false)) return;

    if (!message.content) scheduleChannelSticky(client, message, db, roomId);
  }

  if (!message.content) return;

  if (!message.spaceId) {
    const manageSession = client.manageVC.get(userId);
    if (manageSession && !manageSession.inChannel) {
      return manageVC(client, message).catch(() => {});
    }

    const handledFormDM = await handleFormDM(client, message).catch(() => false);
    if (handledFormDM) return;
    return;
  }

  if (db) {

    const manageSession = client.manageVC.get(userId);
    if (manageSession && (manageSession.inChannel ? manageSession.channelId === roomId : false)) {
      return manageVC(client, message).catch(() => {});
    }

    const scheduleSession = client.scheduleCollector.get(userId);
    if (
      scheduleSession &&
      scheduleSession.channelId === roomId &&
      scheduleSession.editMode !== 'menu'
    ) {
      return ScheduleCollector(client, message, db).catch(() => {});
    }

    const stickySession = client.stickyCollector.get(userId);
    if (stickySession && stickySession.channelId === roomId && stickySession.waitingFor) {
      return StickyCollector(client, message, db).catch(() => {});
    }

    const customSession = client.messageCollector.get(userId);
    if (
      customSession?.custom &&
      customSession.stage === 'roles' &&
      customSession.channelId === roomId &&
      !message.content.startsWith(prefix)
    ) {
      return customRoles.handleCustomRoleReply(client, message, db).catch(() => {});
    }

    scheduleChannelSticky(client, message, db, roomId);

    if (db.timezoneConvert) {
      const userData = await client.database.getUser(userId, false).catch(() => null);
      if (userData?.timezone && parseTime(message.content)) {
        message.react('⌚').catch(() => {});
      }
    }
  }

  
  const session = client.messageCollector.get(userId);
  if (session && !session.custom && !session.panelMessageId && session.roomId === roomId) {
    session.prefix = prefix;
    return Collector(client, message);
  }

  const editSession = client.messageEdit.get(userId);
  if (editSession && !editSession.panelMessageId && editSession.roomId === roomId) {
    editSession.prefix = prefix;
    return EditCollector(client, message);
  }

  if (!message.content.startsWith(prefix) && botMentioned(client, message.content)) {
    return replyEmbed(
      client,
      message,
      baseEmbed(client).setDescription(
        `My prefix is \`${prefix}\`. Use \`${prefix}help\` to see the commands.`,
      ),
    );
  }

  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/ +/g);
  const cmd = args.shift()?.toLowerCase();
  if (!cmd) return;

  const command = client.commands.get(cmd) || client.commands.get(client.aliases.get(cmd));
  if (!command) return;

  
  if (db) {
    const policy = (Array.isArray(db.commandSettings) ? db.commandSettings : []).find(
      (entry) => entry?.name === command.config.name,
    );

    if (policy) {
      if (policy.enabled === false) return policyError(client, message, db, 'commandDisabled');

      if (policy.allowedChannels?.length && !policy.allowedChannels.includes(roomId)) {
        return policyError(client, message, db, 'commandChannels', {
          channels: policy.allowedChannels.map((id) => `<#${id}>`).join(', '),
        });
      }

      if (policy.allowedRoles?.length) {
        const member =
          message.member ??
          (await message.space.members.fetch(userId).catch(() => null));
        if (!memberHasAnyRole(member, policy.allowedRoles)) {
          return policyError(client, message, db, 'commandRoles', {
            roles: policy.allowedRoles.map((id) => `<@&${id}>`).join(', '),
          });
        }
      }
    }

    
    if (command.config.permissions?.bitField) {
      const member =
        message.member ?? (await message.space.members.fetch(userId).catch(() => null));
      let bypass = false;
      const bypasses = [];
      for (const entry of Array.isArray(db.bypassRoles) ? db.bypassRoles : []) {
        if (entry?.role && member?.roles?.cache?.has?.(entry.role)) {
          bypasses.push(...(entry.commands ?? []));
        }
      }
      if (bypasses.includes('all') || bypasses.includes(command.config.name)) bypass = true;

      if (!member?.permissions?.has(command.config.permissions.bitField) && !bypass) {
        return replyEmbed(
          client,
          message,
          new EmbedBuilder().setColor('#FF0000').setDescription(
            `You don't have the required permissions to use this command.\n` +
              `${applyVars("Permission needed: {permission}", {
                permission: String(command.config.permissions.name),
              })}\n\nIf you know you have the correct permission, give any of your roles a random permission. This lets the bot see the updated permissions as sometimes bots can forget what permissions users have.`,
          ),
        ).catch(() => {});
      }
    }
  }

  const usedKey = `${userId}-${cmd}`;
  const used = client.used.get(usedKey);
  if (used) {
    if (client.timeout.get(usedKey)) return;
    client.timeout.set(usedKey, used);
    setTimeout(() => client.timeout.delete(usedKey), used);

    const sent = await replyEmbed(
      client,
      message,
      baseEmbed(client).setDescription(
        `<@${userId}>, wait \`${Math.ceil(used / 1000)}s\` before using \`${cmd}\` again`,
      ),
    );

    if (sent?.delete) setTimeout(() => sent.delete().catch(() => {}), used);
    return sent;
  }

  const cooldown = command.config.cooldown ?? 0;
  client.used.set(usedKey, cooldown);
  setTimeout(() => client.used.delete(usedKey), cooldown);

  Promise.allSettled([
    client.vanta.identify({
      userId: message.author.id,
      name: message.author.username,
      discriminator: message.author.discriminator,
    }),
    client.vanta.track({
      event: 'command.used',
      userId: message.author.id,
      groupId: message?.spaceId ?? 'Unknown Space',
      data: { command: cmd },
    }),
  ]);

  try {
    return await command.run(client, message, args, db);
  } catch (error) {
    console.error(color('%', '%4[Command_Error]%7 ::'), error);
    await errorHandler({ type: 'command', client, message, error }).catch(() => {});
  }
};
