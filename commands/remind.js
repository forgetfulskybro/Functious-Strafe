const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const crypto = require('crypto');
const fetchTime = require('../functions/fetchTime.js').default;
const { handleNewReminder, handleDeletedReminder } = require('../functions/checkReminders.js');
const { EmbedBuilder } = require('@strafechat/strafe.js');
const { parseTimeForUser, parseWatchTime } = require('../functions/reminderTime.js');
const { addWatcher, removeWatchers, MAX_WATCHERS, WATCH_EMOJI, beginSelfSend, endSelfSend } = require('../functions/checkReactionReminders.js');
const { buildFingerprint, buildSample, detectSourceType, attachNames, isMatchable } = require('../functions/messageSimilarity.js');
const { isSourceToken, resolveSource } = require('../functions/messageSource.js');

const { applyVars } = require('../functions/text.js');

const EMBED_COLORS = {
  ERROR: "#FF0000",
  DEFAULT: "#A52F05",
};

const CONFIG = {
  MAX_REMINDERS: 25,
  MAX_MESSAGE_LENGTH: 400,
  DISPLAY_LENGTH: 120,
  MIN_TIME_SECONDS: 59,
  MAX_TIME_SECONDS: 63115209,
  WORDS_TO_REMOVE: ["me", "to", "for"],
  MENTIONS: ["@here", "@everyone"]
};

const CODE_CHARS_REGEX = /[`\\]/g;
const DISPLAY_WHITESPACE_REGEX = /\s+/g;
const CONFIRM_TIME_MS = 30000;

function truncate(str, maxLen) {
  if (!str) return str;
  return str.length > maxLen ? str.substring(0, maxLen - 3) + "..." : str;
}

function escapeCode(text) {
  return String(text ?? "").replace(CODE_CHARS_REGEX, "\\$&");
}

function codeSample(text, maxLen = CONFIG.DISPLAY_LENGTH) {
  const flat = String(text ?? "").replace(DISPLAY_WHITESPACE_REGEX, " ").trim();
  return `\`${escapeCode(truncate(flat, maxLen))}\``;
}

async function sendTracked(channel, payload) {
  beginSelfSend();
  let sent;
  try {
    sent = await channel.send(payload);
    return sent;
  } finally {
    endSelfSend(sent?.id);
  }
}

async function clearReactions(message) {
  const reactions = message?.reactions?.cache;
  if (!reactions) return;
  for (const reaction of [...reactions.values()]) {
    await reaction.remove().catch(() => {});
  }
}

function cleanReminderMessage(text) {
  let cleaned = text;
  CONFIG.MENTIONS.forEach(mention => {
    cleaned = cleaned.replace(new RegExp(mention, 'gi'), '');
  });

  const words = cleaned.split(/\s+/).filter(w => w.length > 0);
  const removedWords = new Set();
  let contentStarted = false;

  return words
    .filter((word) => !CONFIG.MENTIONS.includes(word.toLowerCase()))
    .filter((word) => {
      const lowerWord = word.toLowerCase();
      if (contentStarted) return true;
      
      if (CONFIG.WORDS_TO_REMOVE.includes(lowerWord) && !removedWords.has(lowerWord)) {
        removedWords.add(lowerWord);
        return false;
      }
      
      contentStarted = true;
      return true;
    })
    .join(" ");
}

function cleanWatcherMessage(text) {
  return String(text ?? "")
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .filter((word) => !CONFIG.MENTIONS.includes(word.toLowerCase().replace(/[<>]/g, "")))
    .join(" ");
}

function createEmbed(color, title = null, description = null) {
  const embed = new EmbedBuilder().setColor(color);
  if (title) embed.setTitle(title);
  if (description) embed.setDescription(description);
  return embed;
}

function getExamples(prefix, client) {
  return {
    basic: `\`${prefix}remind in 2 hours Take a break\`\n\`${prefix}remind 1h30m meeting\``,
    dm: `\`${prefix}remind dm tomorrow at 5pm Call mom\``,
    list: `\`${prefix}remind list\``,
    delete: `\`${prefix}remind delete 1\``,
    create: `\`${prefix}remind in 30 minutes Take a break\``,
    timeFormats: "`in 30 minutes`, `tomorrow at 5pm`, `next Monday at 9am`",
    shortFormats: "`1h2m` (1 hour 2 min), `2d` (2 days), `30s` (30 seconds)",
    add: `\`${prefix}remind add <message> <time> [reminder text]\``,
    rlist: `\`${prefix}remind rlist\``,
    rdelete: `\`${prefix}remind rdelete 1\``,
  };
}

function errorEmbed(prefix, type, client, extra = "") {
  const examples = getExamples(prefix, client);
  const messages = {
    noArgs: `Please provide a time and message, or use \`list\` or \`delete <index>\n\n**Example:**\n${examples.basic}\n${examples.list}\n${examples.delete}`,
    noInput: `Please provide a time and message for the reminder.\n\n**Example:**\n${examples.basic}\n${examples.dm}`,
    noMessage: `Please provide a message for the reminder.\n\n**Example:**\n${examples.create}\n\`${prefix}remind 2h meeting with team\``,
    invalidTime: `Invalid time format.\n\n**Example:**\n${examples.basic}\n\`${prefix}remind tomorrow at 5pm call mom\``,
    pastTime: `Reminder time must be in the future.\n\n**Example:**\n\`${prefix}remind in 30 minutes ...\`\n\`${prefix}remind 2 hours ...\`\n\`${prefix}remind tomorrow at 5pm ...\``,
    tooShort: `Reminder time must be at least 1 minute in the future.\n\n**Example:**\n\`${prefix}remind in 1 minute ...\`\n\`${prefix}remind in 5 minutes ...\`\n\`${prefix}remind 1h ...\``,
    tooLong: `${applyVars("Reminder message is too long. Maximum is {max} characters.", { "max": CONFIG.MAX_MESSAGE_LENGTH })}\n${extra}`,
    maxReminders: applyVars("You can only have a maximum of {max} reminders at a time.\n\nDelete some with `{cmd1}` or view them with `{cmd2}`.", { "max": CONFIG.MAX_REMINDERS, "cmd1": `${prefix}remind delete <index>`, "cmd2": `${prefix}remind list` }),
    noReminders: `You have no reminders set.\n\n**Create one:** ${examples.create}`,
    invalidIndex: applyVars("Invalid reminder index.\n\nUse `{cmd}` to see valid indices.", { "cmd": `${prefix}remind list` }),
    deleteUsage: `Please provide a valid reminder index to delete.\n\n**Example:** ${examples.delete}`,
    tooFar: `The time you provided is too far in the future. The maximum time is 2 years.\n\n**Example:**\n\`${prefix}remind 1 year ...\`\n\`${prefix}remind 1y ...\``,
    numberOnly: `\n\n**Example:**\n${examples.basic}\n${examples.list}\n${examples.delete}`,
    addNoTime: `Please provide how long the reminder should be.\n\n**Example:**\n${examples.add}`,
    addInvalidTime: `I couldn't understand that time. Provide a duration like \`2h\`, \`30m\`, or \`in 2 hours\`.\n\n**Example:**\n${examples.add}\n\`${prefix}remind add <message link> 2h take the bins out\``,
    addNoSource: `I couldn't find that message. Reply to a message, pass its ID in this channel, or paste a message link.\n\n**Example:**\n${examples.add}`,
    addNoGuild: "This only works in a space channel.",
    addMessageTooLong: `${applyVars("That reminder message is too long. The maximum is {max} characters.", { "max": CONFIG.MAX_MESSAGE_LENGTH })}\n${extra}`,
    addTooShort: "That message is too short to match reliably. Pick one with a bit more text.",
    addNotTextChannel: "I can only watch text channels. Pick a message in a text channel.",
    addMaxWatchers: applyVars("You can only have a maximum of {max} reaction reminders.\n\nManage them with `{cmd}`.", { "max": MAX_WATCHERS, "cmd": `${prefix}remind rlist` }),
    noReactionReminders: `You have no reaction reminders set.\n\n**Example:** ${examples.add}`,
    rdeleteUsage: `Please provide a valid reaction reminder index to delete.\n\n**Example:** ${examples.rdelete}`,
    rdeleteInvalidIndex: applyVars("Invalid reaction reminder index.\n\nUse `{cmd}` to see valid indices.", { "cmd": `${prefix}remind rlist` }),
    dmUnsupported: "Strafe has no direct messages, so DM reminders are not available. Use a normal reminder and I will post it in the room instead.",
  };
  return createEmbed(EMBED_COLORS.ERROR, null, messages[type]);
}

function successEmbed(message, themeColor) {
  return createEmbed(themeColor, null, message);
}

function infoEmbed(title, description, themeColor) {
  return createEmbed(themeColor, title, description);
}

async function getSortedReminders(userId, client) {
  const userData = await client.database.getUser(userId, false);
  if (!userData) return { userData: null, reminders: [] };

  const sortedReminders = (userData.reminders || [])
    .map(r => r.toObject ? r.toObject() : r)
    .sort((a, b) => a.timestamp - b.timestamp)
    .map(r => ({ ...r, type: r.type === "dm" ? "DM" : "Guild" }));

  return { userData, reminders: sortedReminders };
}

async function deleteReminder(userId, index, client) {
  const { userData, reminders } = await getSortedReminders(userId, client);
  if (!userData || index < 0 || index >= reminders.length) {
    return { success: false, error: !userData ? "noReminders" : "invalidIndex" };
  }

  const reminderToDelete = reminders[index];

  handleDeletedReminder(userId, reminderToDelete.id);

  await client.database.deleteUserReminder(userId, reminderToDelete.id);
  return { success: true, deletedReminder: reminderToDelete, remainingCount: reminders.length - 1 };
}

async function handleHelp(message, prefix, client, themeColor) {
  const examples = getExamples(prefix, client);
  const reactionHow = [
    "**How this works**",
    applyVars("1. I react with {emoji} to any new message in the channel you pick that looks like the one you chose.\n2. You click that {emoji} yourself and I set a reminder after the time you set.\n3. I never remind you on my own - the {emoji} is what triggers it.\n\nOnly the channel you pick is watched. Run the command again in another channel to watch that one too.", { "emoji": WATCH_EMOJI }),
  ].join("\n");
  const embed = infoEmbed(
    "Remind Help",
    `**Set a reminder in this channel:**\n\`${prefix}remind <time> <message>\`\nExample: ${examples.basic}\n\n**Set a DM reminder:**\n\`${prefix}remind dm <time> <message>\`\nExample: ${examples.dm}\n*This deletes your message and sends you a confirmation DM*\n\n**View your reminders:**\n\`${prefix}remind list\`\n\n**Delete a reminder:**\n\`${prefix}remind delete <index>\`\nExample: ${examples.delete}\n\n**Add a reaction reminder:**\n\`${prefix}remind add <message> <time>\`\nExample: ${examples.add}\n\`${prefix}remind add <message link> 2h take the bins out\`\n*I react to messages that look like the one you picked, in that channel only. Clicking my reaction sets a real reminder for you.*\n\n${reactionHow}\n\n**View your reaction reminders:**\n\`${prefix}remind rlist\`\n\n**Delete a reaction reminder:**\n\`${prefix}remind rdelete <index>\`\nExample: ${examples.rdelete}\n\n**Natural language formats:**\n${examples.timeFormats}\n\n**Short-form formats:**\n${examples.shortFormats}\n\`1w3d2h\` (1 week 3 days 2 hours), \`5m30s\` (5 min 30 sec)`,
    themeColor
  );
  return sendTracked(message.room, { embeds: [embed] });
}

async function handleList(message, client, themeColor) {
  const { reminders } = await getSortedReminders(message.author.id, client);

  if (reminders.length === 0) {
    return sendTracked(message.room, {
      embeds: [infoEmbed("Your Reminders", "You have no reminders set.", themeColor)],
    });
  }

  const description = reminders
    .map((r, i) => {
      const timeStr = `<t:${r.timestamp}:R>`;
      const icon = r.type === "DM" ? "📩" : "📢";
      const msg = truncate(r.message, CONFIG.DISPLAY_LENGTH);
      const channelInfo = r.type === "Guild" && r.channelId ? ` <#${r.channelId}>` : "";
      return `\`${i + 1}\`. ${icon}${channelInfo} ${timeStr} - \`${msg}\``;
    })
    .join("\n") + `\n\n📢 = Guild reminder | 📩 = DM reminder`;

  return sendTracked(message.room, {
    embeds: [infoEmbed("Your Reminders", description, themeColor)],
  });
}

async function handleDelete(message, args, prefix, client, themeColor) {
  if (!args[1] || isNaN(args[1])) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "deleteUsage", client)],
    });
  }

  const index = parseInt(args[1]) - 1;
  const result = await deleteReminder(message.author.id, index, client);

  if (!result.success) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, result.error, client)],
    });
  }

  const { reminders: remainingReminders } = await getSortedReminders(message.author.id, client);
  let description = `Deleted reminder #${args[1]}.`;

  if (remainingReminders.length > 0) {
    const reminderList = remainingReminders
      .map((r, i) => {
        const timeStr = `<t:${r.timestamp}:R>`;
        const icon = r.type === "DM" ? "📩" : "📢";
        const msg = truncate(r.message, CONFIG.DISPLAY_LENGTH);
        const channelInfo = r.type === "Guild" && r.channelId ? ` <#${r.channelId}>` : "";
        return `\`${i + 1}\`. ${icon}${channelInfo} ${timeStr} - \`${msg}\``;
      })
      .join("\n") + `\n\n📢 = Guild reminder | 📩 = DM reminder`;

    description += `\n\n**Your Reminders:**\n${reminderList}`;
  }

  return sendTracked(message.room, {
    embeds: [successEmbed(description, themeColor)],
  });
}

function isTextChannel(channel) {
  if (!channel) return false;
  if (typeof channel.isTextBased === "function") return channel.isTextBased();
  return typeof channel.send === "function";
}

function watcherList(userData) {
  return (userData?.reactionReminders || [])
    .map((w) => (w.toObject ? w.toObject() : w))
    .filter((w) => w && w.id && w.guildId && w.channelId);
}

function watcherLine(watcher, index, client) {
  const timeStr = fetchTime(watcher.durationSeconds * 1000, client, false, true).replace(/,/g, "");
  const sample = codeSample(watcher.sample || watcher.fingerprint || "");
  return `\`${index + 1}\`. ⏰ <#${watcher.channelId}> - ${sample} - \`${timeStr}\``;
}

async function askChannelChoice(client, message, themeColor, sourceChannelId, currentChannelId, timeStr) {
  const yes = client.config?.emojis?.check || "✅";
  const no = client.config?.emojis?.cross || "❌";

  const embed = createEmbed(themeColor, null, applyVars("That message is in {source}, not here. Which channel should I watch?\n\n{yes} - this channel ({current})\n{no} - the original channel ({source})", {
    "current": `<#${currentChannelId}>`,
    "source": `<#${sourceChannelId}>`,
    "yes": yes,
    "no": no,
    "time": timeStr,
  }));

  const prompt = await sendTracked(message.room, { embeds: [embed] });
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
        filter: (r, user) => (r.emoji?.name === yes || r.emoji?.name === no) && user?.id === message.author.id,
        time: CONFIRM_TIME_MS,
      });
    } catch (err) {
      finish(null);
      return;
    }

    collector.on("collect", (r) => finish(r.emoji?.name === yes ? "current" : "source"));
    collector.on("end", () => finish(null));
  });

  if (answered === null) {
    await prompt.edit({
      embeds: [createEmbed(themeColor, null, "That question timed out, so I did not add a reaction reminder.")],
    }).catch(() => {});
    await clearReactions(prompt).catch(() => {});
  } else {
    await prompt.delete().catch(() => {});
  }

  return answered;
}

async function handleAdd(message, args, prefix, client, themeColor) {
  if (!message.spaceId || !message.roomId) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "addNoGuild", client)] });
  }

  const rest = args.slice(1);
  const hasSource = isSourceToken(rest[0]);
  const timeText = (hasSource ? rest.slice(1) : rest).join(" ").trim();

  if (!timeText) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "addNoTime", client)] });
  }

  const userData = await client.database.getUser(message.author.id, false);
  const timezone = userData?.timezone;

  const parsed = parseWatchTime(timeText, timezone);
  if (!parsed || !parsed.timestamp) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "addInvalidTime", client)] });
  }

  const reminderMessage = cleanWatcherMessage(parsed.reminderMessage);

  if (reminderMessage.length > CONFIG.MAX_MESSAGE_LENGTH) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "addMessageTooLong", client, applyVars("Your message has {numbers} characters", { "numbers": reminderMessage.length }))],
    });
  }

  const resolved = await resolveSource(client, message, rest);
  if (!resolved) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "addNoSource", client)] });
  }

  const source = resolved.message;
  const sourceChannel = resolved.room;
  const sourceGuildId = source.spaceId || sourceChannel?.spaceId || null;
  const sourceChannelId = source.roomId || sourceChannel?.id || null;

  if (!sourceGuildId || !sourceChannelId) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "addNoGuild", client)] });
  }

  if (!isTextChannel(sourceChannel)) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "addNotTextChannel", client)] });
  }

  const fingerprint = buildFingerprint(source);
  const attachmentNames = attachNames(source);
  if (!isMatchable(fingerprint, attachmentNames)) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "addTooShort", client)] });
  }

  const now = Math.floor(Date.now() / 1000);
  const durationSeconds = parsed.timestamp - now;

  if (durationSeconds < 0) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "pastTime", client)] });
  }
  if (durationSeconds < CONFIG.MIN_TIME_SECONDS) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "tooShort", client)] });
  }
  if (durationSeconds > CONFIG.MAX_TIME_SECONDS) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "tooFar", client)] });
  }

  let guildId = sourceGuildId;
  let channelId = sourceChannelId;

  if (sourceChannelId !== message.roomId) {
    const timeStr = fetchTime(durationSeconds * 1000, client, false, true).replace(/,/g, "");
    const choice = await askChannelChoice(client, message, themeColor, sourceChannelId, message.roomId, timeStr);
    if (choice === null) return;
    if (choice === "current") {
      guildId = message.spaceId;
      channelId = message.roomId;
    }
  }

  const watchedChannel = channelId === message.roomId ? message.room : sourceChannel;
  const channelName = watchedChannel?.name || client.rooms.resolve?.(channelId)?.name || "";
  const guildName = guildId === message.spaceId
    ? (message.space?.name || client.spaces.resolve?.(guildId)?.name || "")
    : (client.spaces.resolve?.(guildId)?.name || "");

  const existing = watcherList(userData);
  const duplicate = existing.find(
    (w) =>
      w.guildId === guildId &&
      w.channelId === channelId &&
      w.fingerprint === fingerprint
  );

  if (!duplicate) {
    if (existing.length >= MAX_WATCHERS) {
      return sendTracked(message.room, { embeds: [errorEmbed(prefix, "addMaxWatchers", client)] });
    }
  }

  const watcher = {
    id: duplicate?.id || crypto.randomUUID(),
    guildId,
    guildName,
    channelId,
    channelName,
    sourceMessageId: source.id,
    sourceAuthorId: source.author?.id || null,
    sourceType: detectSourceType(source),
    fingerprint,
    sample: buildSample(source),
    reminderMessage,
    attachmentNames,
    durationSeconds,
    createdAt: duplicate?.createdAt || now,
  };

  const next = duplicate
    ? existing.map((w) => (w.id === duplicate.id ? watcher : w))
    : [...existing, watcher];

  if (duplicate) {
    await removeWatchers(client, message.author.id, (w) => w.id === duplicate.id, { notify: false });
  }

  const timeStr = fetchTime(durationSeconds * 1000, client, false, true).replace(/,/g, "");
  const sample = codeSample(watcher.sample || watcher.fingerprint);
  const channelRef = `<#${channelId}>`;
  const params = { "channel": channelRef, "time": timeStr, "message": sample, "emoji": WATCH_EMOJI };

  const reminderLine = reminderMessage
    ? applyVars("**Reminder:** {reminder}", {
      ...params,
      "reminder": codeSample(reminderMessage),
    })
    : applyVars("I'll use the text of the message you react to as the reminder.", params);

  const description = [
    applyVars(duplicate
      ? "Updated your reaction reminder in {channel} for **{time}**."
      : "Added a reaction reminder in {channel} for **{time}**.", params),
    applyVars("**Watching:** {message}", params),
    reminderLine,
    applyVars("Use `{cmd}` to see your watchers or `{rm}` to drop this one.", {
      ...params,
      "cmd": `${prefix}remind rlist`,
      "rm": `${prefix}remind rdelete <index>`,
    }),
  ].join("\n\n");

  const sent = await sendTracked(message.room, { embeds: [successEmbed(description, themeColor)] });

  await client.database.updateUser(message.author.id, { reactionReminders: next }, true);
  await addWatcher(client, message.author.id, watcher);

  return sent;
}

async function listWatchers(message, prefix, client, themeColor) {
  const userData = await client.database.getUser(message.author.id, false);
  const watchers = watcherList(userData);

  if (watchers.length === 0) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "noReactionReminders", client)],
    });
  }

  const description = watchers
    .map((w, i) => watcherLine(w, i, client))
    .join("\n");

  return sendTracked(message.room, {
    embeds: [infoEmbed("Your Reaction Reminders", description, themeColor)],
  });
}

async function deleteWatcher(message, args, prefix, client, themeColor) {
  if (!args[1] || isNaN(args[1])) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "rdeleteUsage", client)] });
  }

  const userData = await client.database.getUser(message.author.id, false);
  const watchers = watcherList(userData);
  const index = parseInt(args[1]) - 1;
  const target = watchers[index];

  if (!target) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "rdeleteInvalidIndex", client)],
    });
  }

  const removed = await removeWatchers(
    client,
    message.author.id,
    (w) => w.id === target.id,
    { notify: false }
  );

  if (!removed || removed.length === 0) {
    return sendTracked(message.room, { embeds: [errorEmbed(prefix, "rdeleteInvalidIndex", client)] });
  }

  const fresh = await client.database.getUser(message.author.id, false);
  const remaining = watcherList(fresh);
  let description = applyVars("Removed reaction reminder #{index} for {channel}.", { "index": args[1], "channel": `<#${target.channelId}>` });

  if (remaining.length > 0) {
    description += `\n\n**Your Reaction Reminders:**\n${remaining
      .map((w, i) => watcherLine(w, i, client))
      .join("\n")}`;
  }

  return sendTracked(message.room, { embeds: [successEmbed(description, themeColor)] });
}

async function handleCreate(message, args, prefix, isDM, client, themeColor) {
  let inputText = isDM ? args.slice(1).join(" ") : args.join(" ");

  if (!inputText.trim()) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "noInput", client)],
    });
  }

  const parsed = await parseTimeForUser(inputText, message.author.id, client);
  if (!parsed) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "invalidTime", client)],
    });
  }

  let { timestamp, reminderMessage } = parsed;
  timestamp = Number(timestamp);

  if (!reminderMessage) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "noMessage", client)],
    });
  }

  const cleanedMessage = cleanReminderMessage(reminderMessage);

  if (!cleanedMessage || cleanedMessage.length === 0) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "noMessage", client)],
    });
  }

  if (cleanedMessage.length > CONFIG.MAX_MESSAGE_LENGTH) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "tooLong", client, applyVars("Your message has {numbers} characters", { "numbers": cleanedMessage.length }))],
    });
  }

  const now = Math.floor(Date.now() / 1000);

  if (timestamp <= now) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "pastTime", client)],
    });
  }

  if (timestamp - now < CONFIG.MIN_TIME_SECONDS) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "tooShort", client)],
    });
  }

  if (timestamp - now > CONFIG.MAX_TIME_SECONDS) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "tooFar", client)],
    });
  }

  const userData = await client.database.getUser(message.author.id, true);
  if (!userData) {
    throw new Error("Failed to load user data for reminder");
  }

  const totalReminders = userData.reminders?.length || 0;
  if (totalReminders >= CONFIG.MAX_REMINDERS) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "maxReminders", client)],
    });
  }

  if (isDM) {
    return sendTracked(message.room, {
      embeds: [errorEmbed(prefix, "dmUnsupported", client)],
    });
  } else {
    const reminderId = crypto.randomUUID();
    const newReminder = {
      id: reminderId,
      timestamp,
      message: cleanedMessage,
      channelId: message.room.id,
      createdAt: now,
      type: "guild",
    };

    await client.database.addUserReminder(message.author.id, newReminder);

    handleNewReminder(message.author.id, newReminder);

    const timeUntil = (timestamp - now) * 1000;
    const timeStr = fetchTime(timeUntil, client, false, true).replace(/,/g, "");
    const dateStr = `<t:${timestamp}:f>`;
    
    const displayMsg = truncate(cleanedMessage, CONFIG.DISPLAY_LENGTH);

    await sendTracked(message.room, {
      embeds: [successEmbed(applyVars("Ok, reminding you in {time} ({date}): {message}", { time: timeStr, date: dateStr, message: `\`${displayMsg}\`` }), themeColor)],
    });
  }
}

export default {
  config: {
    name: "remind",
    description: "Set, list, and delete reminders, or watch a message and be reminded when it is re-posted.",
    usage: 'help',
    cooldown: 2500,
    available: true,
    permissions: {},
    aliases: ["reminder", "re", "reminders"],
  },
  run: async (client, message, args, db) => {
    if (!db) {
      return message.reply('This command only works inside a space room.').catch(() => {});
    }

    const prefix = db.prefix;
    const themeColor = db.theme || EMBED_COLORS.DEFAULT;

    if (!args.length) {
      return sendTracked(message.room, {
        embeds: [errorEmbed(prefix, "noArgs", client)],
      });
    }

    const subcommand = args[0].toLowerCase();

    switch (subcommand) {
      case "help":
      case "h":
        return handleHelp(message, prefix, client, themeColor);

      case "list":
        return handleList(message, client, themeColor);

      case "delete":
        return handleDelete(message, args, prefix, client, themeColor);

      case "dm":
        return handleCreate(message, args, prefix, true, client, themeColor);

      case "add":
        return handleAdd(message, args, prefix, client, themeColor);

      case "rlist":
      case "reactions":
      case "reactlist":
        return listWatchers(message, prefix, client, themeColor);

      case "rdelete":
      case "removereaction":
        return deleteWatcher(message, args, prefix, client, themeColor);

      default:
        if (args.length === 1 && /^\d+$/.test(args[0])) {
          return sendTracked(message.room, {
            embeds: [errorEmbed(prefix, "numberOnly", client)],
          });
        }
        return handleCreate(message, args, prefix, false, client, themeColor);
    }
  },
};