import { clearReactions } from '../functions/reactionActions.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder } from '@strafechat/strafe.js';
import * as __req1 from '../functions/scheduleCollector.js';

import { applyVars } from '../functions/text.js';
const ScheduleCollector = Object.assign(__req1.default ?? {}, __req1);

const GIVEAWAY_FLAGS = {
    dm: "dm:yes",
    ping: "ping:no",
    multiwin: "multiwin:yes",
    image: "image:<url>",
    requirement: "requirement:",
};

export default async (client, message, userId, collector, reactionChan, reactionMsg, emojiId, event = "add") => {
    if (event === "remove") return;

    const isBotMessage = collector.botMessage === reactionMsg.id;
    if (!isBotMessage) return;

    const db = await client.database.getGuild(collector.guildId);

    if (emojiId === client.config.emojis.cross) {
        if (collector.editing && collector.editMode !== "menu") {
            await ScheduleCollector.showEditMenu(client, collector, reactionMsg?.spaceId ?? collector.guildId);
            return;
        }

        if (collector.userMessageId) {
            try {
                const userMsg = await reactionChan?.messages?.fetch(collector.userMessageId).catch(() => null);
                await userMsg?.delete().catch(() => {});
            } catch {}
        }

        client.scheduleCollector.delete(userId);
        clearTimeout(collector.timeout);

        try {
            await clearReactions(reactionMsg).catch(() => {});
            await reactionMsg.edit({ embeds: [new EmbedBuilder().setColor(db.theme).setDescription("Schedule setup cancelled.")] }).catch(() => {});
        } catch {}

        return;
    }

    if (collector.editMode === "menu") {
        await clearReactions(reactionMsg).catch(() => {});

        const isCommand = collector.type === "command";

        if (emojiId === "1️⃣") {
            if (isCommand) {
                collector.editMode = "commandArgs";
                collector.waitingForCommandArgs = true;

                let argsHint = "Use `|` to separate arguments (e.g. `5m | Title | Option 1 | Option 2`)";
                let currentArgsDisplay = collector.commandArgs.join(" | ");

                if (collector.commandName === 'giveaway') {
                    argsHint = applyVars("Format: `duration | winners | prize`\nOptional flags (add after prize): `{dm}`, `{ping}`, `{multiwin}`, `{image}`, `{requirement}<text>`\nExample: `20m | 3 | A t-shirt | {dm} | {ping} | {requirement}Must boost`", GIVEAWAY_FLAGS);
                } else if (collector.commandName === 'polls') {
                    argsHint = "Format: `duration | title | option1 | option2 | ...` (2–10 options)\nExample: `30m | Favourite color? | Red | Blue | Green`";
                } else if (collector.commandName === 'remind') {
                    argsHint = "Format: `duration message`\nExample: `1h Don't forget the meeting`";
                }

                const argsEmbed = new EmbedBuilder()
                    .setColor(db.theme)
                    .setDescription(
                        applyVars("**Current Arguments:**\n```\n{args}\n```\n\n**Send new arguments:**\n{hint}\n\n**To cancel:** React with {cancel}", { args: currentArgsDisplay, hint: argsHint, cancel: client.config.emojis.cross })
                    );
                await reactionMsg.edit({ embeds: [argsEmbed] });
                await reactionMsg.react(client.config.emojis.cross);
            } else {
                collector.editMode = "content";
                if (collector.type === "content") {
                    const promptEmbed = new EmbedBuilder()
                        .setColor(db.theme)
                        .setDescription("**Editing message content**\n\nSend a new message to replace the current content.\n\nType `cancel` to go back to the edit menu.");
                    const contentEmbed = new EmbedBuilder()
                        .setColor(db.theme)
                        .setDescription(
                            `**Message content:**\n\n${collector.content || "No Content"}`
                        );
                    await reactionMsg.edit({ embeds: [promptEmbed, contentEmbed] });
                } else {
                    collector.currentStage = 0;
                    const infoEmbed = new EmbedBuilder()
                        .setColor(db.theme)
                        .setDescription("**Editing embed fields**\n\nSend a message using `{title:new text}`, `{desc:new text}`, `{footer:new text}`, etc.\n\nType `done` when finished to save and return to the menu.");
                    await reactionMsg.edit({ embeds: [infoEmbed] });
                    await ScheduleCollector.updateEmbedPreview(client, collector, db);
                    await reactionMsg.react(client.config.emojis.check);
                    await reactionMsg.react(client.config.emojis.cross);
                }
            }
        } else if (emojiId === "2️⃣") {
            collector.editMode = "time";
            collector.waitingForTime = true;
            const timeEmbed = new EmbedBuilder()
                .setColor(db.theme)
                .setDescription(applyVars("**Editing send time**\n\nCurrent time: {time}\n\nWhen would you like this to be sent?\n{exampleTime}\n\nType `cancel` to go back to the menu.", { time: `<t:${collector.timestamp}:f> (<t:${collector.timestamp}:R>)`, exampleTime: "(e.g. `2:30pm`, `in 30 minutes`, `6:00am`)" }));
            await reactionMsg.edit({ embeds: [timeEmbed] });
        } else if (emojiId === "3️⃣") {
            collector.editMode = "recurring";
            await ScheduleCollector.askRecurring(client, collector);
        } else if (emojiId === "4️⃣" && !isCommand) {
            collector.editMode = "webhook";
            if (collector.webhook?.name) {
                const webhookEmbed = new EmbedBuilder()
                    .setColor(db.theme)
                    .setDescription(applyVars("**Current webhook settings:**\n\nName: {name}\nAvatar: {avatar}\n\nType `edit` to change webhook settings.\nType `remove` to disable the webhook.\nType `cancel` to go back to menu.", { name: collector.webhook.name, avatar: collector.webhook.avatarURL || "Default" }));
                await reactionMsg.edit({ embeds: [webhookEmbed] });
                collector.waitingForWebhook = true;
            } else {
                await ScheduleCollector.askWebhook(client, collector);
            }
        }
        return;
    }

    if (emojiId === client.config.emojis.check) {
        if (collector.editing && collector.editMode === "content") {
            await ScheduleCollector.saveEditChanges(client, collector, reactionMsg?.spaceId ?? collector.guildId);
            await ScheduleCollector.showEditMenu(client, collector, reactionMsg?.spaceId ?? collector.guildId);
            return;
        }

        if (collector.type === "content") {
            if (!collector.userMessageId) return;
        }

        if (collector.type === "embed") {
            const ed = collector.embedData;
            const hasContent = ed.title || ed.description || ed.footer?.text || ed.image || ed.author?.name || ed.url || ed.thumbnail;
            if (!hasContent) return;
        }

        await ScheduleCollector.askWebhook(client, collector).catch(() => {});
    }
};