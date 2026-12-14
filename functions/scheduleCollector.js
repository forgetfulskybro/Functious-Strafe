import getRoom from './getRoom.js';
import { clearReactions } from './reactionActions.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder } from '@strafechat/strafe.js';
import * as __req1 from '../interpreter/index.js';
const {runTagSafe} = { ...(__req1.default ?? {}), ...__req1 };
const chrono = require("chrono-node");
import * as __req2 from './checkScheduledMessages.js';

import { applyVars } from './text.js';
const checkScheduled = __req2.default ?? __req2;

const GIVEAWAY_FLAGS = {
    dm: "dm:yes",
    ping: "ping:no",
    multiwin: "multiwin:yes",
    image: "image:<url>",
    requirement: "requirement:",
};

const MAX_CONTENT_LENGTH = 1960;
const MAX_EMBED_TITLE = 236;
const MAX_EMBED_DESC = 4040;
const MAX_EMBED_FOOTER = 2024;
const MAX_EMBED_AUTHOR = 236;

const EMBED_STAGES = [
    "title", "description", "footer_text", "footer_icon",
    "image", "author_name", "author_icon", "author_url",
    "url", "color", "thumbnail", "setTimestamp"
];

async function clearBotMessageReactions(client, session) {
    try {
        if (session.botMessage) {
            const chan = await getRoom(client, session.channelId);
            const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
            if (botMsg) {
                await clearReactions(botMsg).catch(() => {});
            }
        }
    } catch {}
}

function parseTimeWithTimezone(inputText, userTimezone) {
  if (!userTimezone) {
    return chrono.parse(inputText, new Date(), { forwardDate: true });
  }

  try {
    const now = new Date();
    const offsetMinutes = -Math.round(
      (now.getTime() - 
       new Date(now.toLocaleString("en-US", { timeZone: userTimezone })).getTime()
      ) / 60000
    );

    const reference = {
      instant: now,
      timezone: offsetMinutes
    };

    return chrono.parse(inputText, reference, {
      forwardDate: true
    });
  } catch (e) {
    return chrono.parse(inputText, new Date(), { forwardDate: true });
  }
}

async function updateEmbedPreview(client, session, db) {
    try {
        const chan = await getRoom(client, session.channelId);
        if (!chan) return;

        let botMsg = await chan.messages.fetch(session.botMessage).catch(() => null);
        if (!botMsg) return;

        const currentStageName = EMBED_STAGES[session.currentStage] || "done";

        let desc;
        if (session.editing && session.editMode === "content") {
            if (session.currentStage >= EMBED_STAGES.length) {
                desc = `**All fields completed**

Use \`{field:new alue}\` (e.g. \`{title:new text}\`) to edit any field.\n\nType \`done\` to save and return to the menu.`;
            } else {
                desc = `${applyVars("**Current Stage:** {stage}\nSend a message to set the embed's `{stage}`.\nSay `skip` to move to the next field.\n\nYou can also use `{title:new text}`, `{desc:new text}`, `{footer:new text}`, etc.", { stage: currentStageName })}\n\nType \`done\` to save and return to the menu.`;
            }
        } else {
            desc = `${applyVars("**Current Stage:** {stage}\nSend a message to set the embed's `{stage}`.\nSay `skip` to move to the next field.\n\nYou can also use `{title:new text}`, `{desc:new text}`, `{footer:new text}`, etc.", { stage: currentStageName })}\n\n**Click ✅ to schedule this embed.**
Click ❌ to cancel.`;

            if (session.currentStage >= EMBED_STAGES.length) {
                desc = `**All fields completed**

Use \`{field:new alue}\` (e.g. \`{title:new text}\`) to edit any field.\n\n**Click ✅ to schedule this embed.**
Click ❌ to cancel.`;
            }
        }

        const infoEmbed = new EmbedBuilder()
            .setColor(db.theme)
            .setDescription(desc);

        const preview = new EmbedBuilder();
        const ed = session.embedData || {};

        const previewContext = {
            args: [],
            user: {
                id: session.user?.id ?? '0',
                username: session.user?.username ?? 'User',
                discriminator: '0',
                tag: `${session.user?.username ?? 'User'}#0`,
                display_name: session.user?.username ?? 'User',
                global_name: session.user?.username ?? 'User',
                avatar: null,
                avatar_url: null,
                banner: null,
                bot: false,
                system: false,
                created_at: null,
            },
            channel: {
                id: session.channelId,
                name: 'preview',
                type: 0,
                guild_id: session.guildId ?? '',
                position: 0,
                topic: null,
                nsfw: false,
                mention: `<#${session.channelId}>`,
                rate_limit: 0,
                created_at: null,
            },
            message: { id: null, content: null, author_id: session.user?.id ?? '0', channel_id: session.channelId, guild_id: session.guildId ?? '', created_at: new Date().toISOString(), edited_timestamp: null, mentions: [], mention_roles: [], mention_everyone: false, attachments: [], pinned: false, tts: false, webhook_id: null, type: 0, flags: 0, url: null },
            guild: session.space ? { id: session.space.id, name: session.space.name, icon: session.space.icon ?? null, icon_url: null, banner: null, banner_url: null, description: null, owner_id: null, features: [], premium_tier: 0, member_count: session.space.members.cache.size, preferred_locale: 'en-US', created_at: null } : null,
            server: session.space?.name ?? 'Server',
            members: session.space ? session.space.members.cache.size : 0,
            time: new Date().toLocaleString(),
            timestamp: Math.floor(Date.now() / 1000),
            count: 1,
        };

        const safeProcess = (text) => {
            if (!text || typeof text !== 'string') return "";
            try {
                const result = runTagSafe(text, previewContext);
                return (result.ok && result.result.text) ? result.result.text : text;
            } catch {
                return text;
            }
        };

        const isValidImageURL = (url) => {
            if (!url || typeof url !== 'string') return false;
            if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
            try {
                new URL(url);
                return true;
            } catch {
                return false;
            }
        };

        if (ed.title) preview.setTitle(safeProcess(ed.title));
        if (ed.description) preview.setDescription(safeProcess(ed.description));

        if (ed.footer?.text) {
            const footerText = safeProcess(ed.footer.text);
            let footerIcon = undefined;

            if (ed.footer.iconURL) {
                const processedIcon = safeProcess(ed.footer.iconURL);
                if (isValidImageURL(processedIcon)) {
                    footerIcon = processedIcon;
                } else {
                }
            }

            preview.setFooter({ text: footerText, iconURL: footerIcon });
        }

        if (ed.image) {
            const processedImage = safeProcess(ed.image);
            if (isValidImageURL(processedImage)) {
                preview.setImage(processedImage);
            } else {
            }
        }

        if (ed.thumbnail) {
            const processedThumb = safeProcess(ed.thumbnail);
            if (isValidImageURL(processedThumb)) {
                preview.setThumbnail(processedThumb);
            } else {
            }
        }

        if (ed.author?.name) {
            const authorName = safeProcess(ed.author.name);
            let authorIcon = undefined;
            let authorUrl = undefined;

            if (ed.author.iconURL) {
                const processedIcon = safeProcess(ed.author.iconURL);
                if (isValidImageURL(processedIcon)) {
                    authorIcon = processedIcon;
                } else {
                }
            }

            if (ed.author.url) {
                const processedUrl = safeProcess(ed.author.url);
                try {
                    new URL(processedUrl);
                    authorUrl = processedUrl;
                } catch {
                }
            }

            preview.setAuthor({
                name: authorName,
                iconURL: authorIcon,
                url: authorUrl
            });
        }

        if (ed.url) {
            const processedUrl = safeProcess(ed.url);
            try {
                new URL(processedUrl);
                preview.setURL(processedUrl);
            } catch {
            }
        }

        if (ed.color) {
            try {
                preview.setColor(ed.color);
            } catch (e) {
            }
        }

        if (ed.useTimestamp) {
            preview.setTimestamp();
        }

        await botMsg.edit({ embeds: [infoEmbed, preview] });

    } catch (err) {
        console.error("Update embed preview error:", err);
    }
}

async function askWebhook(client, session) {
    await clearBotMessageReactions(client, session);
    const db = await client.database.getGuild(session.guildId);
    const webhookEmbed = new EmbedBuilder()
        .setColor(db.theme)
        .setDescription("**Would you like to send this as a webhook?**\n\nWebhooks let you send messages with a custom name and avatar.\n\nType `yes` to set up a webhook, or `no` to skip.\n\nYou can also type `cancel` to cancel the schedule setup.");

    try {
        const chan = await getRoom(client, session.channelId);
        const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
        if (botMsg) {
            await botMsg.edit({ embeds: [webhookEmbed] });
        }
        session.waitingForWebhook = true;
    } catch(e) {console.log(e)}
}

async function askWebhookName(client, session) {
    await clearBotMessageReactions(client, session);
    const db = await client.database.getGuild(session.guildId);
    const nameEmbed = new EmbedBuilder()
        .setColor(db.theme)
        .setDescription("**What name should the webhook use?**\n\nSend a message with the name you want. Maximum of 80 characters.\nType `skip` to use the bot's name\nType `cancel` to cancel the setup.");

    try {
        const chan = await getRoom(client, session.channelId);
        const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
        if (botMsg) {
            await botMsg.edit({ embeds: [nameEmbed] });
        }
        session.waitingForWebhook = false;
        session.waitingForWebhookName = true;
    } catch {}
}

async function askWebhookAvatar(client, session) {
    await clearBotMessageReactions(client, session);
    const db = await client.database.getGuild(session.guildId);
    const avatarEmbed = new EmbedBuilder()
        .setColor(db.theme)
        .setDescription("**What avatar URL should the webhook use?**\n\nSend a link to an image (must start with `https://` and end with png, jpg, etc.)\n\nType `skip` to use the default bot avatar.\nType `cancel` to cancel the setup.");

    try {
        const chan = await getRoom(client, session.channelId);
        const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
        if (botMsg) {
            await botMsg.edit({ embeds: [avatarEmbed] });
        }
        session.waitingForWebhookName = false;
        session.waitingForWebhookAvatar = true;
    } catch {}
}

async function askRecurring(client, session) {
    await clearBotMessageReactions(client, session);
    const db = await client.database.getGuild(session.guildId);
    const recurringEmbed = new EmbedBuilder()
        .setColor(db.theme)
        .setDescription("**How often should this repeat?**\n\nType one of the following options\n• `none` - Send once (Default)\n• `daily` - Repeat every day\n• `weekly` - Repeat every week\n• `monthly` - Repeat every month\n• `cron:min hour dom mon dow` - Custom cron schedule\n\ndom = day of month (1-31) | mon = month (1-12) | dow = day of week (0-6)\nExample: `cron:0 9 * * 1` (every Monday at 9 AM)\n\nType `cancel` to cancel the setup.");

    try {
        const chan = await getRoom(client, session.channelId);
        const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
        if (botMsg) {
            await botMsg.edit({ embeds: [recurringEmbed] });
        }
        session.waitingForWebhookAvatar = false;
        session.waitingForRecurring = true;
    } catch {}
}

async function showEditMenu(client, session, guildId) {
    await clearBotMessageReactions(client, session);

    const db = await client.database.getGuild(guildId);
    const scheduled = db.scheduledMessages || [];
    const msgData = scheduled[session.editingIndex - 1];

    const isCommand = msgData.type === "command";

  const menuEmbed = new EmbedBuilder()
    .setColor(db.theme)
    .setTitle(`Editing Scheduled Message #${session.editingIndex}`)
    .setDescription(
      `**What would you like to edit?**

${isCommand ? `1️⃣ **Command Arguments**` : `1️⃣ **Message content** - ${msgData.type === "content" ? "Text message" : "Embed fields"}`}
${isCommand ? "2️⃣" : "2️⃣"} **Send time** - Currently: <t:${msgData.timestamp}:f> (<t:${msgData.timestamp}:R>)
${isCommand ? "3️⃣" : "3️⃣"} **Recurring** - Currently: ${msgData.recurring || "None"}
${isCommand ? "" : `4️⃣ **Webhook** - Currently: ${msgData.webhook?.name || "Disabled"}`}

React with the corresponding number to select an option.
React with ❌ to cancel.`);


    try {
        const chan = await getRoom(client, session.channelId);
        const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
        if (botMsg) {
            await botMsg.edit({ embeds: [menuEmbed] });
        }
        session.editMode = "menu";
        session.waitingForTime = false;
        session.waitingForWebhook = false;
        session.waitingForWebhookName = false;
        session.waitingForWebhookAvatar = false;
        session.waitingForRecurring = false;
        session.waitingForCommandArgs = false;

        const updatedBotMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
        if (updatedBotMsg) {
            await updatedBotMsg.react("1️⃣");
            await updatedBotMsg.react("2️⃣");
            await updatedBotMsg.react("3️⃣");
            if (!isCommand) {
                await updatedBotMsg.react("4️⃣");
            }
            await updatedBotMsg.react(client.config.emojis.cross);
        }
    } catch {}
}

async function saveEditChanges(client, session, guildId) {
    const db = await client.database.getGuild(guildId);
    const scheduled = db.scheduledMessages || [];
    const index = session.editingIndex - 1;

    const updatedData = {
        ...scheduled[index],
        content: session.content,
        embedData: session.embedData,
        timestamp: session.timestamp,
        webhook: session.webhook,
        recurring: session.recurring,
    };

    if (scheduled[index].type === "command") {
        updatedData.commandName = session.commandName || scheduled[index].commandName;
        updatedData.commandArgs = session.commandArgs || scheduled[index].commandArgs;
    }

    scheduled[index] = updatedData;
    await client.database.updateGuild(guildId, { scheduledMessages: scheduled });

    checkScheduled.handleEdit(guildId, updatedData.id, updatedData);
}

function isValidImageURL(url) {
    if (!url || typeof url !== 'string') return false;
    if (!url.startsWith('https://') && !url.startsWith('http://')) return false;
    try {
        new URL(url);
        return true;
    } catch {
        return false;
    }
}

async function ScheduleCollector(client, message, db) {
    const session = client.scheduleCollector.get(message.author.id);
    if (!session) return;

    const isCancel = message.content.toLowerCase() === `${db.prefix}schedule stop` || message.content.toLowerCase() === 'cancel';

    if (isCancel) {
        if (session.editMode && session.editMode !== "menu") {
            message.delete().catch(() => {});
            await showEditMenu(client, session, message.spaceId);
            return;
        }

        if (session.userMessageId) {
            try {
                const chan = await getRoom(client, session.channelId);
                const userMsg = await chan?.messages?.fetch(session.userMessageId).catch(() => null);
                await userMsg?.delete().catch(() => {});
            } catch {}
        }
        client.scheduleCollector.delete(message.author.id);
        clearTimeout(session.timeout);
        try {
            const chan = await getRoom(client, session.channelId);
            const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
            if (botMsg) {
                await clearReactions(botMsg).catch(() => {});
                await botMsg.edit({ embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Schedule setup cancelled.")] });
            }
        } catch {}
        return;
    }

    if (session.waitingForWebhookName) {
        const name = message.content.trim().slice(0, 80);
        session.webhook = session.webhook || {};
        session.webhook.name = name.toLowerCase() === 'skip' ? null : name;

        message.delete().catch(() => {});

        if (session.editMode === "webhook") {
            return askWebhookAvatar(client, session);
        }
        return askWebhookAvatar(client, session);
    }

    if (session.waitingForWebhookAvatar) {
        const url = message.content.trim();
        if (url.toLowerCase() === 'skip') {
            session.webhook = session.webhook || {};
            session.webhook.avatarURL = null;
            message.delete().catch(() => {});

            if (session.editMode === "webhook") {
                await saveEditChanges(client, session, message.spaceId);
                await showEditMenu(client, session, message.spaceId);
                return;
            }
            return askRecurring(client, session);
        }

        if (!isValidImageURL(url)) {
            message.reply({
                embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("Invalid URL. Please provide a valid image URL starting with `https://` or type `skip`.")]
            }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
            return;
        }

        try {
            const response = await fetch(url, { method: 'HEAD' });
            const contentType = response.headers.get('content-type');
            if (!contentType || !contentType.startsWith('image/')) {
                message.reply({
                    embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("Invalid URL. Please provide a valid image URL starting with `https://` or type `skip`.")]
                }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
                return;
            }
        } catch {
            message.reply({
                embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("Invalid URL. Please provide a valid image URL starting with `https://` or type `skip`.")]
            }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
            return;
        }

        session.webhook = session.webhook || {};
        session.webhook.avatarURL = url;
        message.delete().catch(() => {});

        if (session.editMode === "webhook") {
            await saveEditChanges(client, session, message.spaceId);
            await showEditMenu(client, session, message.spaceId);
            return;
        }
        return askRecurring(client, session);
    }

    if (session.waitingForWebhook) {
        const choice = message.content.trim().toLowerCase();
        if (choice === 'yes' || choice === 'y') {
            session.webhook = {};
            message.delete().catch(() => {});
            return askWebhookName(client, session);
        } else if (choice === 'no' || choice === 'n') {
            session.webhook = null;
            session.waitingForWebhook = false;
            message.delete().catch(() => {});

            if (session.editMode === "webhook") {
                await saveEditChanges(client, session, message.spaceId);
                await showEditMenu(client, session, message.spaceId);
                return;
            }
            return askRecurring(client, session);
        } else if (choice === 'edit') {
            session.webhook = {};
            message.delete().catch(() => {});
            return askWebhookName(client, session);
        } else if (choice === 'remove') {
            session.webhook = null;
            session.waitingForWebhook = false;
            message.delete().catch(() => {});
            await saveEditChanges(client, session, message.spaceId);
            await showEditMenu(client, session, message.spaceId);
            return;
        } else if (choice === 'cancel') {
            message.delete().catch(() => {});
            await showEditMenu(client, session, message.spaceId);
            return;
        } else {
            return message.reply({
                embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("Please reply with `yes`, `no`, `edit`, `remove`, or `cancel`.")]
            }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
        }
    }

    if (session.waitingForRecurring) {
        const choice = message.content.trim().toLowerCase();
        const validOptions = ['none', 'daily', 'weekly', 'monthly'];

        if (choice === 'cancel') {
            message.delete().catch(() => {});
            if (session.editMode === "recurring") {
                await showEditMenu(client, session, message.spaceId);
                return;
            }
            client.scheduleCollector.delete(message.author.id);
            clearTimeout(session.timeout);
            try {
                const chan = await getRoom(client, session.channelId);
                const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
                if (botMsg) {
                    await clearReactions(botMsg).catch(() => {});
                    await botMsg.edit({ embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Schedule setup cancelled.")] });
                }
            } catch {}
            return;
        }

        if (validOptions.includes(choice)) {
            session.recurring = choice;
        } else if (choice.startsWith('cron:')) {
            const cronParts = choice.slice(5).trim().split(/\s+/);
            if (cronParts.length !== 5) {
                return message.reply({
                  embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("Invalid cron expression. Use format: `cron:min hour dom mon dow`\n\ndom = day of month (1-31) | mon = month (1-12) | dow = day of week (0-6)")]
                }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
            }

            const minField = cronParts[0];
            if (minField.startsWith('*/')) {
                const step = parseInt(minField.slice(2), 10);
                if (!isNaN(step) && step < 10) {
                    return message.reply({
                        embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("Minimum cron interval is every 10 minutes(`cron:*/10 * * * *`).")]
                    }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
                }
            } else if (/^[0-9]+(?:,[0-9]+)*$/.test(minField)) {
                const minutes = minField.split(',').map(Number);
                const sorted = [...new Set(minutes)].sort((a, b) => a - b);
                if (sorted.length > 1) {
                    const gaps = [];
                    for (let i = 1; i < sorted.length; i++) {
                        gaps.push(sorted[i] - sorted[i-1]);
                    }
                    const minGap = Math.min(...gaps);
                    if (minGap < 10) {
                        return message.reply({
                            embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("Minimum cron interval is every 10 minutes(`cron:*/10 * * * *`).")]
                        }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
                    }
                }
            } else if (minField !== '*' && minField !== '0') {
                const minuteVal = parseInt(minField, 10);
                if (!isNaN(minuteVal) && minuteVal < 10) {
                    const hourField = cronParts[1];
                    if (hourField === '*' || (hourField.startsWith('*/') && parseInt(hourField.slice(2)) >= 1)) {
                    }
                }
            }
            session.recurring = choice;
        } else {
            return message.reply({
                embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("Invalid option. Choose `none`, `daily`, `weekly`, `monthly`, or a `cron:` expression.")]
            }).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
        }

        message.delete().catch(() => {});
        session.waitingForRecurring = false;

        if (session.editMode === "recurring") {
            await saveEditChanges(client, session, message.spaceId);
            await showEditMenu(client, session, message.spaceId);
            return;
        }

        if (session.type === "command") {
            let content = session.content;
            let embedData = session.embedData;

            const msgData = {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                channelId: session.targetChannelId,
                type: session.type,
                timestamp: session.timestamp,
                content: content || null,
                embedData: embedData || null,
                createdAt: Math.floor(Date.now() / 1000),
                createdBy: message.author.id,
                webhook: session.webhook || null,
                recurring: session.recurring || "none",
                sendCount: 1,
            };

            if (session.type === "command") {
                msgData.commandName = session.commandName;
                msgData.commandArgs = session.commandArgs;
            }

            const guildData = await client.database.getGuild(message.spaceId);
            const updated = [...(guildData.scheduledMessages || []), msgData];
            await client.database.updateGuild(message.spaceId, { scheduledMessages: updated });

            checkScheduled.handleNew(message.spaceId, msgData);
            client.scheduleCollector.delete(message.author.id);
            clearTimeout(session.timeout);

            let responseText = applyVars("Message scheduled. It will be sent {time} in {channel}.", { time: `<t:${session.timestamp}:R>`, channel: `<#${session.targetChannelId}>` });
            if (session.webhook?.name) {
                responseText += `\n
Webhook name: ${session.webhook.name}`;
            }
            if (session.recurring && session.recurring !== "none") {
                responseText += `\nRepeats: ${session.recurring}`;
            }

            message.room.send({ embeds: [new EmbedBuilder().setColor(db.theme).setDescription(responseText)] });

            const chan = await getRoom(client, session.channelId);
            const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
            if (botMsg) {
                await botMsg.delete().catch(() => {});
            }
            return;
        }

        session.waitingForTime = true;

        const timeEmbed = new EmbedBuilder()
            .setColor(db.theme)
            .setDescription(applyVars("When would you like this to be sent?\n{exampleTime}\n\nTimezone hint: Use `{prefix}timezone set` to set your timezone for better time precision.", { exampleTime: "(e.g. \`2:30pm\`, \`in 30 minutes\`, \`6:00am\`)", prefix: db.prefix }));

        try {
            const chan = await getRoom(client, session.channelId);
            const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
            if (botMsg) {
                await clearReactions(botMsg).catch(() => {});
                await botMsg.edit({ embeds: [timeEmbed] });
            }
        } catch {}
        return;
    }

    if (session.waitingForCommandArgs) {
        const newArgs = message.content.trim();
        const parsedArgs = newArgs.split("|").map(x => x.trim()).filter(x => x);

        if (!parsedArgs[0]) {
            return message.reply({ embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("Please provide valid arguments. Use `|` to separate arguments.")] }).then(m => {
                setTimeout(() => m.delete().catch(() => {}), 5000);
            });
        }

        if (session.commandName === 'giveaway' && parsedArgs.length < 3) {
            return message.reply({
                embeds: [new EmbedBuilder().setColor("#FF0000").setDescription(
                    applyVars("Giveaway requires at least 3 arguments: `duration | winners | prize`\nOptional flags can follow: `{dm}`, `{ping}`, `{multiwin}`, `{image}`, `{requirement}<text>`\nExample: `20m | 3 | A t-shirt | {dm} | {ping}`", GIVEAWAY_FLAGS)
                )]
            }).then(m => setTimeout(() => m.delete().catch(() => {}), 8000));
        }

        session.commandArgs = parsedArgs;
        session.waitingForCommandArgs = false;

        await saveEditChanges(client, session, message.spaceId);
        await showEditMenu(client, session, message.spaceId);
        message.delete().catch(() => {});
        return;
    }

    if (session.waitingForTime) {
        let tz = null;
        try {
            const userData = await client.database.getUser(message.author.id, false);
            if (userData?.timezone) tz = userData.timezone;
        } catch {}

        const parsedResults = tz
            ? parseTimeWithTimezone(message.content, tz)
            : parseTimeWithTimezone(message.content)
        let timestamp = null;

        if (parsedResults && parsedResults.length > 0) {
            const parsedDate = parsedResults[0].start.date();
            timestamp = Math.floor(parsedDate.getTime() / 1000);
        }

        if (!timestamp) {
          return message.reply({ embeds: [new EmbedBuilder().setColor("#FF0000").setDescription(applyVars("Invalid time format. Please use something like {examples}", { examples: "`2:30pm`, `in 3 minutes`, or `tomorrow at 5pm`." }))] }).then(m => {
                setTimeout(() => m.delete().catch(() => {}), 5000);
            });
        }

        const now = Math.floor(Date.now() / 1000);
        if (timestamp <= now) {
            return message.reply({ embeds: [new EmbedBuilder().setColor("#FF0000").setDescription("Provided time is in the past. Please use a future time to proceed.")] }).then(m => {
                setTimeout(() => m.delete().catch(() => {}), 5000);
            });
        }

        session.timestamp = timestamp;
        session.waitingForTime = false;

        if (session.editMode === "time") {
            await saveEditChanges(client, session, message.spaceId);
            await showEditMenu(client, session, message.spaceId);
            message.delete().catch(() => {});
            return;
        }

        if (session.type === "command") {
            return askRecurring(client, session);
        }

        let content = session.content;
        let embedData = session.embedData;

        if (session.type === "content" && session.userMessageId) {
            try {
                const chan = await getRoom(client, session.channelId);
                const userMsg = await chan?.messages?.fetch(session.userMessageId).catch(() => null);
                if (userMsg) {
                    content = userMsg.content.slice(0, MAX_CONTENT_LENGTH);
                }
            } catch {}
        }

        const msgData = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            channelId: session.targetChannelId,
            type: session.type,
            timestamp: timestamp,
            content: content || null,
            embedData: embedData || null,
            createdAt: Math.floor(Date.now() / 1000),
            createdBy: message.author.id,
            webhook: session.webhook || null,
            recurring: session.recurring || "none",
            sendCount: 1,
        };

        if (session.type === "command") {
            msgData.commandName = session.commandName;
            msgData.commandArgs = session.commandArgs;
        }

        const guildData = await client.database.getGuild(message.spaceId);
        const updated = [...(guildData.scheduledMessages || []), msgData];
        await client.database.updateGuild(message.spaceId, { scheduledMessages: updated });

        checkScheduled.handleNew(message.spaceId, msgData);
        client.scheduleCollector.delete(message.author.id);
        clearTimeout(session.timeout);

        let responseText = applyVars("Message scheduled. It will be sent {time} in {channel}.", { time: `<t:${timestamp}:R>`, channel: `<#${session.targetChannelId}>` });
        if (session.webhook?.name) {
            responseText += `\n
Webhook name: ${session.webhook.name}`;
        }
        if (session.recurring && session.recurring !== "none") {
            responseText += `\nRepeats: ${session.recurring}`;
        }

        message.room.send({ embeds: [new EmbedBuilder().setColor(db.theme).setDescription(responseText)] });

        const chan = await getRoom(client, session.channelId);
        const botMsg = await chan?.messages?.fetch(session.botMessage).catch(() => null);
        if (botMsg) {
            await botMsg.delete().catch(() => {});
        }

        return;
    }

    if (session.type === "content") {
        if (session?.editMode === "content") {
            session.content = message.content.slice(0, MAX_CONTENT_LENGTH);
            message.delete().catch(() => {});
            await saveEditChanges(client, session, message.spaceId);
            await showEditMenu(client, session, message.spaceId);
            return;
        }

        if (session.userMessageId) return;
        session.userMessageId = message.id;

        return askWebhook(client, session);
    }

    if (session.type === "embed") {
        const db = await client.database.getGuild(message.spaceId);
        const content = message.content;
        let handled = false;

        if (session.editMode === "content" && content.toLowerCase() === "done") {
            message.delete().catch(() => {});
            await saveEditChanges(client, session, message.spaceId);
            await showEditMenu(client, session, message.spaceId);
            return;
        }

        const editChecks = [
            { regex: /^\{(?:title|t):(.+)\}$/i, apply: (v) => { session.embedData.title = v.slice(0, MAX_EMBED_TITLE); } },
            { regex: /^\{(?:desc|description|d):(.+)\}$/i, apply: (v) => { session.embedData.description = v.slice(0, MAX_EMBED_DESC); } },
            { regex: /^\{(?:footer|f|foot):(.+)\}$/i, apply: (v) => { session.embedData.footer = session.embedData.footer || {}; session.embedData.footer.text = v.slice(0, MAX_EMBED_FOOTER); } },
            { regex: /^\{(?:footer_icon|ficon|footericon):(.+)\}$/i, apply: (v) => { session.embedData.footer = session.embedData.footer || {}; session.embedData.footer.iconURL = v; } },
            { regex: /^\{(?:thumb|thumbnail):(.+)\}$/i, apply: (v) => { session.embedData.thumbnail = v; } },
            { regex: /^\{(?:image|img|i):(.+)\}$/i, apply: (v) => { session.embedData.image = v; } },
            { regex: /^\{(?:author|a):(.+)\}$/i, apply: (v) => { session.embedData.author = session.embedData.author || {}; session.embedData.author.name = v.slice(0, MAX_EMBED_AUTHOR); } },
            { regex: /^\{(?:author_icon|aicon|authoricon):(.+)\}$/i, apply: (v) => { session.embedData.author = session.embedData.author || {}; session.embedData.author.iconURL = v; } },
            { regex: /^\{(?:author_url|aurl|authorurl):(.+)\}$/i, apply: (v) => { session.embedData.author = session.embedData.author || {}; session.embedData.author.url = v; } },
            { regex: /^\{(?:url|link):(.+)\}$/i, apply: (v) => { session.embedData.url = v; } },
            { regex: /^\{(?:color|c):(.+)\}$/i, apply: (v) => { session.embedData.color = v; } },
        ];

        for (const check of editChecks) {
            const match = content.match(check.regex);
            if (match) {
                check.apply(match[1].trim());
                handled = true;
                message.delete().catch(() => {});
                await updateEmbedPreview(client, session, db);
                break;
            }
        }

        if (handled) return;

        if (content.toLowerCase() === "skip") {
            message.delete().catch(() => {});
            session.currentStage++;
            if (session.currentStage >= EMBED_STAGES.length) {
                session.currentStage = EMBED_STAGES.length - 1;
            }
            await updateEmbedPreview(client, session, db);
            return;
        }

        const currentStage = EMBED_STAGES[session.currentStage];
        if (!currentStage) {
            message.delete().catch(() => {});
            return;
        }

        message.delete().catch(() => {});

        switch (currentStage) {
            case "title":
                session.embedData.title = content.slice(0, MAX_EMBED_TITLE);
                break;
            case "description":
                session.embedData.description = content.slice(0, MAX_EMBED_DESC);
                break;
            case "footer_text":
                session.embedData.footer = session.embedData.footer || {};
                session.embedData.footer.text = content.slice(0, MAX_EMBED_FOOTER);
                break;
            case "footer_icon":
                session.embedData.footer = session.embedData.footer || {};
                session.embedData.footer.iconURL = content;
                break;
            case "image":
                session.embedData.image = content;
                break;
            case "author_name":
                session.embedData.author = session.embedData.author || {};
                session.embedData.author.name = content.slice(0, MAX_EMBED_AUTHOR);
                break;
            case "author_icon":
                session.embedData.author = session.embedData.author || {};
                session.embedData.author.iconURL = content;
                break;
            case "author_url":
                session.embedData.author = session.embedData.author || {};
                session.embedData.author.url = content;
                break;
            case "url":
                session.embedData.url = content;
                break;
            case "color":
                session.embedData.color = content;
                break;
            case "thumbnail":
                session.embedData.thumbnail = content;
                break;
            case "setTimestamp":
                session.embedData.useTimestamp = content.toLowerCase() === "yes" || content.toLowerCase() === "y";
                break;
        }

        session.currentStage++;
        if (session.currentStage >= EMBED_STAGES.length) {
            session.currentStage = EMBED_STAGES.length - 1;
        }

        await updateEmbedPreview(client, session, db);
    }
}

export default ScheduleCollector;
export { clearBotMessageReactions as clearBotMessageReactions };
export { askWebhook as askWebhook };
export { askWebhookName as askWebhookName };
export { askWebhookAvatar as askWebhookAvatar };
export { askRecurring as askRecurring };
export { showEditMenu as showEditMenu };
export { saveEditChanges as saveEditChanges };
export { updateEmbedPreview as updateEmbedPreview };