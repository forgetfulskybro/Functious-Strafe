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
import * as __req1 from '../functions/dashboardHelp.js';
const {dashboardHelpField} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from '../api/trackSettings.js';
const {trackGuildUpdates} = { ...(__req2.default ?? {}), ...__req2 };
import * as __req3 from '../functions/stickyMessages.js';
const {MAX_STICKIES, MIN_STICKY_DELAY, MAX_STICKY_DELAY, STICKY_MENTION_POLICIES, normalizeMentionPolicy, renderStickyPayload, refreshSticky, deleteStickyMessage, clearStickyTimer,} = { ...(__req3.default ?? {}), ...__req3 };
import * as __req4 from '../functions/stickyCollector.js';

import { applyVars } from '../functions/text.js';
const {startStickyEditor, startStickyTypeChange, cancelStickySession,} = { ...(__req4.default ?? {}), ...__req4 };

function typeLabel(client, db, type) {
  if (type === "embed") return "Embed";
  if (type === "script") return "Rune Script";
  return "Message";
}

function stickyPreview(sticky) {
  if (sticky.type === "embed") {
    const text =
      sticky.embedData?.title ||
      sticky.embedData?.description ||
      sticky.embedData?.author?.name ||
      "";
    return String(text).replace(/\s+/g, " ").slice(0, 90) || "(empty embed)";
  }

  return (
    String(sticky.content ?? "")
      .replace(/\s+/g, " ")
      .slice(0, 90) || "(empty message)"
  );
}

function normalizeType(value) {
  const type = String(value ?? "").toLowerCase();
  if (type === "message" || type === "text" || type === "content") return "content";
  if (type === "embed" || type === "rich") return "embed";
  if (type === "script" || type === "rune" || type === "code") return "script";
  return null;
}

export default {
  config: {
    name: "sticky",
    usage: "help",
    cooldown: 3000,
    available: true,
    permissions: {
      name: "Manage Guild",
      bitField: PermissionFlagsBits.ManageSpace,
    },
    aliases: ["stick", "stickies"],
  },

  run: async (client, message, args, db) => {
    const prefix = db.prefix;
    const list = Array.isArray(db.stickies) ? db.stickies : [];
    const sub = (args[0] ?? "help").toLowerCase();
    const mentionLabel = (policy) =>
      policy === "users"
        ? "users"
        : policy === "roles"
          ? "roles"
          : policy === "everyone"
            ? "everyone"
            : "no mentions";

    const replyError = (key, vars) => {
      let text;
      switch (key) {
        case "activeEditor": text = applyVars("You already have a sticky editor open. Finish it or use `{prefix}sticky stop`.", vars); break;
        case "maxReached": text = applyVars("This space already has {max} sticky messages. Delete one before creating another.", vars); break;
        case "invalidChannel": text = "Please mention a valid text channel in this space."; break;
        case "alreadyChannel": text = applyVars("There is already a sticky in {channel}. Use `{prefix}sticky edit {number}` to change it.", vars); break;
        case "noPerms": text = applyVars("I need `View Channel`, `Send Messages`, and `Manage Messages` in {channel}.", vars); break;
        case "noStickies": text = applyVars("No sticky messages are set up. Use `{prefix}sticky create` to make one.", vars); break;
        case "unknownSub": text = applyVars("Unknown subcommand. Use `{prefix}sticky help`.", vars); break;
        case "invalidNumber": text = applyVars("Please provide a number between 1 and {max}.", vars); break;
        case "invalidType": text = applyVars("Invalid type. Use `{types}`.", vars); break;
        case "typeAlready": text = applyVars("This sticky is already a {type}. Use `{prefix}sticky edit` to edit it.", vars); break;
        case "invalidDelay": text = applyVars("Choose a delay between {min} and {max} seconds.", vars); break;
        case "invalidMentions": text = "Choose `none`, `users`, `roles`, or `everyone`."; break;
        case "usageMove": text = applyVars("Usage: `{prefix}sticky move <number> #channel`", vars); break;
        case "channelInUse": text = applyVars("There is already a sticky in {channel}.", vars); break;
        case "saveFailed": text = applyVars("The sticky was saved, but I could not post it in {channel}. Check my permissions.", vars); break;
        case "disabledSticky": text = applyVars("This sticky is disabled. Enable it with `{prefix}sticky enable <number>` first.", vars); break;
        default: text = String(key);
      }
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor("#FF0000")
            .setDescription(text),
        ],
      });
    };

    const getChannel = async (value) => {
      const id = value
        ? String(value).replace(/[<#>]/g, "")
        : String(message.roomId);
      if (!/^\d+$/.test(id)) return null;

      let channel = null;
      try {
        channel = await getRoom(client, id);
      } catch {}
      if (!channel) {
        try {
          channel = await message.space?.rooms?.fetch?.(id);
        } catch {}
      }

      if (!channel || channel.type !== 3) return null;
      const guildId = channel.spaceId ?? channel.space?.id;
      if (guildId && guildId !== message.spaceId) return null;
      return channel;
    };

    const canPost = async (channel) => {
      try {
        const me =
          message.space?.members?.me ??
          (await message.space?.members?.fetchMe?.());
        const permissions = me?.permissionsIn?.(channel);
        if (!permissions) return true;

        const required = [
          PermissionFlagsBits.ViewRoom,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ManageMessages,
        ].filter((flag) => flag !== undefined && flag !== null);

        return required.every((flag) => permissions.has(flag));
      } catch {
        return true;
      }
    };

    const getIndex = () => {
      const number = Number.parseInt(args[1], 10);
      if (!Number.isInteger(number) || number < 1 || number > list.length) {
        return -1;
      }
      return number - 1;
    };

    if (!args[0] || sub === "help") {
      const embed = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle("Sticky Messages")
        .setDescription(
          [
            applyVars("Sticky messages stay at the bottom of a channel. When someone posts, the old sticky is removed and a fresh one is posted. Each space can have up to {max}, with one per channel.", { max: MAX_STICKIES }),
            "",
            `**Creating**`,
            `\`${prefix}sticky create [#channel]\` - Open the editor in this channel, or mention another channel`,
            `\`${prefix}sticky list\` - List every sticky`,
            `\`${prefix}sticky view <number>\` - View a sticky's details and preview`,
            `\`${prefix}sticky edit <number>\` - Edit the message, embed fields, or Rune script`,
            `\`${prefix}sticky type <number> content|embed|script\` - Change the sticky type and start a fresh editor`,
            `\`${prefix}sticky move <number> #channel\` - Move a sticky to another channel`,
            `\`${prefix}sticky delay <number> <seconds>\` - Set how long to wait before reposting (1-60 seconds)`,
            `\`${prefix}sticky mentions <number> none|users|roles|everyone\` - Set who the sticky is allowed to mention`,
            `\`${prefix}sticky toggle <number>\` - Enable or disable a sticky`,
            `\`${prefix}sticky refresh <number>\` - Delete and repost the sticky now`,
            `\`${prefix}sticky delete <number>\` - Delete a sticky`,
            `\`${prefix}sticky stop\` - Cancel the editor you have open`,
            "",
            `**Rune scripts**`,
            "Message and embed fields support placeholders like `{space}`, `{members}`, `{user}`, `{username}`, `{channel}`, and `{count}`. You can also use Rune, for example `say(\"Welcome to \" + $guild.name)`. Script stickies can use `say()`, `embed()`, and the full Rune language. Sticky messages do not ping anyone by default; use `sticky mentions` to allow user, role, or everyone mentions.",
            "Rune guide: [Rune Guide](https://functious.vercel.app/guides/rune)",
            "",
            `**Example**`,
            "```rune",
            'say("Welcome to " + $guild.name)',
            'say(embed().title("Rules").description("Be kind and have fun.").color("blurple"))',
            "```",
            "",
            applyVars("Maximum: {max} stickies per space.", { max: MAX_STICKIES }),
          ].join("\n")
        )
        .addFields(dashboardHelpField(client, db, message.spaceId, "stickies"));

      return message.reply({ embeds: [embed] });
    }

    if (sub === "stop") {
      return cancelStickySession(client, message, db);
    }

    if (sub === "create" || sub === "add") {
      if (client.stickyCollector.has(message.author.id)) {
        return replyError("activeEditor", { prefix });
      }
      if (list.length >= MAX_STICKIES) {
        return replyError("maxReached", { max: MAX_STICKIES });
      }

      const channel = await getChannel(args[1]);
      if (!channel) return replyError("invalidChannel");

      const existingIndex = list.findIndex(
        (sticky) => sticky.channelId === channel.id
      );
      if (existingIndex !== -1) {
        return replyError("alreadyChannel", {
          channel: `<#${channel.id}>`,
          prefix,
          number: existingIndex + 1,
        });
      }

      if (!(await canPost(channel))) {
        return replyError("noPerms", { channel: `<#${channel.id}>` });
      }

      return startStickyEditor(client, message, db, {
        targetChannelId: channel.id,
      });
    }

    if (sub === "list") {
      if (list.length === 0) {
        return replyError("noStickies", { prefix });
      }

      const pages = new Paginator({
        timeout: 300000,
        user: message.author.id,
        client,
      });

      for (let index = 0; index < list.length; index += 5) {
        const chunk = list
          .slice(index, index + 5)
          .map((sticky, offset) =>
            applyVars("**#{number}** - {status} - {type}\n{channel}\nRepost delay: {delay}s · Mentions: {mentions}\n> {preview}", {
              number: index + offset + 1,
              status: sticky.enabled ? "🟢 Enabled" : "🔴 Disabled",
              type: typeLabel(client, db, sticky.type),
              channel: `<#${sticky.channelId}>`,
              delay: String(((sticky.repostDelayMs ?? 2500) / 1000).toFixed(1)).replace(/\.0$/, ""),
              mentions: mentionLabel(sticky.mentionPolicy),
              preview: stickyPreview(sticky),
            })
          )
          .join("\n\n");

        pages.add(
          new EmbedBuilder()
            .setColor(db.theme)
            .setTitle("Sticky Messages")
            .setDescription(chunk)
        );
      }

      return pages.start(message.room);
    }

    if (sub === "view" && !args[1]) {
      if (list.length === 0) {
        return replyError("noStickies", { prefix });
      }

      const pages = new Paginator({
        timeout: 300000,
        user: message.author.id,
        client,
      });

      for (let index = 0; index < list.length; index += 5) {
        const chunk = list
          .slice(index, index + 5)
          .map((sticky, offset) =>
            applyVars("**#{number}** - {status} - {type}\n{channel}\nRepost delay: {delay}s · Mentions: {mentions}\n> {preview}", {
              number: index + offset + 1,
              status: sticky.enabled ? "🟢 Enabled" : "🔴 Disabled",
              type: typeLabel(client, db, sticky.type),
              channel: `<#${sticky.channelId}>`,
              delay: String(((sticky.repostDelayMs ?? 2500) / 1000).toFixed(1)).replace(/\.0$/, ""),
              mentions: mentionLabel(sticky.mentionPolicy),
              preview: stickyPreview(sticky),
            })
          )
          .join("\n\n");

        pages.add(
          new EmbedBuilder()
            .setColor(db.theme)
            .setTitle("Sticky Messages")
            .setDescription(chunk)
        );
      }

      return pages.start(message.room);
    }

    const indexSubcommands = new Set([
      "view",
      "edit",
      "type",
      "move",
      "channel",
      "delay",
      "mentions",
      "mention",
      "toggle",
      "enable",
      "disable",
      "refresh",
      "post",
      "repost",
      "delete",
      "remove",
    ]);

    if (!indexSubcommands.has(sub)) {
      return replyError("unknownSub", { prefix });
    }

    const index = getIndex();

    if (index === -1) {
      if (list.length === 0) return replyError("noStickies", { prefix });
      return replyError("invalidNumber", { max: list.length });
    }

    const sticky = list[index];

    if (sub === "view") {
      const targetChannel =
        (await getChannel(`<#${sticky.channelId}>`)) ?? message.room;
      const preview = renderStickyPayload(
        message.space,
        targetChannel,
        sticky,
        message,
        db.theme
      );

      const info = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(applyVars("Sticky Message #{number}", { number: index + 1 }))
        .setDescription(
          applyVars("Channel: {channel}\nType: {type}\nStatus: {status}\nCreated by: {user}\nCreated: {created}\nPosts: {count}\nRepost delay: {delay}s\nMentions: {mentions}", {
            channel: `<#${sticky.channelId}>`,
            type: typeLabel(client, db, sticky.type),
            status: sticky.enabled ? "🟢 Enabled" : "🔴 Disabled",
            user: `<@${sticky.createdBy}>`,
            created: `<t:${Math.floor((sticky.createdAt || Date.now()) / 1000)}:f>`,
            count: sticky.sendCount || 0,
            delay: String(((sticky.repostDelayMs ?? 2500) / 1000).toFixed(1)).replace(/\.0$/, ""),
            mentions: mentionLabel(sticky.mentionPolicy),
          })
        );

      if (sticky.type === "script") {
        info.addFields({
          name: "Rune scripts",
          value: "Rune guide: [Rune Guide](https://functious.vercel.app/guides/rune)",
        });
      }

      if (preview.error) {
        info.addFields({
          name: "Script Error",
          value: `\`\`\`\n${String(
            preview.error.message ?? "Unknown error"
          ).slice(0, 900)}\n\`\`\``,
        });
      }

      const embeds = [info, ...(preview.payload?.embeds ?? []).slice(0, 9)];
      const payload = {
        embeds,      };
      if (preview.payload?.content) payload.content = preview.payload.content;

      return message.reply(payload);
    }

    if (sub === "edit") {
      if (client.stickyCollector.has(message.author.id)) {
        return replyError("activeEditor", { prefix });
      }

      return startStickyEditor(client, message, db, {
        targetChannelId: sticky.channelId,
        editingId: sticky.id,
        number: index + 1,
      });
    }

    if (sub === "type") {
      const type = normalizeType(args[2]);
      if (!type) {
        return replyError("invalidType", {
          types: "content, embed, script",
        });
      }
      if (sticky.type === type) {
        return replyError("typeAlready", {
          type: typeLabel(client, db, type),
        });
      }
      if (client.stickyCollector.has(message.author.id)) {
        return replyError("activeEditor", { prefix });
      }

      return startStickyTypeChange(
        client,
        message,
        db,
        sticky,
        type,
        index + 1
      );
    }

    if (sub === "delay") {
      const seconds = Number(args[2]);
      if (
        !Number.isFinite(seconds) ||
        seconds * 1000 < MIN_STICKY_DELAY ||
        seconds * 1000 > MAX_STICKY_DELAY
      ) {
        return replyError("invalidDelay", {
          min: MIN_STICKY_DELAY / 1000,
          max: MAX_STICKY_DELAY / 1000,
        });
      }

      const updated = list.map((entry) =>
        entry.id === sticky.id
          ? {
              ...entry,
              repostDelayMs: Math.round(seconds * 1000),
              updatedAt: Date.now(),
            }
          : entry
      );

      await client.database.updateGuild(message.spaceId, { stickies: updated });
      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: { stickies: updated },
      });

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(db.theme)
            .setDescription(
              applyVars("Sticky message #{number} will now repost after {seconds} seconds.", {
                number: index + 1,
                seconds: Number(seconds.toFixed(2)),
              })
            ),
        ],
      });
    }

    if (sub === "mentions" || sub === "mention") {
      const value = String(args[2] ?? "").toLowerCase();
      if (!STICKY_MENTION_POLICIES.includes(value)) {
        return replyError("invalidMentions");
      }

      const mentionPolicy = normalizeMentionPolicy(value);
      const updated = list.map((entry) =>
        entry.id === sticky.id
          ? { ...entry, mentionPolicy, updatedAt: Date.now() }
          : entry
      );

      await client.database.updateGuild(message.spaceId, { stickies: updated });
      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: { stickies: updated },
      });

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(db.theme)
            .setDescription(
              applyVars("Sticky message #{number} can now mention: {mentions}.", {
                number: index + 1,
                mentions: mentionLabel(mentionPolicy),
              })
            ),
        ],
      });
    }

    if (sub === "move" || sub === "channel") {
      if (!args[2]) {
        return replyError("usageMove", { prefix });
      }

      const channel = await getChannel(args[2]);
      if (!channel) return replyError("invalidChannel");

      if (
        list.some(
          (entry) =>
            entry.id !== sticky.id && entry.channelId === channel.id
        )
      ) {
        return replyError("channelInUse", { channel: `<#${channel.id}>` });
      }

      if (!(await canPost(channel))) {
        return replyError("noPerms", { channel: `<#${channel.id}>` });
      }

      await deleteStickyMessage(client, message.spaceId, sticky);
      clearStickyTimer(sticky.channelId);

      const updated = list.map((entry) =>
        entry.id === sticky.id
          ? {
              ...entry,
              channelId: channel.id,
              stickyMessageId: null,
              updatedAt: Date.now(),
            }
          : entry
      );

      await client.database.updateGuild(message.spaceId, { stickies: updated });
      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: { stickies: updated },
      });

      const result =
        sticky.enabled === false
          ? { ok: true }
          : await refreshSticky(client, message.spaceId, sticky.id);
      if (!result.ok) {
        return replyError("saveFailed", { channel: `<#${channel.id}>` });
      }

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(db.theme)
            .setDescription(
              applyVars("Sticky message #{number} moved to {channel}.", {
                number: index + 1,
                channel: `<#${channel.id}>`,
              })
            ),
        ],
      });
    }

    if (sub === "toggle" || sub === "enable" || sub === "disable") {
      const enabled =
        sub === "enable"
          ? true
          : sub === "disable"
            ? false
            : !sticky.enabled;

      if (!enabled) {
        await deleteStickyMessage(client, message.spaceId, sticky);
        clearStickyTimer(sticky.channelId);
      }

      const updated = list.map((entry) =>
        entry.id === sticky.id
          ? {
              ...entry,
              enabled,
              stickyMessageId: enabled ? entry.stickyMessageId : null,
              updatedAt: Date.now(),
            }
          : entry
      );

      await client.database.updateGuild(message.spaceId, { stickies: updated });
      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: { stickies: updated },
      });

      if (enabled) {
        const result = await refreshSticky(client, message.spaceId, sticky.id);
        if (!result.ok) {
          return replyError("saveFailed", {
            channel: `<#${sticky.channelId}>`,
          });
        }
      }

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(db.theme)
            .setDescription(
              applyVars(enabled ? "Sticky message #{number} enabled and posted in {channel}." : "Sticky message #{number} disabled and its posted message was removed.", {
                number: index + 1,
                channel: `<#${sticky.channelId}>`,
              })
            ),
        ],
      });
    }

    if (sub === "refresh" || sub === "post" || sub === "repost") {
      if (sticky.enabled === false) {
        return replyError("disabledSticky", { prefix });
      }

      const result = await refreshSticky(client, message.spaceId, sticky.id);
      if (!result.ok) {
        return replyError("saveFailed", {
          channel: `<#${sticky.channelId}>`,
        });
      }

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(db.theme)
            .setDescription(
              applyVars("Sticky message #{number} reposted in {channel}.", {
                number: index + 1,
                channel: `<#${sticky.channelId}>`,
              })
            ),
        ],
      });
    }

    if (sub === "delete" || sub === "remove") {
      const check = client.config.emojis.check;
      const cross = client.config.emojis.cross;

      const confirm = await message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(db.theme)
            .setDescription(
              applyVars("Delete sticky message #{number} in {channel}?", {
                number: index + 1,
                channel: `<#${sticky.channelId}>`,
              })
            ),
        ],
      });

      await confirm.react(check).catch(() => {});
      await confirm.react(cross).catch(() => {});

      const filter = (reaction, user) =>
        user.id === message.author.id &&
        [check, cross].includes(reaction.emoji?.name);

      const collector = confirm.createReactionCollector({
        filter,
        time: 30000,
      });

      collector.on("collect", async (reaction) => {
        collector.stop();
        await clearReactions(confirm).catch(() => {});

        if (reaction.emoji?.name !== check) {
          await confirm
            .edit({
              embeds: [
                new EmbedBuilder()
                  .setColor(db.theme)
                  .setDescription("Cancelled."),
              ],
            })
            .catch(() => {});
          return;
        }

        await deleteStickyMessage(client, message.spaceId, sticky);
        clearStickyTimer(sticky.channelId);

        const updated = list.filter((entry) => entry.id !== sticky.id);
        await client.database.updateGuild(message.spaceId, {
          stickies: updated,
        });
        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { stickies: updated },
        });

        await confirm
          .edit({
            embeds: [
              new EmbedBuilder()
                .setColor(db.theme)
                .setDescription(applyVars("Sticky message #{number} deleted.", { number: index + 1 })),
            ],
          })
          .catch(() => {});
      });

      collector.on("end", (_, reason) => {
        if (reason === "time") clearReactions(confirm).catch(() => {});
      });

      return;
    }

    return replyError("unknownSub", { prefix });
  },
};
