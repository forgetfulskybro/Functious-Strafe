import getRoom from '../functions/getRoom.js';
import { clearReactions } from '../functions/reactionActions.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder, PermissionFlagsBits } from '@strafechat/strafe.js';
import Paginator from '../functions/pagination.js';
import * as __req4 from '../functions/checkScheduledMessages.js';
const checkScheduled = __req4.default ?? __req4;
import * as __req1 from '../api/trackSettings.js';
const {trackGuildUpdates} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from '../functions/dashboardHelp.js';

import { applyVars } from '../functions/text.js';
const {dashboardHelpField} = { ...(__req2.default ?? {}), ...__req2 };

const CHANNEL_MENTION_REGEX = /^<#(?<id>\d+)>/;
const SETUP_TIMEOUT = 600000;
const COOLDOWN_MS = 3000;
const MAX_SCHEDULED = 10;

function clearCooldown(client, userId) {
    setTimeout(() => client.used.delete(`${userId}-schedule`), COOLDOWN_MS);
}

export default {
    config: {
        name: "schedule",
        usage: "help",
        cooldown: 3000,
        available: true,
        permissions: { name: "Manage Guild", bitField: PermissionFlagsBits.ManageSpace },
        aliases: ["sched", "scheduler"],
    },
  run: async (client, message, args, db) => {
      
        
        

        switch (args[0]?.toLowerCase()) {
            case "help":
            default: {
                const prefix = db.prefix;
                const pages = new Paginator({ timeout: 60000, user: message.author.id, client: client });

                pages.add(
                    new EmbedBuilder()
                        .setColor(db.theme)
                        .setTitle("Schedule Command")
                        .setDescription(
                            `**Schedule messages to be sent at a specified time.**

**Getting Started:**
┕ \`${prefix}schedule content #channel\` - Text message
┕ \`${prefix}schedule embed #channel\` - Rich embed
┕ \`${prefix}schedule poll <time> | <title> | <option1> | <option2>...\` - Schedule a poll
┕ \`${prefix}schedule giveaway <time> | <winners> | <prize>\` - Schedule a giveaway
┕ \`${prefix}schedule remind <time> <message>\` - Schedule a reminder

**Managing:**
┕ \`${prefix}schedule view\` - List upcoming
┕ \`${prefix}schedule view <num>\` - View details
┕ \`${prefix}schedule edit <num>\` - Edit existing
┕ \`${prefix}schedule delete <num>\` - Delete existing
┕ \`${prefix}schedule stop\` - Cancel setup`
                        )
                        .addFields(dashboardHelpField(client, db, message.spaceId, "schedules"))
                );

                pages.add(
                    new EmbedBuilder()
                        .setColor(db.theme)
                        .setTitle("Dynamic Templates")
                        .setDescription("Use `{ }` brackets in your message to display certain values.\n\n**Built-in Variables:**\n`{user}` - Creator mention\n`{username}` - Creator's name\n`{server}` - Space name\n`{members}` - Member count\n`{channel}` - Target channel\n`{time}` - Current time\n`{count}` - Recurring send count\n\n**Custom Variables:**\n`{name = \"value\"}` - Set a variable\nThen use `{name}` anywhere after.\n\n**Math:**\n`{math=(5 + 3) * 2}` - Evaluates to `16`\n\n**Conditions:**\n`{if members > 100 do return \"Big!\" else return \"Small\"}`\n\n**Escape:** `\\{` for a literal `{`")
                );

                pages.add(
                    new EmbedBuilder()
                        .setColor(db.theme)
                        .setTitle("Webhooks & Recurring")
                        .setDescription("**Webhooks**\nSend messages with a custom name & avatar.\nYou'll be asked during setup:\n• `yes` - Set a webhook name\n• `skip` - No avatar image\n• The bot creates a webhook, sends, then deletes it\n\n**Recurring Schedules**\nMessages that repeat automatically:\n• `none` - Send once\n• `daily` - Every 24 hours\n• `weekly` - Every 7 days\n• `monthly` - Every 30 days\n• `cron:min hour dom mon dow` - Custom\n\ndom = day of month (1-31) | mon = month (1-12) | dow = day of week (0-6)\n\nExample: `cron:0 9 * * 1` (Mondays at 9 AM)\n*Minimum interval: 10 minutes*")
                );

                pages.add(
                    new EmbedBuilder()
                        .setColor(db.theme)
                        .setTitle("Embed Setup Tips")
                        .setDescription(applyVars("**During embed creation, you can use these to edit your embed if you need to change anything**\n`{title:...}` - Set title\n`{desc:...}` - Set description\n`{footer:...}` - Set footer text\n`{footer_icon:URL}` - Footer icon\n`{thumb:URL}` - Thumbnail image\n`{image:URL}` - Main image\n`{author:...}` - Author name\n`{author_icon:URL}` - Author icon\n`{author_url:URL}` - Author link\n`{url:URL}` - Embed title link\n`{color:#HEX}` - Embed color\n\n**Tip:** Set `{prefix}timezone` for better time parsing.\n**Tip:** Use `skip` to skip a stage during setup.\n**Max:** Only allows to setup 10 scheduled messages at a time", { "prefix": db.prefix }))
                );

                clearCooldown(client, message.author.id);
                pages.start(message.room);
                break;
            }

            case "stop": {
                if (!client.scheduleCollector.get(message.author.id)) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription("You don't have an active schedule setup.").setColor("#FF0000")] });
                }
                const session = client.scheduleCollector.get(message.author.id);
                clearTimeout(session.timeout);
                client.scheduleCollector.delete(message.author.id);

                try {
                    const chan = await getRoom(client, session.channelId);
                    const msg = await chan?.messages?.fetch(session.botMessage);
                    if (msg) {
                        await clearReactions(msg).catch(() => {});
                        await msg.edit({ embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Schedule setup cancelled.")] });
                    }
                } catch {}

                break;
            }

            case "view": {
                const scheduled = db.scheduledMessages || [];
                if (scheduled.length === 0) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("No scheduled messages. Use `{prefix}schedule content #channel` to create one.", { "prefix": db.prefix })).setColor("#FF0000")] });
                }

                if (args[1]) {
                    const index = parseInt(args[1], 10);
                    if (isNaN(index) || index < 1 || index > scheduled.length) {
                        return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("Invalid number. Use 1-{number}", { "number": scheduled.length })).setColor("#FF0000")] });
                    }

                    const msgData = scheduled[index - 1];
                    let typeDisplay;
                    if (msgData.type === "content") {
                        typeDisplay = "Content";
                    } else if (msgData.type === "embed") {
                        typeDisplay = "Embed";
                    } else if (msgData.type === "command") {
                        typeDisplay = `Command: ${msgData.commandName}`;
                    } else {
                        typeDisplay = msgData.type;
                    }

                    const infoEmbed = new EmbedBuilder()
                        .setColor(db.theme)
                        .setDescription(
                            `**#${index} Scheduled Message**

**Type:** ${typeDisplay}
**${applyVars("Sends to {channel}", { channel: `<#${msgData.channelId}>` })}**
**Time:** <t:${msgData.timestamp}:f> (<t:${msgData.timestamp}:R>)
${msgData.recurring && msgData.recurring !== "none" ? `**Repeats:** ${msgData.recurring}\n` : ""}${msgData.webhook?.name ? `**Webhook:** ${msgData.webhook.name}\n` : ""}
**Scheduled Message Content:**`
                        );

                    const embedsToSend = [infoEmbed];

                    if (msgData.type === "content") {
                        const contentEmbed = new EmbedBuilder()
                            .setColor(db.theme)
                            .setDescription(msgData.content || "No Content");
                        embedsToSend.push(contentEmbed);
                    } else if (msgData.type === "embed") {
                        const ed = msgData.embedData || {};
                        const contentEmbed = new EmbedBuilder()
                            .setColor(ed.color || db.theme);
                        if (ed.title) contentEmbed.setTitle(ed.title);
                        if (ed.description) contentEmbed.setDescription(ed.description);
                        if (ed.footer?.text) contentEmbed.setFooter({ text: ed.footer.text, iconURL: ed.footer.iconURL || undefined });
                        if (ed.image) contentEmbed.setImage(ed.image);
                        if (ed.author?.name) contentEmbed.setAuthor({ name: ed.author.name, iconURL: ed.author.iconURL || undefined, url: ed.author.url || undefined });
                        if (ed.url) contentEmbed.setURL(ed.url);
                        if (ed.thumbnail) contentEmbed.setThumbnail(ed.thumbnail);
                        if (ed.useTimestamp) contentEmbed.setTimestamp();
                        embedsToSend.push(contentEmbed);
                    } else if (msgData.type === "command") {
                        const commandEmbed = new EmbedBuilder()
                            .setColor(db.theme)
                            .setDescription(`**Command:** ${msgData.commandName}\n**Arguments:** ${msgData.commandArgs.join(" | ")}`);
                        embedsToSend.push(commandEmbed);
                    }

                    message.reply({ embeds: embedsToSend });
                    break;
                }

                const pages = new Paginator({ timeout: 300000, user: message.author.id, client: client });
                const items = scheduled.map((msg, i) => {
                    let extra = "";
                    if (msg.recurring && msg.recurring !== "none") extra += " 🔁";
                    if (msg.webhook?.name) extra += " 🕸";

                    let typeDisplay;
                    if (msg.type === "content") {
                        typeDisplay = "Content";
                    } else if (msg.type === "embed") {
                        typeDisplay = "Embed";
                    } else if (msg.type === "command") {
                        typeDisplay = `Command: ${msg.commandName}`;
                    } else {
                        typeDisplay = msg.type;
                    }

                    return `**#${i + 1}**${extra}\n**Type:** ${typeDisplay}\n**Channel:** <#${msg.roomId}>\n**Time:** <t:${msg.timestamp}:R>`;
                });
                const chunks = Array.from({ length: Math.ceil(items.length / 3) }, (_, i) => items.slice(i * 3, i * 3 + 3));
                const legend = `🔁 = Recurring  •  🕸 = Webhook`;
                chunks.forEach(chunk => {
                    pages.add(
                        new EmbedBuilder()
                            .setColor(db.theme)
                            .setDescription(`${chunk.join("\n\n")}\n\n${legend}`)
                    );
                });

                clearCooldown(client, message.author.id);
                pages.start(message.room);
                break;
            }

            case "edit": {
                const scheduled = db.scheduledMessages || [];
                if (scheduled.length === 0) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription("No scheduled messages to edit.").setColor("#FF0000")] });
                }

                if (!args[1]) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription(`Usage: \`${db.prefix}schedule edit [number]\` - ${applyVars("use `{prefix}schedule view` to see numbers", { "prefix": db.prefix })}.`).setColor("#FF0000")] });
                }

                const index = parseInt(args[1], 10);
                if (isNaN(index) || index < 1 || index > scheduled.length) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("Invalid number. Use 1-{number}", { "number": scheduled.length })).setColor("#FF0000")] });
                }

                const msgData = scheduled[index - 1];
                const userId = message.author.id;

                if (client.scheduleCollector.has(userId)) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription("You already have an active setup. Use `{prefix}schedule stop` to cancel it.").setColor("#FF0000")] });
                }

                const menuEmbed = new EmbedBuilder()
                    .setColor(db.theme)
                    .setTitle(`Editing Scheduled Message #${index}`)
                    .setDescription(
                        `**What would you like to edit?**

${msgData.type === "command" ? "1️⃣ **Command Arguments**" : `1️⃣ **Message content** - ${msgData.type === "content" ? "Text message" : "Embed fields"}`}
${msgData.type === "command" ? "2️⃣" : "2️⃣"} **Send time** - Currently: <t:${msgData.timestamp}:f> (<t:${msgData.timestamp}:R>)
${msgData.type === "command" ? "3️⃣" : "3️⃣"} **Recurring** - Currently: ${msgData.recurring || "None"}
${msgData.type === "command" ? "" : `4️⃣ **Webhook** - Currently: ${msgData.webhook?.name || "Disabled"}`}

React with the corresponding number to select an option.
React with ❌ to cancel.`
                    );

                const setupMsg = await message.room.send({ embeds: [menuEmbed] });
                await setupMsg.react("1️⃣");
                await setupMsg.react("2️⃣");
                await setupMsg.react("3️⃣");
                if (msgData.type !== "command") {
                    await setupMsg.react("4️⃣");
                }
                await setupMsg.react(client.config.emojis.cross);

                const session = {
                    user: userId,
                    timeout: null,
                    botMessage: setupMsg.id,
                    channelId: message.room.id,
                    guildId: message.spaceId,
                    space: message.space,
                    targetChannelId: msgData.channelId,
                    type: msgData.type,
                    content: msgData.content,
                    embedData: msgData.type === "embed" ? { ...msgData.embedData } : null,
                    currentStage: 0,
                    waitingForTime: false,
                    done: false,
                    userMessageId: null,
                    confirmationMessageId: null,
                    editingIndex: index,
                    editingOriginal: msgData,
                    waitingForWebhook: false,
                    waitingForWebhookName: false,
                    waitingForWebhookAvatar: false,
                    waitingForRecurring: false,
                    waitingForCommandArgs: false,
                    webhook: msgData.webhook || null,
                    recurring: msgData.recurring || "none",
                    editMode: "menu",
                    editing: true,
                    timestamp: msgData.timestamp,
                    commandName: msgData.commandName || null,
                    commandArgs: msgData.commandArgs || null,
                };

                client.scheduleCollector.set(userId, session);

                const createTimeout = setTimeout(async () => {
                    if (!client.scheduleCollector.has(userId)) return;

                    const sess = client.scheduleCollector.get(userId);
                    const endedEmbed = new EmbedBuilder()
                        .setDescription("Schedule edit timed out.")
                        .setColor("#FF0000");

                    try {
                        const chan = await getRoom(client, sess.channelId);
                        const msg = await chan?.messages?.fetch(sess.botMessage);
                        await msg?.edit({ embeds: [endedEmbed] });
                        if (msg) await clearReactions(msg);
                    } catch {}

                    client.scheduleCollector.delete(userId);
                }, SETUP_TIMEOUT);

                client.scheduleCollector.get(userId).timeout = createTimeout;
                clearCooldown(client, userId);
                break;
            }

            case "delete": {
                const scheduled = db.scheduledMessages || [];
                if (scheduled.length === 0) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription("No scheduled messages to delete.").setColor("#FF0000")] });
                }

                if (!args[1]) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription(`Usage: \`${db.prefix}schedule delete [number]\` - use \`{prefix}schedule view\` to see numbers`).setColor("#FF0000")] });
                }

                const indices = args[1].split(',').map(s => parseInt(s.trim(), 10));
                const validIndices = [];
                const invalidIndices = [];

                for (const index of indices) {
                    if (isNaN(index) || index < 1 || index > scheduled.length) {
                        invalidIndices.push(index);
                    } else if (!validIndices.includes(index)) {
                        validIndices.push(index);
                    }
                }

                if (validIndices.length === 0) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("Invalid number. Use 1-{number}", { "number": scheduled.length })).setColor("#FF0000")] });
                }

                const deletedIds = [];
                for (const index of validIndices.sort((a, b) => b - a)) {
                    const msgData = scheduled[index - 1];
                    checkScheduled.handleDelete(message.spaceId, msgData.id);
                    deletedIds.push(index);
                }

                const updated = scheduled.filter((_, i) => !validIndices.includes(i + 1));
                await client.database.updateGuild(message.spaceId, { scheduledMessages: updated });

                await trackGuildUpdates(client, {
                  guildId: message.spaceId,
                  userId: message.author.id,
                  existing: db,
                  updates: { scheduledMessages: updated },
                });

                const deletedList = deletedIds.sort((a, b) => a - b).join(', ');
                message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("Scheduled message #{number} has been deleted.", { "number": deletedList })).setColor(db.theme)] });
                break;
            }

            case "content":
            case "embed": {
                const userId = message.author.id;

                if (client.scheduleCollector.has(userId)) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("You already have an active setup. Use `{prefix}schedule stop` to cancel it.", { "prefix": db.prefix })).setColor("#FF0000")] });
                }

                const currentCount = (db.scheduledMessages || []).length;
                if (currentCount >= MAX_SCHEDULED) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("This space already has {maxSched} scheduled messages. Delete one before creating another.", { "max": MAX_SCHEDULED })).setColor("#FF0000")] });
                }

                const messageType = args[0].toLowerCase();
                let targetChannel = message.room;
                let content = args.slice(1).join(" ");

                if (CHANNEL_MENTION_REGEX.test(content)) {
                    const channelId = content.match(CHANNEL_MENTION_REGEX).groups.id;
                    const channels = await message.space.rooms.fetch();
                    targetChannel = channels.find((c) => c.id === channelId)

                    if (targetChannel?.type === 4 || targetChannel?.type === 5) {
                        targetChannel = message.room;
                    }

                    if (!targetChannel) {
                        return message.reply({ embeds: [new EmbedBuilder().setDescription(`${applyVars("Invalid channel: {channel}", { channel: `<#${channelId}>` })} Usage: \`${db.prefix}schedule ${messageType} #channel\``).setColor("#FF0000")] });
                    }

                    const me = message.space?.members.me ?? (message.space ? await message.space.members.fetchMe() : null);
                    const chanPerms = me.permissionsIn(targetChannel);
                    if (!chanPerms.has(PermissionFlagsBits.SendMessages)) {
                        return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("I don't have permission to send messages in {channel}.", { channel: `<#${targetChannel.id}>` })).setColor("#FF0000")] });
                    }
                    if (!chanPerms.has(PermissionFlagsBits.ViewRoom)) {
                        return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("I don't have permission to view {channel}.", { channel: `<#${targetChannel.id}>` })).setColor("#FF0000")] });
                    }
                }

                await message.delete().catch(() => {});

                let setupEmbed;
                let embedData = null;

                if (messageType === "content") {
                    setupEmbed = new EmbedBuilder()
                        .setColor(db.theme)
                        .setDescription("What would you like your message to be?\n\nSend a message in chat. You can edit your message instead of restarting in case you messed something up.");
                } else {
                    embedData = {
                        title: null,
                        description: null,
                        footer: null,
                        image: null,
                        author: null,
                        url: null,
                        color: null,
                        thumbnail: null,
                        useTimestamp: null
                    };

                    setupEmbed = new EmbedBuilder()
                        .setColor(db.theme)
                        .setDescription("**Current stage:** title\nSend a message to set the embed's `title`\nSay `skip` to skip this field.\n\n**editing:** Use `{title:new text}`, `{desc:new text}`, etc.\n\n**Click ✅ to schedule this embed.**\nClick ❌ to cancel.");
                }

                const setupMsg = messageType === "content"
                    ? await message.room.send({ embeds: [setupEmbed] })
                    : await message.room.send({ embeds: [setupEmbed, new EmbedBuilder().setColor(db.theme)] });

                if (messageType === "embed") {
                    await setupMsg.react(client.config.emojis.check);
                    await setupMsg.react(client.config.emojis.cross);
                }

                const session = {
                    user: userId,
                    timeout: null,
                    botMessage: setupMsg.id,
                    channelId: message.room.id,
                    guildId: message.spaceId,
                    space: message.space,
                    targetChannelId: targetChannel.id,
                    type: messageType,
                    content: null,
                    embedData: embedData,
                    currentStage: 0,
                    waitingForTime: false,
                    done: false,
                    userMessageId: null,
                    confirmationMessageId: null,
                    waitingForWebhook: false,
                    waitingForWebhookName: false,
                    waitingForWebhookAvatar: false,
                    waitingForRecurring: false,
                    webhook: null,
                    recurring: "none",
                    editingIndex: null,
                    editingOriginal: null,
                };

                client.scheduleCollector.set(userId, session);

                const createTimeout = setTimeout(async () => {
                    if (!client.scheduleCollector.has(userId)) return;

                    const sess = client.scheduleCollector.get(userId);
                    const endedEmbed = new EmbedBuilder()
                        .setDescription("Schedule setup timed out.")
                        .setColor("#FF0000");

                    try {
                        const chan = await getRoom(client, sess.channelId);
                        const msg = await chan?.messages?.fetch(sess.botMessage);
                        await msg?.edit({ embeds: [endedEmbed] });
                        if (msg) await clearReactions(msg);
                    } catch {}

                    client.scheduleCollector.delete(userId);
                }, SETUP_TIMEOUT);

                client.scheduleCollector.get(userId).timeout = createTimeout;
                clearCooldown(client, userId);
                break;
            }

            case "poll":
            case "giveaway":
            case "remind": {
                const userId = message.author.id;
                const commandType = args[0].toLowerCase();

                if (client.scheduleCollector.has(userId)) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("You already have an active setup. Use `{prefix}schedule stop` to cancel it.", { "prefix": db.prefix })).setColor("#FF0000")] });
                }

                const currentCount = (db.scheduledMessages || []).length;
                if (currentCount >= MAX_SCHEDULED) {
                    return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("This space already has {maxSched} scheduled messages. Delete one before creating another.", { "max": MAX_SCHEDULED })).setColor("#FF0000")] });
                }

                let targetChannel = message.room;
                let commandArgs = args.slice(1).join(" ");

                if (CHANNEL_MENTION_REGEX.test(commandArgs)) {
                    const channelId = commandArgs.match(CHANNEL_MENTION_REGEX).groups.id;
                    const channels = await message.space.rooms.fetch();
                    targetChannel = channels.find((c) => c.id === channelId);

                    if (targetChannel?.type === 4 || targetChannel?.type === 5) {
                        targetChannel = message.room;
                    }

                    if (!targetChannel) {
                        return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("Invalid channel: {channel}", { channel: `<#${channelId}>` })).setColor("#FF0000")] });
                    }

                    const me = message.space?.members.me ?? (message.space ? await message.space.members.fetchMe() : null);
                    const chanPerms = me.permissionsIn(targetChannel);
                    if (!chanPerms.has(PermissionFlagsBits.SendMessages)) {
                        return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("I don't have permission to send messages in {channel}.", { channel: `<#${targetChannel.id}>` })).setColor("#FF0000")] });
                    }
                    if (!chanPerms.has(PermissionFlagsBits.ViewRoom)) {
                        return message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("I don't have permission to view {channel}.", { channel: `<#${targetChannel.id}>` })).setColor("#FF0000")] });
                    }

                    commandArgs = commandArgs.replace(CHANNEL_MENTION_REGEX, "").trim();
                }

                let parsedArgs;
                if (commandType === "poll" || commandType === "giveaway") {
                    parsedArgs = commandArgs.split("|").map(x => x.trim()).filter(x => x);
                } else if (commandType === "remind") {
                    parsedArgs = [commandArgs.trim()];
                } else {
                    parsedArgs = [commandArgs];
                }

                if (!parsedArgs[0]) {
                    let exampleText = "";
                    if (commandType === "poll") {
                        exampleText = `Example: \`${db.prefix}schedule poll 5m | What's your favorite color? | Red | Blue | Green\``;
                    } else if (commandType === "giveaway") {
                        exampleText = `Example: \`${db.prefix}schedule giveaway 20m | 3 | A t-shirt\``;
                    } else if (commandType === "remind") {
                        exampleText = `Example: \`${db.prefix}schedule remind 1h30m Don't forget the meeting\``;
                    }
                    return message.reply({ embeds: [new EmbedBuilder().setDescription(`Please provide the command arguments.\n${exampleText}`).setColor("#FF0000")] });
                }

                const setupEmbed = new EmbedBuilder()
                    .setColor(db.theme)
                    .setDescription(applyVars("When would you like this to be sent?\n{exampleTime}\n\nTimezone hint: Use `{prefix}timezone set` to set your timezone for better time precision.", { exampleTime: "(e.g. `2:30pm`, `in 30 minutes`, `6:00am`)", prefix: db.prefix }));

                const setupMsg = await message.room.send({ embeds: [setupEmbed] });

                const session = {
                    user: userId,
                    timeout: null,
                    botMessage: setupMsg.id,
                    channelId: message.room.id,
                    guildId: message.spaceId,
                    space: message.space,
                    targetChannelId: targetChannel.id,
                    type: "command",
                    commandName: commandType === "poll" ? "polls" : commandType,
                    commandArgs: parsedArgs,
                    currentStage: 0,
                    waitingForTime: true,
                    done: false,
                    userMessageId: null,
                    confirmationMessageId: null,
                    waitingForWebhook: false,
                    waitingForWebhookName: false,
                    waitingForWebhookAvatar: false,
                    waitingForRecurring: false,
                    waitingForCommandArgs: false,
                    webhook: null,
                    recurring: "none",
                    editingIndex: null,
                    editingOriginal: null,
                    timestamp: null,
                };

                client.scheduleCollector.set(userId, session);

                const createTimeout = setTimeout(async () => {
                    if (!client.scheduleCollector.has(userId)) return;

                    const sess = client.scheduleCollector.get(userId);
                    const endedEmbed = new EmbedBuilder()
                        .setDescription("Schedule setup timed out.")
                        .setColor("#FF0000");

                    try {
                        const chan = await getRoom(client, sess.channelId);
                        const msg = await chan?.messages?.fetch(sess.botMessage);
                        await msg?.edit({ embeds: [endedEmbed] });
                        if (msg) await clearReactions(msg);
                    } catch {}

                    client.scheduleCollector.delete(userId);
                }, SETUP_TIMEOUT);

                client.scheduleCollector.get(userId).timeout = createTimeout;
                clearCooldown(client, userId);
                break;
            }
        }
    }
};