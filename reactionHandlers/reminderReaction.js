const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const crypto = require('node:crypto');
const { EmbedBuilder } = require('@strafechat/strafe.js');
const { handleNewReminder } = require('../functions/checkReminders.js');
const { findUserWatcher, WATCH_EMOJI, beginSelfSend, endSelfSend } = require('../functions/checkReactionReminders.js');
const { buildFingerprint, attachNames, buildSample, createProfile } = require('../functions/messageSimilarity.js');
const fetchTime = require('../functions/fetchTime.js').default;

const MAX_REMINDERS = 25;
const MAX_MESSAGE_LENGTH = 400;
const DISPLAY_LENGTH = 120;
const MIN_TIME_SECONDS = 59;
const MAX_TIME_SECONDS = 63115209;
const CONFIRM_TIME_MS = 30000;
const CODE_CHARS_REGEX = /[`\\]/g;
const DISPLAY_WHITESPACE_REGEX = /\s+/g;

const TEXT = {
  clickCreated: 'Got it, I will remind you in **{time}** ({date}).\n\n{message}',
  clickDuplicate:
    'You already have a reminder for this message set for **{time}** ({date}). Make another one?\n\n{message}\n\nReact with {yes} to make another reminder or {no} to keep the one you have.',
  maxReminders:
    'You can only have a maximum of {max} reminders at a time.\n\nDelete some with `{cmd1}` or view them with `{cmd2}`.',
  clickFooter: 'Reminder set by {user}',
};

function fill(text, vars = {}) {
  return String(text ?? '').replace(/\{(\w+)\}/g, (match, key) => vars[key] ?? match);
}

function truncate(str, maxLen) {
  if (!str) return str;
  return str.length > maxLen ? str.substring(0, maxLen - 3) + '...' : str;
}

function escapeCode(text) {
  return String(text ?? '').replace(CODE_CHARS_REGEX, '\\$&');
}

function codeSample(text, maxLen = DISPLAY_LENGTH) {
  const flat = String(text ?? '').replace(DISPLAY_WHITESPACE_REGEX, ' ').trim();
  return `\`${escapeCode(truncate(flat, maxLen))}\``;
}

function choiceEmojis(client) {
  return {
    yes: client.config?.emojis?.check || '✅',
    no: client.config?.emojis?.cross || '❌',
  };
}

function timeLabel(durationSeconds) {
  return fetchTime(durationSeconds * 1000, null, false, true).replace(/,/g, '');
}

async function replyTracked(target, payload) {
  beginSelfSend();
  let sent;
  try {
    sent = await target.reply(payload);
    return sent;
  } finally {
    endSelfSend(sent?.id);
  }
}

async function clearReactions(message) {
  const reactions = message?.reactions?.cache;
  if (!reactions) return;

  const trigger = reactions.get?.(WATCH_EMOJI);
  if (trigger?.remove) {
    await trigger.remove().catch(() => {});
  }
}

function createdEmbed(options) {
  const embed = new EmbedBuilder()
    .setColor(options.color)
    .setDescription(
      fill(TEXT.clickCreated, {
        time: options.timeStr,
        date: `<t:${options.timestamp}:f>`,
        message: codeSample(options.reminderText),
        emoji: WATCH_EMOJI,
      }),
    );
  if (options.footer) embed.setFooter(options.footer);
  return embed;
}

async function storeReminder(client, options) {
  const reminder = {
    id: crypto.randomUUID(),
    timestamp: options.timestamp,
    message: options.reminderText,
    channelId: options.channelId,
    sourceMessageId: options.sourceMessageId,
    createdAt: options.now,
    type: 'guild',
  };

  const userData = await client.database.getUser(options.userId, true);
  if (!userData) return null;

  await client.database.addUserReminder(options.userId, reminder);

  handleNewReminder(options.userId, reminder);
  return reminder;
}

function findExistingReminder(reminders, channelId, sourceMessageId, now) {
  return (reminders || []).find(
    (reminder) =>
      reminder?.channelId === channelId &&
      reminder?.sourceMessageId === sourceMessageId &&
      Number(reminder?.timestamp) > now,
  );
}

function maxRemindersText() {
  return fill(TEXT.maxReminders, {
    max: MAX_REMINDERS,
    cmd1: '`remind delete <index>`',
    cmd2: '`remind list`',
  });
}

async function askForAnother(client, options) {
  const { yes, no } = choiceEmojis(client);

  const embed = new EmbedBuilder()
    .setColor(options.color)
    .setDescription(
      fill(TEXT.clickDuplicate, {
        time: options.timeStr,
        date: `<t:${options.existing.timestamp}:f>`,
        message: codeSample(options.reminderText),
        yes,
        no,
      }),
    );
  if (options.footer) embed.setFooter(options.footer);

  const prompt = await replyTracked(options.reactionMsg, { embeds: [embed] });
  await prompt.react(yes).catch(() => {});
  await prompt.react(no).catch(() => {});

  const answered = await new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    let collector;
    try {
      collector = prompt.createReactionCollector({
        filter: (r, user) =>
          (r.emoji?.name === yes || r.emoji?.name === no) && user?.id === options.userId,
        time: CONFIRM_TIME_MS,
      });
    } catch {
      finish(null);
      return;
    }

    collector.on('collect', (r) => finish(r.emoji?.name === yes));
    collector.on('end', () => finish(null));
  });

  if (answered === true) {
    const latest = await client.database.getUser(options.userId, true);
    if ((latest?.reminders?.length || 0) >= MAX_REMINDERS) {
      await prompt
        .edit({
          embeds: [new EmbedBuilder().setColor('#FF0000').setDescription(maxRemindersText())],
        })
        .catch(() => {});
    } else {
      await storeReminder(client, options);
      await prompt.edit({ embeds: [createdEmbed(options)] }).catch(() => {});
    }
  } else {
    await prompt.delete().catch(() => {});
  }

  return answered === true;
}

export default async function reminderReactionHandler(client, reaction, userId, reactionMsg) {
  if (reaction?.emoji?.name !== WATCH_EMOJI) return false;
  if (!reactionMsg) return false;

  const spaceId = reactionMsg.spaceId || reaction.spaceId || null;
  const roomId = reactionMsg.roomId || reactionMsg.room?.id || reaction.roomId || null;
  if (!spaceId || !roomId) return false;

  const spaceDb = await client.database.getGuild(spaceId, false).catch(() => null);
  const color = spaceDb?.theme || '#A52F05';

  const profile = createProfile(buildFingerprint(reactionMsg), attachNames(reactionMsg));

  const match = await findUserWatcher(userId, profile, spaceId, roomId);
  if (!match) return false;

  const durationSeconds = Math.floor(Number(match.watcher.durationSeconds));
  if (!Number.isFinite(durationSeconds)) return false;
  if (durationSeconds < MIN_TIME_SECONDS || durationSeconds > MAX_TIME_SECONDS) return false;

  const userData = await client.database.getUser(userId, true);
  if (!userData) return false;

  if ((userData.reminders?.length || 0) >= MAX_REMINDERS) {
    await replyTracked(reactionMsg, {
      embeds: [new EmbedBuilder().setColor('#FF0000').setDescription(maxRemindersText())],
    }).catch(() => {});
    await clearReactions(reactionMsg);
    return true;
  }

  const now = Math.floor(Date.now() / 1000);
  const timestamp = now + durationSeconds;
  const sample = buildSample(reactionMsg);
  const customMessage =
    typeof match.watcher.reminderMessage === 'string'
      ? match.watcher.reminderMessage.trim()
      : '';
  const reminderText = (customMessage || sample || profile.fingerprint).slice(
    0,
    MAX_MESSAGE_LENGTH,
  );

  const owner = await client.users.fetch(userId).catch(() => null);
  const ownerName = owner
    ? owner.displayName || owner.username || owner.globalName || `<@${userId}>`
    : null;

  const footer = ownerName
    ? {
        text: fill(TEXT.clickFooter, { user: ownerName }),
        iconURL:
          owner?.displayAvatarURL?.({ size: 128 }) ||
          owner?.avatarURL?.({ size: 128 }) ||
          undefined,
      }
    : null;

  const options = {
    userId,
    color,
    footer,
    now,
    timestamp,
    timeStr: timeLabel(durationSeconds),
    channelId: roomId,
    sourceMessageId: reactionMsg.id || null,
    reminderText,
    reactionMsg,
  };

  const existing = findExistingReminder(
    userData.reminders,
    roomId,
    options.sourceMessageId,
    now,
  );

  if (existing) {
    await askForAnother(client, { ...options, existing });
    await clearReactions(reactionMsg);
    return true;
  }

  await storeReminder(client, options);
  await replyTracked(reactionMsg, { embeds: [createdEmbed(options)] }).catch(() => {});
  await clearReactions(reactionMsg);
  return true;
}
