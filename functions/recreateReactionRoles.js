import getRoom from './getRoom.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import * as __req0 from './messageSource.js';
const {parseMessageLink, fetchMessage, SNOWFLAKE_REGEX} = { ...(__req0.default ?? {}), ...__req0 };
import * as __req1 from './customRoleSetup.js';
const {validateRoles, targetLink} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from '../api/trackSettings.js';
const {trackResource} = { ...(__req2.default ?? {}), ...__req2 };
import { addPanel, updatePanel } from './panels.js';

const MAX_ROLES = 30;

// The library keeps reactions in a manager, not in an array.
function reactionsOf(message) {
  const manager = message?.reactions;
  if (!manager) return [];
  if (typeof manager.cache?.values === 'function') return [...manager.cache.values()];
  if (typeof manager.values === 'function') return [...manager.values()];
  return Array.isArray(manager) ? manager : [];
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

function messageText(message) {
  const parts = [];

  if (typeof message?.content === 'string' && message.content.trim()) {
    parts.push(message.content);
  }

  for (const embed of message?.embeds ?? []) {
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

  return parts.join('\n');
}

function displayEmoji(emoji) {
  if (!emoji) return '';
  // A custom emoji may not be in the space cache, so its name can be missing.
  // The underscore keeps the id, which is what the reaction handler matches on.
  if (emoji.id) return `<${emoji.animated ? 'a' : ''}:${emoji.name ?? '_'}:${emoji.id}>`;
  return emoji.name ? String(emoji.name) : '';
}

function reactionKey(reaction) {
  const emoji = reaction?.emoji;
  if (emoji?.id) return `custom:${emoji.id}`;
  return `unicode:${emoji?.name || reaction?.identifier || ''}`;
}

function emojiCandidates(reaction) {
  const emoji = reaction?.emoji;
  const display = displayEmoji(emoji);
  if (!display) return [];

  const candidates = [display];

  if (emoji.id) {
    if (emoji.name) {
      candidates.push(`${emoji.animated ? 'a:' : ''}${emoji.name}:${emoji.id}`);
      candidates.push(`:${emoji.name}:`);
    }
    candidates.push(`custom:${emoji.id}`);
  } else {
    candidates.push(display.replace(/\uFE0F/g, ''));
  }

  return [...new Set(candidates.filter(Boolean))].sort((a, b) => b.length - a.length);
}

function cleanLine(line) {
  return String(line ?? '')
    .replace(/^\uFEFF/, '')
    .trim()
    .replace(/^[-*•]\s+/, '')
    .trim();
}

function isEmojiToken(token) {
  if (!token) return false;
  if (/^<a?:[^:>\s]+:\d+>$/.test(token)) return true;
  if (/^(?:a:)?[A-Za-z0-9_+-]+:\d+$/.test(token)) return true;
  if (/^[0-9#*]\uFE0F?\u20E3$/u.test(token)) return true;
  if (/^[\u{1F1E6}-\u{1F1FF}]{2}$/u.test(token)) return true;
  return /\p{Extended_Pictographic}/u.test(token);
}

function splitRoleLine(line) {
  const space = line.search(/\s/);
  if (space === -1) return null;

  const emoji = line.slice(0, space);
  if (!isEmojiToken(emoji)) return null;

  return { emoji, rest: line.slice(space + 1) };
}

function cleanRemainder(value) {
  return String(value ?? '')
    .replace(/^[\uFE0E\uFE0F]+/u, '')
    .trim()
    .replace(/^[-–—|:•>]\s*/, '')
    .trim();
}

function resolveRole(value, roles, options = {}) {
  const text = cleanRemainder(value);
  if (!text) return null;

  let name = text
    .replace(/^@/, '')
    .replace(/^\*\*(.*?)\*\*$/, '$1')
    .replace(/^__(.*?)__$/, '$1')
    .replace(/^`(.*?)`$/, '$1')
    .trim();

  if (!name) return null;

  const mention = /^<@&(\d{17,20})>/.exec(name);
  if (mention) return roles.find((role) => role.id === mention[1]) || null;

  const lower = name.toLowerCase();
  const exact = roles.find((role) => String(role.name).toLowerCase() === lower);
  if (exact) return exact;

  const byId = roles.find((role) => role.id === name);
  if (byId) return byId;
  if (options.prefix === false) return null;

  const prefix = roles
    .filter((role) => role.name && lower.startsWith(String(role.name).toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length)[0];

  if (!prefix) return null;

  const tail = name.slice(prefix.name.length);
  if (!tail || !/^[\p{L}\p{N}_]/u.test(tail)) return prefix;

  return null;
}

function parseReactionRoles(message, guild) {
  const botReactions = reactionsOf(message).filter(
    (reaction) => reaction?.me === true && reaction?.identifier
  );

  if (botReactions.length === 0) return { error: 'noReactions' };
  if (botReactions.length > MAX_ROLES) return { error: 'tooMany', max: MAX_ROLES };

  const roles = guildRoles(guild);
  if (roles.length === 0) return { error: 'noRoles' };

  const lines = messageText(message)
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);

  const candidates = [];
  for (const reaction of botReactions) {
    for (const text of emojiCandidates(reaction)) {
      candidates.push({ text, reaction });
    }
  }
  candidates.sort((a, b) => b.text.length - a.text.length);

  const mappings = [];
  const mappedKeys = new Set();
  const unresolved = [];
  const missingReactions = [];

  for (const line of lines) {
    const match = candidates.find((candidate) => line.startsWith(candidate.text));
    if (match) {
      const key = reactionKey(match.reaction);
      if (mappedKeys.has(key)) continue;

      const remainder = cleanRemainder(line.slice(match.text.length));
      if (!remainder) continue;

      const role = resolveRole(remainder, roles);
      if (!role) {
        unresolved.push(line);
        continue;
      }

      mappedKeys.add(key);
      mappings.push({
        reaction: match.reaction,
        role,
        position: mappings.length + 1,
      });
      continue;
    }

    const roleLine = splitRoleLine(line);
    if (!roleLine) continue;
    if (!resolveRole(roleLine.rest, roles, { prefix: false })) continue;

    missingReactions.push(line);
  }

  if (unresolved.length) {
    return { error: 'unresolved', items: unresolved.slice(0, 10) };
  }
  if (missingReactions.length) {
    return { error: 'missingReactions', items: missingReactions.slice(0, 10) };
  }
  if (mappings.length === 0) return { error: 'noRoles' };

  const missingRoles = botReactions
    .filter((reaction) => !mappedKeys.has(reactionKey(reaction)))
    .map((reaction) => displayEmoji(reaction.emoji))
    .filter(Boolean);

  if (missingRoles.length) {
    return { error: 'missingRoles', items: missingRoles.slice(0, 10) };
  }

  return { mappings };
}

async function resolveTarget(client, message, token) {
  const value = String(token ?? '').trim();
  if (!value) return { error: 'usage' };

  const link = parseMessageLink(value);
  if (link) {
    if (link.spaceId !== String(message.spaceId)) return { error: 'guild' };

    const found = await fetchMessage(client, link.channelId, link.messageId);
    if (!found) return { error: 'notFound' };
    return found;
  }

  if (!SNOWFLAKE_REGEX.test(value)) return { error: 'usage' };

  const channel = await getRoom(client, message.roomId).catch(() => null);
  if (!channel?.messages?.fetch) return { error: 'notFound' };

  const found = await channel.messages.fetch(value).catch(() => null);
  return found ? { message: found, channel } : { error: 'notFound' };
}

async function recreateReactionRoles(client, message, db, token) {
  const target = await resolveTarget(client, message, token);
  if (target.error) return { ok: false, error: target.error };

  const targetMessage = target.message;
  if (targetMessage?.spaceId && targetMessage.spaceId !== message.spaceId) {
    return { ok: false, error: 'guild' };
  }
  if (!client.user?.id || targetMessage.author?.id !== client.user.id) {
    return { ok: false, error: 'notBot' };
  }

  let guild = client.spaces.resolve?.(message.spaceId) || null;
  if (!guild && typeof client.spaces?.fetch === 'function') {
    guild = await client.spaces.fetch(message.spaceId).catch(() => null);
  }
  if (!guild) return { ok: false, error: 'guild' };

  const parsed = parseReactionRoles(targetMessage, guild);
  if (parsed.error) return { ok: false, ...parsed };

  let me = guild.members?.me || null;
  if (!me && typeof guild.members?.fetchMe === 'function') {
    me = await guild.members.fetchMe().catch(() => null);
  }
  if (!me) return { ok: false, error: 'botMember' };

  const { tooHigh } = validateRoles(
    parsed.mappings.map((mapping) => ({
      id: mapping.role.id,
      name: mapping.role.name,
    })),
    guild,
    me
  );

  if (tooHigh.length) {
    return { ok: false, error: 'tooHigh', roles: tooHigh.slice(0, 10) };
  }

  const freshDb = (await client.database
    .getGuild(message.spaceId, false, true)
    .catch(() => null)) || db;

  const freshGuild = freshDb?.toObject ? freshDb.toObject() : freshDb;
  const existingEntries = Array.isArray(freshGuild?.roles)
    ? freshGuild.roles
    : Array.isArray(db?.roles)
      ? db.roles
      : [];
  const existing = existingEntries.find((entry) => entry.msgId === targetMessage.id);

  const entry = {
    msgId: targetMessage.id,
    chanId: target.channel?.id || targetMessage.roomId,
    roles: parsed.mappings.map(({ reaction, role, position }) => ({
      emoji: displayEmoji(reaction.emoji),
      emojiKey: reaction.emoji?.id || reaction.emoji?.name || reaction.identifier,
      role: role.id,
      name: role.name,
      position,
    })),
    exclusive: existing?.exclusive ?? null,
    type: targetMessage.content?.trim() ? 'content' : 'embed',
    authorId: targetMessage.author?.id ?? client.user.id,
    ...(existing?.custom ? { custom: true } : {}),
  };

  // addPanel creates the space row when the database is empty.
  const saved = existing
    ? await updatePanel(client, message.spaceId, targetMessage.id, entry).catch(() => null)
    : await addPanel(client, message.spaceId, entry).catch(() => null);

  if (!saved) return { ok: false, error: 'save' };

  await trackResource(client, {
    userId: message.author.id,
    groupId: message.spaceId,
    category: 'reactionroles',
    key: 'roles',
    action: existing ? 'update' : 'create',
    label: 'Reaction Role Panel',
    value: {
      msgId: entry.msgId,
      chanId: entry.chanId,
      exclusive: entry.exclusive,
      roles: entry.roles,
      type: entry.type,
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

  return {
    ok: true,
    entry,
    count: entry.roles.length,
    updated: Boolean(existing),
    link: targetLink(targetMessage, message.spaceId),
  };
}

export { recreateReactionRoles, parseReactionRoles, resolveRole };

export default {
  recreateReactionRoles,
  parseReactionRoles,
  resolveRole,
};
