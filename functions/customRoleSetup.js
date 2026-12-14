import getRoom from './getRoom.js';
import { removeReactionEmoji } from './reactionActions.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder, PermissionFlagsBits } from '@strafechat/strafe.js';
import * as __req1 from './messageSource.js';
const {parseMessageLink, fetchMessage, SNOWFLAKE_REGEX} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from './syncReactions.js';
const {reactionKey} = { ...(__req2.default ?? {}), ...__req2 };
import * as __req3 from '../api/trackSettings.js';

import { applyVars } from './text.js';
const MESSAGES = {
  "Commands.roles.already": "You already have an active message collector going on! Finish that first before starting a new one. If you would like to turn that collector off, run `{prefix}roles stop`",
  "Commands.roles.create": "Creating",
  "Commands.roles.createExample": "[Channel Mention, optional] [Type: {type}, optional] [Message link or reply, optional]",
  "Commands.roles.customCancelled": "Custom reaction role setup cancelled.",
  "Commands.roles.customEnded": "Custom reaction role setup ended after 10 minutes.",
  "Commands.roles.customHelp": "Set up reaction roles on a message that already exists.\n`{prefix}roles create [#channel] [message link | message ID | reply to a message]`\nI'll send a setup message and a reaction message. React with the emojis you want, then react with ✅ on the setup message.",
  "Commands.roles.customLabel": "Custom",
  "Commands.roles.customNoMessage": "I couldn't send the reaction message. Check my permissions in this channel and try again.",
  "Commands.roles.customNoPerms": "I need `View Channel`, `Add Reactions`, and `Manage Roles` to set up custom reaction roles.",
  "Commands.roles.customNoReactions": "You haven't added any reactions yet. React to my other message first, then click {check}.",
  "Commands.roles.customPartial": "\n\nSome reactions could not be added: {reactions}",
  "Commands.roles.customReactNoRoles": "React to this message with the emojis you want. I couldn't detect roles from that message, so I'll ask for them when you finish.",
  "Commands.roles.customReactRoles": "React to this message with the emojis you want, in this order:\n\n{roles}\n\nThen react with {check} on the setup message.",
  "Commands.roles.customRoleCount": "I need at least {count} roles, but I found {found}. Reply again with one role per line, in reaction order.",
  "Commands.roles.customRolePrompt": "I need {count} role(s) for your reactions. Reply in this channel with each role in the same order, one per line. Role mentions or names both work.",
  "Commands.roles.customRolesTooHigh": "I can't assign these roles because they are above my highest role: {roles}",
  "Commands.roles.customRolesUnknown": "I couldn't find these roles: {roles}",
  "Commands.roles.customStart": "Setting up custom reaction roles for {target} in {channel}.\n\nReact to my next message with the emojis you want on that message, in order. Then react with {check} here to finish or {cross} to cancel.",
  "Commands.roles.customStopped": "Successfully stopped your custom reaction role setup!",
  "Commands.roles.customSuccess": "Added {count} reaction(s) to {target} and saved this custom reaction role setup.",
  "Commands.roles.customTargetGuild": "That message is not in this space.",
  "Commands.roles.customTargetNotFound": "I couldn't find that message. Provide a valid message link or message ID, or reply to the message.",
  "Commands.roles.customTitle": "Custom Message",
  "Commands.roles.customTooMany": "You can only use a maximum of {max} reactions per message.",
  "Commands.roles.delete": "Provide an ID for the reaction role message to delete it",
  "Commands.roles.deleted": "Successfully deleted that reaction role message.",
  "Commands.roles.deleting": "Deleting",
  "Commands.roles.description": "Setup a reaction role message for your space",
  "Commands.roles.dm": "Direct Messages Toggle",
  "Commands.roles.dms": "Successfully toggled DM messages",
  "Commands.roles.edit": "Provide an ID for the reaction role message to edit it",
  "Commands.roles.editing": "Editing",
  "Commands.roles.ended": "The message collector has ended after 25 minutes.",
  "Commands.roles.exclusive": "Provide a message ID to toggle exclusive mode.",
  "Commands.roles.exclusiveExplain": "Exclusive mode limits the reaction message to only give the user one role.",
  "Commands.roles.exclusiveSuccess": "Successfully turned exclusive mode {option} for {message}",
  "Commands.roles.exclusiveTitle": "Exclusive Mode Toggle",
  "Commands.roles.exclusiveView": "Exclusive",
  "Commands.roles.explain": "Explanation",
  "Commands.roles.explain2": "When you create a reaction message (`{prefix}roles create`), you will need to provide it with roles (format: `{role:Blue}`) and I will copy your message. React to my message to automatically update the roles and once you are finished, react with ✅ to complete it.",
  "Commands.roles.fix": "Provide an ID for a reaction role message to fix the reactions on it",
  "Commands.roles.jump": "Jump",
  "Commands.roles.max": "You can only have a maximum of 12 reaction role messages in your space.",
  "Commands.roles.mentionExplain": "Add `{mention}` to your message to use role mentions (<@&ID>) instead of role names when emojis are added. The `{mention}` text will be removed from the final message.",
  "Commands.roles.mentionTitle": "Role Mentions",
  "Commands.roles.msgId": "Message",
  "Commands.roles.noPerms": "I require the `Manage Roles` permission to add roles to users.",
  "Commands.roles.noPerms2": "I require the `Manage Messages` permission to remove reactions to that message.",
  "Commands.roles.noRoles": "There are no reaction role messages setup currently. To add some, type {cmd}",
  "Commands.roles.notFound": "I could not find a reaction role message with that ID.",
  "Commands.roles.notStarted": "You have not started a reaction role collector yet!",
  "Commands.roles.off": "Off",
  "Commands.roles.on": "On",
  "Commands.roles.pick": "Provide what you would like the type of message to be sent. Options: `embed`, `content`",
  "Commands.roles.react": "Send a message you would like to be as your reaction role message. Make sure to put roles following this format: `{role:Blue}` in your message wherever you would like them to be at. To cancel this reaction role collector, react with ❌ to stop it!\n\n**Example**:\n{example}\nOnce the bot replaces your message, react to that new message with emojis in order of the first roles in your message. So if you reacted with :blue_circle:, it will replace `{role:blue}` with \":blue_circle: Blue\"\n\nAfter you reacted with all of your emojis, react with ✅ to complete the reaction collector.",
  "Commands.roles.reactMention": "**Role Mentions:** include `{mention}` anywhere in your message and the bot will mention roles instead of only putting the role's name.",
  "Commands.roles.reactWrong": "Make sure to react to this message instead.",
  "Commands.roles.reactionFix": "Reactions Fix",
  "Commands.roles.reactionFixError": "Failed to remove reactions from the old message. Please check that the bot has the necessary permissions.",
  "Commands.roles.reactionFixExplain": "This sub-command fixes the reactions on a reaction role message.",
  "Commands.roles.reactionFixSuccess": "Successfully fixed reactions on {message}",
  "Commands.roles.recreateBatchFailure": "❌ {target} - {reason}",
  "Commands.roles.recreateBatchLimit": "You can recreate up to {max} messages at once. You provided {count}.",
  "Commands.roles.recreateBatchSummary": "Recreated {success} of {total} messages.",
  "Commands.roles.recreateBotMember": "I couldn't resolve my member in this space.",
  "Commands.roles.recreateGuild": "That message is not in this space.",
  "Commands.roles.recreateHelp": "Rebuild reaction roles from one or more of my existing messages.\n`{prefix}roles recreate <message link | message ID> [, ...]`\nI'll read the emoji/role pairs and the reactions already on each message, then save them as normal reaction role panels. You can do up to 10 at once.",
  "Commands.roles.recreateMissingReactions": "These role lines don't have a matching reaction from me on the message:\n{items}",
  "Commands.roles.recreateMissingRoles": "These reactions from me don't have a matching `<emoji> <role>` line on the message: {items}",
  "Commands.roles.recreateNoReactions": "I couldn't find any reactions added by me on that message.",
  "Commands.roles.recreateNoRoles": "I couldn't find any `<emoji> <role>` pairs in that message.",
  "Commands.roles.recreateNotBot": "That message wasn't sent by me, so I won't recreate reaction roles from it.",
  "Commands.roles.recreateNotFound": "I couldn't find that message. Provide a valid message link or a message ID from this channel.",
  "Commands.roles.recreateSave": "I found the reaction roles, but couldn't save them. Please try again.",
  "Commands.roles.recreateSuccess": "Recreated {count} reaction role(s) for {message}.",
  "Commands.roles.recreateTitle": "Recreate Reaction Roles",
  "Commands.roles.recreateTooHigh": "I can't assign these roles because they are above my highest role: {roles}",
  "Commands.roles.recreateTooMany": "That message has more than {max} reaction roles, which is more than I can save at once.",
  "Commands.roles.recreateUnresolved": "I couldn't match these lines to a role in this space:\n{items}",
  "Commands.roles.recreateUsage": "Provide one or more message links or message IDs separated by commas. Usage: `{prefix}roles recreate <message link | message ID> [, ...]`",
  "Commands.roles.roles": "Roles",
  "Commands.roles.stopped": "Successfully stopped your current reaction role collector!",
  "Commands.roles.success": "Completed reaction role message was sent to {channel}",
  "Commands.roles.successEdit": "Successfully updated the roles/emojis on {message}",
  "Commands.roles.view": "Reaction Roles",
  "Commands.roles.viewing": "Viewing",
};
function __text(key, vars = {}) {
  return applyVars(MESSAGES[key] ?? key, vars);
}
const {trackResource} = { ...(__req3.default ?? {}), ...__req3 };

const SETUP_TIMEOUT = 600000;
const MAX_ROLES = 30;
const LINK_REGEX = /(\d{17,20})\/(\d{17,20})\/(\d{17,20})/;

function escapeRegex(str) {
  return String(str ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function color(value) {
  return /^#?[0-9a-f]{6}$/i.test(String(value ?? '')) ? value : '#A52F05';
}

async function resolveChannel(client, channelId) {
  return getRoom(client, channelId);
}

function guildRoles(guild) {
  const roles = guild?.roles;
  if (!roles) return [];
  const cache = roles.cache ?? roles;
  const values =
    typeof cache?.values === 'function'
      ? [...cache.values()]
      : Array.isArray(roles)
        ? roles
        : [];
  return values.filter((role) => role && role.id && role.name && role.id !== guild.id);
}

function targetText(target) {
  if (!target) return '';
  if (typeof target.content === 'string' && target.content.trim()) return target.content;

  const embeds = target.embeds
    ? [...(target.embeds.values?.() ?? target.embeds)]
    : [];
  const parts = [];

  for (const embed of embeds) {
    if (!embed) continue;
    if (embed.title) parts.push(String(embed.title));
    if (embed.description) parts.push(String(embed.description));
    const fields = Array.isArray(embed.fields)
      ? embed.fields
      : embed.fields?.values
        ? [...embed.fields.values()]
        : [];
    for (const field of fields) {
      if (field?.name) parts.push(String(field.name));
      if (field?.value) parts.push(String(field.value));
    }
  }

  return parts.join('\n').trim();
}

function detectRolesInContent(content, guild) {
  const text = String(content ?? '');
  if (!text.trim()) return [];

  const roles = guildRoles(guild);
  const found = [];

  const mentionRegex = /<@&(\d{17,20})>/g;
  for (const match of text.matchAll(mentionRegex)) {
    const role = roles.find((entry) => entry.id === match[1]);
    if (role) {
      found.push({ start: match.index, end: match.index + match[0].length, role });
    }
  }

  const placeholderRegex = /\{role:\s*([^{}\n]+?)\s*\}/gi;
  for (const match of text.matchAll(placeholderRegex)) {
    const name = match[1].trim();
    const role =
      roles.find((entry) => entry.name.toLowerCase() === name.toLowerCase()) ||
      roles.find((entry) => entry.id === name);
    if (role) {
      found.push({ start: match.index, end: match.index + match[0].length, role });
    }
  }

  const masked = text
    .replace(/<@&\d{17,20}>/g, (match) => ' '.repeat(match.length))
    .replace(placeholderRegex, (match) => ' '.repeat(match.length));

  const spans = [];
  const ordered = [...roles]
    .filter((role) => role.name && role.name.length >= 2)
    .sort((a, b) => b.name.length - a.name.length);

  for (const role of ordered) {
    let haystack = masked;
    const regex = new RegExp(
      `(^|[^\\p{L}\\p{N}_])(${escapeRegex(role.name)})(?=$|[^\\p{L}\\p{N}_])`,
      'giu'
    );

    let match;
    while ((match = regex.exec(haystack)) !== null) {
      const start = match.index + match[1].length;
      const end = start + role.name.length;
      if (spans.some((span) => start < span.end && end > span.start)) continue;

      spans.push({ start, end, role });
      haystack = haystack.slice(0, start) + ' '.repeat(end - start) + haystack.slice(end);
    }
  }

  found.push(...spans);
  found.sort((a, b) => a.start - b.start);

  const seen = new Set();
  const orderedRoles = [];
  for (const span of found) {
    if (!span.role || seen.has(span.role.id)) continue;
    seen.add(span.role.id);
    orderedRoles.push(span.role);
  }

  return orderedRoles;
}

function findRole(guild, token) {
  const roles = guildRoles(guild);
  const value = String(token ?? '').trim();
  if (!value) return null;

  const mention = value.match(/^<@&(\d{17,20})>$/);
  if (mention) return roles.find((role) => role.id === mention[1]) || null;

  const placeholder = value.match(/^\{role:\s*([^{}]+?)\s*\}$/i);
  if (placeholder) {
    const name = placeholder[1].trim();
    return (
      roles.find((role) => role.name.toLowerCase() === name.toLowerCase()) ||
      roles.find((role) => role.id === name) ||
      null
    );
  }

  return (
    roles.find((role) => role.id === value) ||
    roles.find((role) => role.name.toLowerCase() === value.toLowerCase()) ||
    null
  );
}

function resolveRoleInput(input, guild) {
  const text = String(input ?? '').trim();
  if (!text) return [];

  const tokens = [];
  const explicit = /<@&(\d{17,20})>|\{role:\s*([^{}]+?)\s*\}/gi;
  let match;
  while ((match = explicit.exec(text)) !== null) {
    tokens.push(match[0]);
  }

  if (tokens.length === 0) {
    const lines = text
      .split(/\r?\n|,|;/)
      .map((line) => line.trim())
      .filter(Boolean);

    for (const line of lines) {
      const direct = findRole(guild, line);
      if (direct) {
        tokens.push(line);
        continue;
      }

      for (const word of line.split(/\s+/).filter(Boolean)) {
        if (findRole(guild, word)) tokens.push(word);
      }
    }
  }

  const seen = new Set();
  const roles = [];
  for (const token of tokens) {
    const role = findRole(guild, token);
    if (!role || seen.has(role.id)) continue;
    seen.add(role.id);
    roles.push(role);
  }

  return roles;
}

function botHighestRole(me) {
  return [...(me?.roles?.cache?.values?.() ?? me?.roles?.values?.() ?? [])].reduce(
    (highest, role) => (role.position > highest.position ? role : highest),
    { position: -1 }
  );
}

function validateRoles(roles, guild, me) {
  const liveRoles = guildRoles(guild);
  const unknown = [];
  const tooHigh = [];
  const highest = botHighestRole(me);

  for (const role of roles) {
    const roleId = role.id || role.role;
    const live = liveRoles.find((entry) => entry.id === roleId);
    if (!live) {
      unknown.push(role.name || roleId);
      continue;
    }
    if (highest.position >= 0 && live.position >= highest.position) {
      tooHigh.push(live.name);
    }
  }

  return { unknown, tooHigh };
}

function targetLink(message, fallbackGuildId = null) {
  const guildId = fallbackGuildId || message?.spaceId || message?.space?.id || '@me';
  const channelId = message?.roomId || message?.room?.id || '';
  return `https://app.strafe.chat/spaces/${guildId}/rooms/${channelId}/${message?.id || ''}`;
}

function listRoles(roles) {
  return roles.map((role, index) => `**${index + 1}.** ${role.name}`).join('\n');
}

async function resolveCustomTarget(client, message, firstArg, channelArg) {
  const token = String(firstArg ?? '').trim();
  const link = parseMessageLink(token);

  if (link) {
    if (link.guildId !== message.spaceId) return { error: 'guild' };
    const found = await fetchMessage(client, link.channelId, link.messageId);
    if (!found) return { error: 'missing' };
    return found;
  }

  if (message.messageReference?.messageId) {
    const found = await fetchMessage(
      client,
      message.messageReference.roomId ?? message.roomId,
      message.messageReference.messageId
    );
    if (found) return found;
  }

  if (SNOWFLAKE_REGEX.test(token)) {
    let channel = channelArg;
    if (!channel) {
      channel = await resolveChannel(client, message.roomId);
    }
    if (!channel?.messages?.fetch) return { error: 'missing' };
    const found = await foundMessage(channel, token);
    if (!found) return { error: 'missing' };
    return { message: found, channel };
  }

  return null;
}

async function foundMessage(channel, messageId) {
  const found = await channel.messages.fetch(messageId).catch(() => null);
  return found || null;
}

async function startCustomSetup(client, message, db, targetMessage, targetChannel, existingEntry = null) {
  const userId = message.author.id;
  const theme = color(db.theme);
  const check = client.config?.emojis?.check || '✅';
  const cross = client.config?.emojis?.cross || '❌';

  const me =
    message.space?.members.me ??
    (message.space ? await message.space.members.fetchMe().catch(() => null) : null);
  const perms = me?.permissionsIn?.(targetChannel);

  if (
    !me ||
    !perms ||
    !perms.has(PermissionFlagsBits.ViewRoom) ||
    !perms.has(PermissionFlagsBits.AddReactions)
  ) {
    await message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor('#FF0000')
          .setDescription("I need `View Channel`, `Add Reactions`, and `Manage Roles` to set up custom reaction roles."),
      ],
    }).catch(() => {});
    return false;
  }

  const content = targetText(targetMessage);
  let detected = detectRolesInContent(content, message.space).slice(0, MAX_ROLES);

  if (detected.length === 0 && existingEntry?.roles?.length) {
    const roles = guildRoles(message.space);
    detected = existingEntry.roles
      .map((entry) => roles.find((role) => role.id === entry.role))
      .filter(Boolean)
      .slice(0, MAX_ROLES);
  }

  const startEmbed = new EmbedBuilder()
    .setColor(theme)
    .setDescription(
      applyVars("Setting up custom reaction roles for {target} in {channel}.\n\nReact to my next message with the emojis you want on that message, in order. Then react with {check} here to finish or {cross} to cancel.", {
        target: `[${targetMessage.id}](${targetLink(targetMessage)})`,
        channel: `<#${targetChannel.id}>`,
        check,
        cross,
      })
    );

  await message.delete().catch(() => {});

  const controlMessage = await message.room.send({ embeds: [startEmbed] }).catch(() => null);
  if (!controlMessage) return false;

  await controlMessage.react(check).catch(() => {});
  await controlMessage.react(cross).catch(() => {});

  const reactionDescription = detected.length
    ? applyVars("React to this message with the emojis you want, in this order:\n\n{roles}\n\nThen react with {check} on the setup message.", {
        roles: listRoles(detected),
        check,
      })
    : applyVars("React to this message with the emojis you want. I couldn't detect roles from that message, so I'll ask for them when you finish.", { check });

  const reactionMessage = await message.room
    .send({
      embeds: [new EmbedBuilder().setColor(theme).setDescription(reactionDescription)],
    })
    .catch(() => null);

  if (!reactionMessage) {
    await controlMessage.edit({
      embeds: [
        new EmbedBuilder()
          .setColor('#FF0000')
          .setDescription("I couldn't send the reaction message. Check my permissions in this channel and try again."),
      ],
    }).catch(() => {});
    await clearReactions(controlMessage).catch(() => {});
    return false;
  }

  const session = {
    custom: true,
    user: userId,
    guildId: message.spaceId,
    channelId: message.room.id,
    controlMessageId: controlMessage.id,
    reactionMessageId: reactionMessage.id,
    targetChannelId: targetChannel.id,
    targetMessageId: targetMessage.id,
    targetAuthorId: targetMessage.author?.id ?? null,
    type: 'custom',
    stage: 'reacting',
    reactions: [],
    detectedRoles: detected.map((role) => ({
      id: role.id,
      name: role.name,
      position: role.position,
    })),
    roles: [],
    rolesDone: [],
    regex: [],
    existing: existingEntry || null,
    timeout: null,
  };

  const timeout = setTimeout(async () => {
    if (client.messageCollector.get(userId) !== session) return;
    await cancelCustomSetup(client, db, session, 'timeout');
  }, SETUP_TIMEOUT);

  session.timeout = timeout;
  client.messageCollector.set(userId, session);
  return true;
}

async function promptForRoles(client, session, db, count) {
  const theme = color(db.theme);
  const controlMessage = await fetchSetupMessage(client, session, 'control');
  if (!controlMessage) return false;

  session.stage = 'roles';

  await controlMessage.edit({
    embeds: [
      new EmbedBuilder()
        .setColor(theme)
        .setDescription(
          applyVars("I need {count} role(s) for your reactions. Reply in this channel with each role in the same order, one per line. Role mentions or names both work.", { count })
        ),
    ],
  }).catch(() => {});

  await clearReactions(controlMessage).catch(() => {});
  await controlMessage.react(client.config?.emojis?.cross || '❌').catch(() => {});

  const reactionMessage = await fetchSetupMessage(client, session, 'reaction');
  await reactionMessage?.delete().catch(() => {});
  return true;
}

async function fetchSetupMessage(client, session, kind) {
  const channel = await resolveChannel(client, session.channelId);
  if (!channel?.messages?.fetch) return null;
  const id = kind === 'control' ? session.controlMessageId : session.reactionMessageId;
  return channel.messages.fetch(id).catch(() => null);
}

async function finalizeCustomSetup(client, session, userId, db, suppliedRoles = null, replyMessage = null) {
  if (!session || !session.custom) return false;

  const theme = color(db.theme);
  const check = client.config?.emojis?.check || '✅';
  const controlMessage = await fetchSetupMessage(client, session, 'control');

  const fail = async (key, data = {}) => {
    const message = __text(`Commands.roles.${key}`, data);
    if (controlMessage) {
      await controlMessage.edit({
        embeds: [new EmbedBuilder().setColor('#FF0000').setDescription(message)],
      }).catch(() => {});
    }
    return false;
  };

  if (!session.reactions.length) {
    return fail('customNoReactions', { check });
  }
  if (session.reactions.length > MAX_ROLES) {
    return fail('customTooMany', { max: MAX_ROLES });
  }

  const guild = client.spaces?.cache?.get?.(session.guildId) || client.spaces.resolve?.(session.guildId);
  const targetChannel = await resolveChannel(client, session.targetChannelId);
  const targetMessage = await targetChannel?.messages?.fetch(session.targetMessageId).catch(() => null);
  if (!targetChannel || !targetMessage) {
    await cancelCustomSetup(client, db, session, 'missing');
    return false;
  }

  const roles = suppliedRoles?.length ? suppliedRoles : session.detectedRoles;
  if (!roles || roles.length < session.reactions.length) {
    await promptForRoles(client, session, db, session.reactions.length);
    return false;
  }

  const pairs = session.reactions.slice(0, session.reactions.length).map((reaction, index) => ({
    emoji: reaction.emoji,
    emojiKey: reaction.emojiKey,
    role: roles[index].id,
    name: roles[index].name,
    position: index + 1,
  }));

  const guildForValidation =
    guild || (await client.spaces?.fetch?.(session.guildId).catch(() => null));
  const me =
    guildForValidation?.members?.me ??
    (await guildForValidation?.members?.fetchMe?.().catch(() => null));

  if (!guildForValidation || !me) {
    return fail('customNoPerms');
  }

  const { unknown, tooHigh } = validateRoles(pairs, guildForValidation, me);
  if (unknown.length) {
    return fail('customRolesUnknown', { roles: unknown.join(', ') });
  }
  if (tooHigh.length) {
    return fail('customRolesTooHigh', { roles: tooHigh.join(', ') });
  }

  const existingKeys = new Set();
  try {
    for (const reaction of targetMessage.reactions ?? []) {
      const identifier = reaction?.emojiIdentifier;
      if (identifier) existingKeys.add(reactionKey(identifier));
    }
  } catch {}

  const failed = [];
  for (const pair of pairs) {
    if (existingKeys.has(reactionKey(pair.emoji))) continue;
    try {
      await targetMessage.react(pair.emoji);
    } catch {
      failed.push(pair.emoji);
    }
  }

  const freshDb = (await client.database.getGuild(session.guildId, false, true)) || db;
  const existing = (freshDb.roles || []).find((entry) => entry.msgId === targetMessage.id);
  const newKeys = new Set(pairs.map((pair) => reactionKey(pair.emoji)));
  for (const previous of existing?.roles || []) {
    if (!previous?.emoji || newKeys.has(reactionKey(previous.emoji))) continue;
    await removeReactionEmoji(targetMessage, previous.emoji).catch(() => {});
  }

  const entry = {
    msgId: targetMessage.id,
    chanId: targetChannel.id,
    roles: pairs,
    custom: true,
    type: 'custom',
    authorId: targetMessage.author?.id ?? null,
    exclusive: existing?.exclusive ?? session.existing?.exclusive ?? null,
  };

  if (existing) {
    await client.database.updateGuildAtomic(
      session.guildId,
      { $set: { 'roles.$': entry } },
      { 'roles.msgId': targetMessage.id }
    );
  } else {
    await client.database.updateGuildAtomic(session.guildId, {
      $push: { roles: entry },
    });
  }

  await trackResource(client, {
    userId,
    groupId: session.guildId,
    category: 'reactionroles',
    key: 'roles',
    action: existing ? 'update' : 'create',
    label: existing ? 'Reaction Role Panel' : 'Reaction Role Panel',
    value: {
      msgId: entry.msgId,
      chanId: entry.chanId,
      exclusive: entry.exclusive,
      roles: entry.roles,
      type: 'custom',
      custom: true,
    },
    previous: existing
      ? {
          msgId: existing.msgId,
          chanId: existing.chanId,
          exclusive: existing.exclusive ?? null,
          roles: existing.roles,
          custom: existing.custom === true,
        }
      : null,
  }).catch(() => {});

  const success = applyVars("Added {count} reaction(s) to {target} and saved this custom reaction role setup.", {
    count: pairs.length,
    target: `[${targetMessage.id}](${targetLink(targetMessage, session.guildId)})`,
  });
  const description = failed.length
    ? `${success}${applyVars("\n\nSome reactions could not be added: {reactions}", {
        reactions: failed.join(' '),
      })}`
    : success;

  if (controlMessage) {
    await controlMessage.edit({
      embeds: [new EmbedBuilder().setColor(theme).setDescription(description)],
    }).catch(() => {});
    await clearReactions(controlMessage).catch(() => {});
  }

  const reactionMessage = await fetchSetupMessage(client, session, 'reaction');
  await reactionMessage?.delete().catch(() => {});
  if (replyMessage) await replyMessage.delete().catch(() => {});

  return finishSession(client, session);
}

function finishSession(client, session) {
  clearTimeout(session.timeout);
  if (client.messageCollector.get(session.user) === session) {
    client.messageCollector.delete(session.user);
  }
  return true;
}

async function cancelCustomSetup(client, db, session, reason = 'cancel') {
  if (!session) return false;
  const controlMessage = await fetchSetupMessage(client, session, 'control');
  const reactionMessage = await fetchSetupMessage(client, session, 'reaction');

  const keys = {
    cancel: 'customCancelled',
    timeout: 'customEnded',
    stop: 'customStopped',
    missing: 'customTargetNotFound',
  };
  const key = keys[reason] || keys.cancel;

  if (controlMessage) {
    await controlMessage.edit({
      embeds: [
        new EmbedBuilder()
          .setColor(reason === 'cancel' || reason === 'stop' ? color(db.theme) : '#FF0000')
          .setDescription(__text(`Commands.roles.${key}`)),
      ],
    }).catch(() => {});
    await clearReactions(controlMessage).catch(() => {});
  }

  await reactionMessage?.delete().catch(() => {});
  return finishSession(client, session);
}

async function handleCustomRoleReply(client, message, db) {
  const session = client.messageCollector.get(message.author.id);
  if (!session?.custom || session.stage !== 'roles') return false;
  if (session.channelId !== message.roomId) return false;

  const roles = resolveRoleInput(message.content, message.space);
  if (roles.length < session.reactions.length) {
    await message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor('#FF0000')
          .setDescription(
            applyVars("I need at least {count} roles, but I found {found}. Reply again with one role per line, in reaction order.", {
              count: session.reactions.length,
              found: roles.length,
            })
          ),
      ],
    }).catch(() => {});
    return true;
  }

  await finalizeCustomSetup(client, session, message.author.id, db, roles, message);
  return true;
}

function addReactionToSession(session, reaction) {
  if (!session || session.stage !== 'reacting') return false;
  if (session.reactions.length >= MAX_ROLES) return false;

  const raw = reaction.emoji || {};
  const isCustom = Boolean(raw.id);
  const emote = isCustom
    ? `<${raw.animated ? 'a' : ''}:${raw.name}:${raw.id}>`
    : raw.name || reaction.emoji?.name;
  const key = isCustom ? raw.id : emote;

  if (!key || session.reactions.some((entry) => entry.emojiKey === key)) return false;

  session.reactions.push({
    emoji: emote,
    emojiKey: key,
    position: session.reactions.length + 1,
  });
  return true;
}

function removeReactionFromSession(session, reaction) {
  if (!session || session.stage !== 'reacting') return false;

  const raw = reaction.emoji || {};
  const key = raw.id || raw.name || reaction.emoji?.name;
  if (!key) return false;

  const before = session.reactions.length;
  session.reactions = session.reactions.filter((entry) => entry.emojiKey !== key);
  return session.reactions.length !== before;
}

export default {
  SETUP_TIMEOUT,
  MAX_ROLES,
  escapeRegex,
  targetText,
  detectRolesInContent,
  resolveRoleInput,
  resolveCustomTarget,
  startCustomSetup,
  finalizeCustomSetup,
  cancelCustomSetup,
  handleCustomRoleReply,
  addReactionToSession,
  removeReactionFromSession,
  fetchSetupMessage,
  validateRoles,
  targetLink,
  LINK_REGEX,
};
