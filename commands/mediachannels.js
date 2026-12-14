import getRoom from '../functions/getRoom.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder, PermissionFlagsBits } from '@strafechat/strafe.js';
import * as __req1 from '../api/trackSettings.js';
const {trackGuildUpdates} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from '../functions/dashboardHelp.js';

const {dashboardHelpText} = { ...(__req2.default ?? {}), ...__req2 };
import { UPVOTE, DOWNVOTE, URL_REGEX, IMAGE_EXTS, VIDEO_EXTS } from '../functions/mediaShared.js';
import { refreshMediaSticky, removeMediaSticky } from '../functions/mediaSticky.js';
import stickyMessages from '../functions/stickyMessages.js';
const { MAX_STICKIES } = stickyMessages;


export default {
  config: {
    name: "mediachannels",
    usage: "help",
    cooldown: 3000,
    available: true,
    permissions: {
      name: "Manage Guild",
      bitField: PermissionFlagsBits.ManageSpace,
    },
    aliases: ["mediachannel", "mc", "mediachan"],
  },

  UPVOTE,
  DOWNVOTE,
  URL_REGEX,
  IMAGE_EXTS,
  VIDEO_EXTS,

  run: async (client, message, args, db) => {
    const sub = args[0]?.toLowerCase();

    function embed(desc, color = db.theme) {
      return new EmbedBuilder().setColor(color).setDescription(desc);
    }

    function err(desc) {
      return message.reply({ embeds: [embed(desc, "#FF0000")] });
    }

    const helpText = [
      `**Restrict channels to only allow media or links.**\n`,
      `**Add a channel**`,
      `\`${db.prefix}mc add #channel [Options]\``,
      `\`--thread\` Create a thread on every accepted post`,
      `\`--desc\` Allows text on your message`,
      `**Attachment options** (defaults to \`--attachments\`):`,
      `\`--attachments\` Allow any attachment (images, videos, files)`,
      `\`--images\` Allow image files only (png, jpg, gif, webp, …)`,
      `\`--videos\` Allow video files only (mp4, mov, webm, …)`,
      `\`--files\` Allow non-media file attachments (zip, pdf, txt, …)`,
      `\`--links\` Allow bare URLs / link-only messages\n`,
      `**Rating options:**`,
      `\`--rating\` Adds ⬆️/⬇️ reactions to every media message`,
      `\`--delete <number>\` Auto-delete if net downvotes reach this threshold (requires \`--rating\`)\n`,
      `**Sticky options:**`,
      `\`--sticky\` Post a reminder message after each new post`,
      `\`--stickytext <text>\` Custom text for the sticky message\n`,
      `**Remove a channel**`,
      `\`${db.prefix}mc remove <#channel>\`\n`,
      `**Edit a channel**`,
      `\`${db.prefix}mc edit <#channel> [same options as add]\`\n`,
      `**List channels**`,
      `\`${db.prefix}mc list\``,
      "",
      dashboardHelpText(client, db, message.spaceId, "media-channels"),
    ].join("\n");

    if (!sub || sub === "help") {
      return message.reply({ embeds: [new EmbedBuilder().setColor(db.theme).setTitle("Media Channels").setDescription(helpText)] });
    }

    if (sub === "list") {
      const list = db.mediaChannels ?? [];
      if (list.length === 0) {
        return message.reply({ embeds: [embed("No media-only channels configured.")] });
      }
      const lines = list.map((mc) => {
        const flags = [
          mc.allowAttachments && "attachments",
          mc.allowImages && "images",
          mc.allowVideos && "videos",
          mc.allowFiles && "files",
          mc.allowLinks && "links",
          mc.rating && `rating${mc.deleteThreshold > 0 ? ` (delete at -${mc.deleteThreshold})` : ""}`,
          mc.sticky && "sticky",
          mc.threads && "threads",
          mc.desc && "desc",
        ].filter(Boolean).join(", ");
        return `<#${mc.channelId}> - ${flags || "attachments only"}`;
      });
      return message.reply({ embeds: [embed(`**Media-only channels:**\n${lines.join("\n")}`)] });
    }

    if (sub === "add" || sub === "edit") {
      const chanMention = args[1];
      if (!chanMention) return err(`Please mention a channel: \`${db.prefix}mc ${sub} <#channel>\``);

      const channelId = chanMention.replace(/[<#>]/g, "");
      const channel = await getRoom(client, channelId).catch(() => null);
      if (!channel || channel.type !== 3) return err("Please mention a valid text channel.");

      const rest = args.slice(2);

      const allowLinks = rest.includes("--links");
      const allowImages = rest.includes("--images");
      const allowVideos = rest.includes("--videos");
      const allowFiles = rest.includes("--files");
      const anySpecific = allowImages || allowVideos || allowFiles || allowLinks;
      const allowAttachments = rest.includes("--attachments") || !anySpecific;

      const rating = rest.includes("--rating");
      const deleteIdx = rest.indexOf("--delete");
      const deleteThreshold = deleteIdx !== -1 ? (parseInt(rest[deleteIdx + 1]) || 0) : 0;

      const sticky = rest.includes("--sticky");
      const stickyTextIdx = rest.indexOf("--stickytext");
      const stickyText = stickyTextIdx !== -1 ? rest.slice(stickyTextIdx + 1).join(" ") || null : null;

      const threads = rest.includes("--threads") || rest.includes("--thread");
      const desc = rest.includes("--desc");

      const existing = (db.mediaChannels ?? []).find((mc) => mc.channelId === channelId);
      if (sub === "add" && existing) return err(`<#${channelId}> is already a media-only channel. Use \`${db.prefix}mc edit <#${channelId}>\` to change settings.`);
      if (sub === "edit" && !existing) return err(`<#${channelId}> is not a media-only channel. Use \`${db.prefix}mc add <#${channelId}>\` first.`);

      const entry = {
        channelId,
        allowAttachments,
        allowImages,
        allowVideos,
        allowFiles,
        allowLinks,
        rating,
        deleteThreshold: rating ? deleteThreshold : 0,
        sticky,
        stickyText,
        threads,
        desc,
        stickyMessageId: existing?.stickyMessageId ?? null,
      };

      let updatedList;
      if (sub === "add") {
        updatedList = [...(db.mediaChannels ?? []), entry];
      } else {
        updatedList = (db.mediaChannels ?? []).map((mc) => mc.channelId === channelId ? entry : mc);
      }

      await client.database.updateGuild(message.spaceId, { mediaChannels: updatedList });
      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: { mediaChannels: updatedList },
      });

      const flags = [
        allowAttachments && "attachments",
        allowImages && "images",
        allowVideos && "videos",
        allowFiles && "files",
        allowLinks && "links",
        rating && `rating${deleteThreshold > 0 ? ` (auto-delete at -${deleteThreshold})` : ""}`,
        sticky && "sticky",
        threads && "threads",
        desc && "desc",
      ].filter(Boolean).join(", ");

      let stickyWarning = null;
      if (sticky) {
        const result = await refreshMediaSticky(
          client,
          message.spaceId,
          entry,
          message.author.id
        );

        if (result.ok === false) {
          stickyWarning =
            result.error === "max"
              ? `This space already has ${MAX_STICKIES} sticky messages. Delete one before creating another.`
              : `The sticky was saved, but I could not post it in <#${channelId}>. Check my permissions.`;
        }
      } else if (existing?.sticky) {
        await removeMediaSticky(client, message.spaceId, existing);
      }

      const warning = stickyWarning ? `\n\n⚠️ ${stickyWarning}` : "";

      return message.reply({ embeds: [embed(`${sub === "add" ? "Added" : "Updated"} <#${channelId}> as a media-only channel.\n**Allowed:** ${flags || "attachments only"}${warning}`)] });
    }

    if (sub === "remove") {
      const chanMention = args[1];
      if (!chanMention) return err(`Please mention a channel: \`${db.prefix}mc remove <#channel>\``);

      const channelId = chanMention.replace(/[<#>]/g, "");
      const existing = (db.mediaChannels ?? []).find((mc) => mc.channelId === channelId);
      if (!existing) return err(`<#${channelId}> is not a media-only channel. Use \`${db.prefix}mc add <#${channelId}>\` first.`);

      const updatedList = (db.mediaChannels ?? []).filter((mc) => mc.channelId !== channelId);

      await client.database.updateGuild(message.spaceId, { mediaChannels: updatedList });
      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: { mediaChannels: updatedList },
      });

      await removeMediaSticky(client, message.spaceId, existing);

      return message.reply({ embeds: [embed(`Removed <#${channelId}> from media-only channels.`)] });
    }

    return err(`Unknown subcommand. Use \`${db.prefix}mc help\` for usage.`);
  },
};
