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
import * as __req2 from '../api/trackSettings.js';
const {trackGuildUpdates} = { ...(__req2.default ?? {}), ...__req2 };
import * as __req3 from './stickyMessages.js';

import { applyVars } from './text.js';
const MESSAGES = {
  "Commands.sticky.activeEditor": "You already have a sticky editor open. Finish it or use `{prefix}sticky stop`.",
  "Commands.sticky.alreadyChannel": "There is already a sticky in {channel}. Use `{prefix}sticky edit {number}` to change it.",
  "Commands.sticky.cancelled": "Sticky editor cancelled.",
  "Commands.sticky.channelInUse": "There is already a sticky in {channel}.",
  "Commands.sticky.contentEmpty": "The message cannot be empty.",
  "Commands.sticky.contentPrompt": "Send the message you want posted in {channel}.\n\nPlaceholders like `{space}` and `{members}` are supported, as is Rune such as `say(\"Hello \" + $user.username)`.\n\nSend `cancel` to abort.",
  "Commands.sticky.contentTooLong": "The message must be {max} characters or fewer.",
  "Commands.sticky.createDesc": "Channel: {channel}\n\nChoose what to post:\n1️⃣ Message\n2️⃣ Embed\n3️⃣ Rune script\n\nReact with ❌ to cancel.",
  "Commands.sticky.createTitle": "Create Sticky Message",
  "Commands.sticky.currentContent": "Current content",
  "Commands.sticky.delaySet": "Sticky message #{number} will now repost after {seconds} seconds.",
  "Commands.sticky.deleteCancelled": "Cancelled.",
  "Commands.sticky.deleteConfirm": "Delete sticky message #{number} in {channel}?",
  "Commands.sticky.deleted": "Sticky message #{number} deleted.",
  "Commands.sticky.description": "Create and manage customizable sticky messages.",
  "Commands.sticky.disabled": "🔴 Disabled",
  "Commands.sticky.disabledSticky": "This sticky is disabled. Enable it with `{prefix}sticky enable <number>` first.",
  "Commands.sticky.editContent": "Editing the message for {channel}.\n\nSend the new message. Placeholders like `{space}` and `{members}` are supported, as is Rune such as `say(\"Hello \" + $user.username)`.\n\nSend `cancel` to abort.",
  "Commands.sticky.editScript": "Editing the Rune script for {channel}.\n\nSend the new script. You can paste a full code block.\n\nSend `cancel` to abort.",
  "Commands.sticky.editTitle": "Sticky Message #{number}",
  "Commands.sticky.embedDone": "All embed fields are set. Send `done` to save, or use a shortcut like `{title:...}` to change a field.",
  "Commands.sticky.embedEmpty": "An embed needs at least a title, description, footer, author, image, or thumbnail.",
  "Commands.sticky.embedStage": "**Embed editor - {stage} ({current}/{total})**\nCurrent: {value}\n\nSend the new value, `skip` to keep it, `done` to save, or `cancel` to abort. Send `none` to clear a field.\n\nShortcuts: `{title:...}`, `{desc:...}`, `{color:#hex}`, `{footer:...}`, `{footer_icon:URL}`, `{image:URL}`, `{thumb:URL}`, `{author:...}`, `{author_icon:URL}`, `{author_url:URL}`, `{url:URL}`, `{timestamp:yes}`",
  "Commands.sticky.enabled": "🟢 Enabled",
  "Commands.sticky.helpCreate": "Creating",
  "Commands.sticky.helpCreateDesc": "Open the editor in this channel, or mention another channel",
  "Commands.sticky.helpDelayDesc": "Set how long to wait before reposting (1-60 seconds)",
  "Commands.sticky.helpDeleteDesc": "Delete a sticky",
  "Commands.sticky.helpEditDesc": "Edit the message, embed fields, or Rune script",
  "Commands.sticky.helpExample": "Example",
  "Commands.sticky.helpIntro": "Sticky messages stay at the bottom of a channel. When someone posts, the old sticky is removed and a fresh one is posted. Each space can have up to {max}, with one per channel.",
  "Commands.sticky.helpLimit": "Maximum: {max} stickies per space.",
  "Commands.sticky.helpListDesc": "List every sticky",
  "Commands.sticky.helpMentionsDesc": "Set who the sticky is allowed to mention",
  "Commands.sticky.helpMoveDesc": "Move a sticky to another channel",
  "Commands.sticky.helpRefreshDesc": "Delete and repost the sticky now",
  "Commands.sticky.helpRune": "Rune scripts",
  "Commands.sticky.helpRuneDesc": "Message and embed fields support placeholders like `{space}`, `{members}`, `{user}`, `{username}`, `{channel}`, and `{count}`. You can also use Rune, for example `say(\"Welcome to \" + $guild.name)`. Script stickies can use `say()`, `embed()`, and the full Rune language. Sticky messages do not ping anyone by default; use `sticky mentions` to allow user, role, or everyone mentions.",
  "Commands.sticky.helpStopDesc": "Cancel the editor you have open",
  "Commands.sticky.helpTitle": "Sticky Messages",
  "Commands.sticky.helpToggleDesc": "Enable or disable a sticky",
  "Commands.sticky.helpTypeDesc": "Change the sticky type and start a fresh editor",
  "Commands.sticky.helpViewDesc": "View a sticky's details and preview",
  "Commands.sticky.invalidChannel": "Please mention a valid text channel in this space.",
  "Commands.sticky.invalidColor": "That is not a valid color. Try `#FF4500`, `red`, or `rgb(255, 69, 0)`.",
  "Commands.sticky.invalidDelay": "Choose a delay between {min} and {max} seconds.",
  "Commands.sticky.invalidMentions": "Choose `none`, `users`, `roles`, or `everyone`.",
  "Commands.sticky.invalidNumber": "Please provide a number between 1 and {max}.",
  "Commands.sticky.invalidType": "Invalid type. Use `{types}`.",
  "Commands.sticky.invalidUrl": "That is not a valid http(s) URL.",
  "Commands.sticky.listItem": "**#{number}** - {status} - {type}\n{channel}\nRepost delay: {delay}s · Mentions: {mentions}\n> {preview}",
  "Commands.sticky.listTitle": "Sticky Messages",
  "Commands.sticky.maxReached": "This space already has {max} sticky messages. Delete one before creating another.",
  "Commands.sticky.mentionEveryone": "everyone",
  "Commands.sticky.mentionNone": "no mentions",
  "Commands.sticky.mentionRoles": "roles",
  "Commands.sticky.mentionUsers": "users",
  "Commands.sticky.mentionsSet": "Sticky message #{number} can now mention: {mentions}.",
  "Commands.sticky.moved": "Sticky message #{number} moved to {channel}.",
  "Commands.sticky.noPerms": "I need `View Channel`, `Send Messages`, and `Manage Messages` in {channel}.",
  "Commands.sticky.noStickies": "No sticky messages are set up. Use `{prefix}sticky create` to make one.",
  "Commands.sticky.notFound": "That sticky message no longer exists. Use `{prefix}sticky list`.",
  "Commands.sticky.refreshed": "Sticky message #{number} reposted in {channel}.",
  "Commands.sticky.runeGuide": "Rune guide: [Rune Guide](https://functious.vercel.app/guides/rune)",
  "Commands.sticky.saveFailed": "The sticky was saved, but I could not post it in {channel}. Check my permissions.",
  "Commands.sticky.saved": "Sticky message #{number} saved and posted in {channel}.",
  "Commands.sticky.savedDisabled": "Sticky message #{number} updated. It is disabled, so it was not posted.",
  "Commands.sticky.savedEdit": "Sticky message #{number} updated and reposted in {channel}.",
  "Commands.sticky.scriptEmpty": "The script cannot be empty.",
  "Commands.sticky.scriptError": "Script Error",
  "Commands.sticky.scriptPrompt": "Send the Rune script for {channel}.\n\nUse `say(\"text\")` and `embed()` to build the sticky. You can paste a full code block.\n\nSend `cancel` to abort.",
  "Commands.sticky.scriptTooLong": "The script must be {max} characters or fewer.",
  "Commands.sticky.stageAuthor": "Author name",
  "Commands.sticky.stageAuthorIcon": "Author icon URL",
  "Commands.sticky.stageAuthorUrl": "Author link URL",
  "Commands.sticky.stageColor": "Color",
  "Commands.sticky.stageDescription": "Description",
  "Commands.sticky.stageFooter": "Footer text",
  "Commands.sticky.stageFooterIcon": "Footer icon URL",
  "Commands.sticky.stageImage": "Image URL",
  "Commands.sticky.stageThumbnail": "Thumbnail URL",
  "Commands.sticky.stageTimestamp": "Timestamp (yes/no)",
  "Commands.sticky.stageTitle": "Title",
  "Commands.sticky.stageUrl": "Title link URL",
  "Commands.sticky.stopNoSession": "You do not have a sticky editor open.",
  "Commands.sticky.timeout": "Sticky editor timed out.",
  "Commands.sticky.toggledOff": "Sticky message #{number} disabled and its posted message was removed.",
  "Commands.sticky.toggledOn": "Sticky message #{number} enabled and posted in {channel}.",
  "Commands.sticky.typeAlready": "This sticky is already a {type}. Use `{prefix}sticky edit` to edit it.",
  "Commands.sticky.typeContent": "Message",
  "Commands.sticky.typeEmbed": "Embed",
  "Commands.sticky.typeScript": "Rune Script",
  "Commands.sticky.unknownSub": "Unknown subcommand. Use `{prefix}sticky help`.",
  "Commands.sticky.usageMove": "Usage: `{prefix}sticky move <number> #channel`",
  "Commands.sticky.viewInfo": "Channel: {channel}\nType: {type}\nStatus: {status}\nCreated by: {user}\nCreated: {created}\nPosts: {count}\nRepost delay: {delay}s\nMentions: {mentions}",
  "Commands.sticky.viewTitle": "Sticky Message #{number}",
};
function __text(key, vars = {}) {
  return applyVars(MESSAGES[key] ?? key, vars);
}
const {MAX_STICKIES, STICKY_DELAY, isValidHttpUrl, hasEmbedContent, buildStickyContext, renderStickyPayload, refreshSticky,} = { ...(__req3.default ?? {}), ...__req3 };
const SESSION_TIMEOUT = 10 * 60 * 1000;
const MAX_CONTENT = 2000;
const MAX_SCRIPT = 12000;

const EMBED_STAGES = [
  {
    key: "title",
    labelKey: "stageTitle",
    get: (data) => data.title,
    set: (data, value) => {
      data.title = value.slice(0, 256);
    },
    clear: (data) => {
      delete data.title;
    },
  },
  {
    key: "description",
    labelKey: "stageDescription",
    get: (data) => data.description,
    set: (data, value) => {
      data.description = value.slice(0, 4096);
    },
    clear: (data) => {
      delete data.description;
    },
  },
  {
    key: "color",
    labelKey: "stageColor",
    get: (data) => data.color,
    set: (data, value) => {
      data.color = value;
    },
    clear: (data) => {
      delete data.color;
    },
  },
  {
    key: "footer_text",
    labelKey: "stageFooter",
    get: (data) => data.footer?.text,
    set: (data, value) => {
      data.footer = data.footer || {};
      data.footer.text = value.slice(0, 2048);
    },
    clear: (data) => {
      if (data.footer) delete data.footer.text;
    },
  },
  {
    key: "footer_icon",
    labelKey: "stageFooterIcon",
    get: (data) => data.footer?.iconURL,
    set: (data, value) => {
      data.footer = data.footer || {};
      data.footer.iconURL = value;
    },
    clear: (data) => {
      if (data.footer) delete data.footer.iconURL;
    },
  },
  {
    key: "image",
    labelKey: "stageImage",
    get: (data) => data.image,
    set: (data, value) => {
      data.image = value;
    },
    clear: (data) => {
      delete data.image;
    },
  },
  {
    key: "thumbnail",
    labelKey: "stageThumbnail",
    get: (data) => data.thumbnail,
    set: (data, value) => {
      data.thumbnail = value;
    },
    clear: (data) => {
      delete data.thumbnail;
    },
  },
  {
    key: "author_name",
    labelKey: "stageAuthor",
    get: (data) => data.author?.name,
    set: (data, value) => {
      data.author = data.author || {};
      data.author.name = value.slice(0, 256);
    },
    clear: (data) => {
      if (data.author) delete data.author.name;
    },
  },
  {
    key: "author_icon",
    labelKey: "stageAuthorIcon",
    get: (data) => data.author?.iconURL,
    set: (data, value) => {
      data.author = data.author || {};
      data.author.iconURL = value;
    },
    clear: (data) => {
      if (data.author) delete data.author.iconURL;
    },
  },
  {
    key: "author_url",
    labelKey: "stageAuthorUrl",
    get: (data) => data.author?.url,
    set: (data, value) => {
      data.author = data.author || {};
      data.author.url = value;
    },
    clear: (data) => {
      if (data.author) delete data.author.url;
    },
  },
  {
    key: "url",
    labelKey: "stageUrl",
    get: (data) => data.url,
    set: (data, value) => {
      data.url = value;
    },
    clear: (data) => {
      delete data.url;
    },
  },
  {
    key: "timestamp",
    labelKey: "stageTimestamp",
    get: (data) => data.useTimestamp === true,
    set: (data, value) => {
      data.useTimestamp = value;
    },
    clear: (data) => {
      delete data.useTimestamp;
    },
  },
];

const SHORTCUTS = {
  title: "title",
  t: "title",
  desc: "description",
  description: "description",
  d: "description",
  color: "color",
  c: "color",
  footer: "footer_text",
  f: "footer_text",
  footer_icon: "footer_icon",
  ficon: "footer_icon",
  footericon: "footer_icon",
  image: "image",
  img: "image",
  i: "image",
  thumbnail: "thumbnail",
  thumb: "thumbnail",
  author: "author_name",
  a: "author_name",
  author_icon: "author_icon",
  aicon: "author_icon",
  authoricon: "author_icon",
  author_url: "author_url",
  aurl: "author_url",
  authorurl: "author_url",
  url: "url",
  link: "url",
  timestamp: "timestamp",
  time: "timestamp",
};

function t(client, session, key, vars) {
  return __text(`Commands.sticky.${key}`, vars);
}

function armTimeout(client, session) {
  clearTimeout(session.timeout);
  session.timeout = setTimeout(() => {
    endSession(client, session, "timeout").catch(() => {});
  }, SESSION_TIMEOUT);
  if (session.timeout.unref) session.timeout.unref();
}

async function showSessionPayload(client, session, payload) {
  try {
    const channel = await getRoom(client, session.channelId);
    if (!channel) return null;

    if (session.botMessageId) {
      const message = await channel.messages
        .fetch(session.botMessageId)
        .catch(() => null);
      if (message) {
        await message.edit({
          ...payload,
          content: payload.content ?? null,
          embeds: payload.embeds ?? [],
        });
        return message;
      }
    }

    const sent = await channel.send(payload);
    session.botMessageId = sent.id;
    return sent;
  } catch {
    return null;
  }
}

async function showSessionEmbed(client, session, embeds) {
  return showSessionPayload(client, session, { embeds });
}

async function endSession(client, session, reason) {
  clearTimeout(session.timeout);

  const current = client.stickyCollector.get(session.userId);
  if (current === session) client.stickyCollector.delete(session.userId);

  const key = reason === "timeout" ? "timeout" : "cancelled";
  const embed = new EmbedBuilder()
    .setColor(reason === "timeout" ? "#FF0000" : session.theme)
    .setDescription(t(client, session, key));

  await showSessionEmbed(client, session, [embed]);
}

async function sendError(client, session, key, vars) {
  try {
    const channel = await getRoom(client, session.channelId);
    if (!channel) return;

    const message = await channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor("#FF0000")
          .setDescription(t(client, session, key, vars)),
      ],
    });

    if (message) {
      setTimeout(() => message.delete().catch(() => {}), 8000);
    }
  } catch {}
}

async function sendScriptError(client, session, error, code) {
  try {
    const channel = await getRoom(client, session.channelId);
    if (!channel) return;

    const location =
      error?.line != null
        ? ` (line ${error.line}${error.col != null ? `:${error.col}` : ""})`
        : "";
    let description = `\`\`\`\n${error?.name ?? "Error"}: ${error?.message ?? "Unknown error"}${location}\n\`\`\``;

    if (code && error?.line != null) {
      const line = String(code).split("\n")[error.line - 1] ?? "";
      description += `\n\`\`\`fluxer\n${line}\n\`\`\``;
    }

    description += `\n\n${t(client, session, "runeGuide")}`;

    const message = await channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor("#FF0000")
          .setTitle(t(client, session, "scriptError"))
          .setDescription(description.slice(0, 4000)),
      ],
    });

    if (message) {
      setTimeout(() => message.delete().catch(() => {}), 12000);
    }
  } catch {}
}

function buildPreviewEmbeds(client, session, triggerMessage) {
  if (!hasEmbedContent(session.embedData)) return [];

  const guild = client.spaces.resolve?.(session.guildId) ?? null;
  const channel = client.rooms?.resolve?.(session.targetChannelId) ?? null;
  const sticky = {
    type: "embed",
    embedData: session.embedData,
    sendCount: 0,
    createdBy: session.userId,
  };

  const preview = renderStickyPayload(
    guild,
    channel,
    sticky,
    triggerMessage,
    session.theme
  );

  return preview.payload?.embeds ?? [];
}

function stageValueText(stage, embedData) {
  const value = stage.get(embedData);
  if (value === undefined || value === null || value === "") return "(not set)";
  if (stage.key === "timestamp") return value === true ? "yes" : "no";
  return String(value).slice(0, 300);
}

function applyStageValue(stage, embedData, raw) {
  const value = String(raw ?? "").trim();
  if (!value) return { error: "contentEmpty" };

  if (value.toLowerCase() === "none") {
    stage.clear(embedData);
    return { ok: true };
  }

  if (stage.key === "color") {
    try {
      new EmbedBuilder().setColor(value);
    } catch {
      return { error: "invalidColor" };
    }
  }

  if (
    ["footer_icon", "image", "thumbnail", "author_icon", "author_url", "url"].includes(
      stage.key
    ) &&
    !isValidHttpUrl(value)
  ) {
    return { error: "invalidUrl" };
  }

  if (stage.key === "timestamp") {
    stage.set(embedData, ["yes", "true", "on", "1"].includes(value.toLowerCase()));
    return { ok: true };
  }

  stage.set(embedData, value);
  return { ok: true };
}

function parseShortcut(content) {
  const match = String(content).match(/^\{(\w+):([\s\S]+)\}$/);
  if (!match) return null;

  const key = SHORTCUTS[match[1].toLowerCase()];
  if (!key) return null;

  return { key, value: match[2].trim() };
}

async function showEmbedPrompt(client, session, triggerMessage) {
  session.waitingFor = "embed";
  const total = EMBED_STAGES.length;
  let description;

  if (session.stage >= total) {
    description = t(client, session, "embedDone");
  } else {
    const stage = EMBED_STAGES[session.stage];
    description = t(client, session, "embedStage", {
      stage: t(client, session, stage.labelKey),
      current: session.stage + 1,
      total,
      value: stageValueText(stage, session.embedData),
    });
  }

  description += `\n\n${t(client, session, "runeGuide")}`;

  const prompt = new EmbedBuilder()
    .setColor(session.theme)
    .setTitle(
      t(
        client,
        session,
        session.editingId ? "editTitle" : "createTitle",
        { number: session.number ?? "" }
      )
    )
    .setDescription(description);

  const embeds = [prompt, ...buildPreviewEmbeds(client, session, triggerMessage)];
  await showSessionEmbed(client, session, embeds);
  armTimeout(client, session);
}

async function promptContentOrScript(client, session) {
  const isScript = session.type === "script";
  session.waitingFor = isScript ? "script" : "content";

  const channel = `<#${session.targetChannelId}>`;
  const key = session.editingId
    ? isScript
      ? "editScript"
      : "editContent"
    : isScript
      ? "scriptPrompt"
      : "contentPrompt";

  let description = `${t(client, session, key, { channel })}\n\n${t(
    client,
    session,
    "runeGuide"
  )}`;

  if (session.editingId && session.content) {
    const current = String(session.content)
      .slice(0, 900)
      .replace(/```/g, "'''");
    description += `\n\n**${t(client, session, "currentContent")}**\n\`\`\`\n${current}\n\`\`\``;
  }

  const embed = new EmbedBuilder()
    .setColor(session.theme)
    .setTitle(
      t(
        client,
        session,
        session.editingId ? "editTitle" : "createTitle",
        { number: session.number ?? "" }
      )
    )
    .setDescription(description);

  await showSessionEmbed(client, session, [embed]);
  armTimeout(client, session);
}

async function saveSession(client, session) {
  const fresh = await client.database.getGuild(session.guildId, false, true);
  if (!fresh) {
    await endSession(client, session, "cancelled");
    return;
  }

  const list = Array.isArray(fresh.stickies) ? [...fresh.stickies] : [];
  let sticky;
  let number;

  if (session.editingId) {
    const index = list.findIndex((entry) => entry.id === session.editingId);
    if (index === -1) {
      await endSession(client, session, "cancelled");
      return;
    }

    sticky = {
      ...list[index],
      type: session.type,
      content: session.type === "embed" ? null : session.content,
      embedData: session.type === "embed" ? session.embedData : null,
      updatedAt: Date.now(),
    };
    list[index] = sticky;
    number = index + 1;
  } else {
    if (list.length >= MAX_STICKIES) {
      await sendError(client, session, "maxReached", { max: MAX_STICKIES });
      return;
    }

    if (list.some((entry) => entry.channelId === session.targetChannelId)) {
      await sendError(client, session, "channelInUse", {
        channel: `<#${session.targetChannelId}>`,
      });
      return;
    }

    sticky = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      channelId: session.targetChannelId,
      type: session.type,
      content: session.type === "embed" ? null : session.content,
      embedData: session.type === "embed" ? session.embedData : null,
      enabled: true,
      stickyMessageId: null,
      createdBy: session.userId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      sendCount: 0,
      repostDelayMs: STICKY_DELAY,
      mentionPolicy: "none",
    };
    list.push(sticky);
    number = list.length;
  }

  await client.database.updateGuild(session.guildId, { stickies: list });
  await trackGuildUpdates(client, {
    guildId: session.guildId,
    userId: session.userId,
    existing: fresh,
    updates: { stickies: list },
  }).catch(() => {});

  const result =
    sticky.enabled === false
      ? { ok: true, skipped: true }
      : await refreshSticky(client, session.guildId, sticky.id);

  clearTimeout(session.timeout);
  client.stickyCollector.delete(session.userId);

  const channel = `<#${session.targetChannelId}>`;
  const description = result.ok
    ? sticky.enabled === false
      ? t(client, session, "savedDisabled", { number })
      : t(
          client,
          session,
          session.editingId ? "savedEdit" : "saved",
          { number, channel }
        )
    : t(client, session, "saveFailed", { channel });

  await showSessionEmbed(client, session, [
    new EmbedBuilder()
      .setColor(result.ok ? session.theme : "#FF0000")
      .setDescription(description),
  ]);
}

async function handleContent(client, message, session) {
  const content = message.content;

  if (!content.trim()) {
    await sendError(client, session, "contentEmpty");
    return;
  }

  if (content.length > MAX_CONTENT) {
    await sendError(client, session, "contentTooLong", { max: MAX_CONTENT });
    return;
  }

  await message.delete().catch(() => {});
  session.content = content;
  await saveSession(client, session);
}

async function handleScript(client, message, session) {
  let content = message.content.trim();
  const fenced = content.match(/^```(?:[a-zA-Z0-9_-]+)?\s*\n?([\s\S]*?)```$/);
  if (fenced) content = fenced[1];
  content = content.trim();

  if (!content) {
    await sendError(client, session, "scriptEmpty");
    return;
  }

  if (content.length > MAX_SCRIPT) {
    await sendError(client, session, "scriptTooLong", { max: MAX_SCRIPT });
    return;
  }

  const guild = client.spaces.resolve?.(session.guildId) ?? null;
  let channel = null;
  try {
    channel = await getRoom(client, session.targetChannelId);
  } catch {}
  const check = runTagSafe(
    content,
    buildStickyContext(
      guild,
      channel,
      {
        type: "script",
        content,
        sendCount: 0,
        createdBy: session.userId,
      },
      message
    )
  );

  await message.delete().catch(() => {});

  if (!check.ok) {
    await sendScriptError(client, session, check.error, content);
    return;
  }

  session.content = content;
  await saveSession(client, session);
}

async function handleEmbed(client, message, session) {
  const content = message.content.trim();
  if (!content) return;

  const lower = content.toLowerCase();
  if (lower === "cancel" || lower === `${session.prefix}sticky stop`) {
    await message.delete().catch(() => {});
    await endSession(client, session, "cancelled");
    return;
  }

  await message.delete().catch(() => {});

  if (lower === "done") {
    if (!hasEmbedContent(session.embedData)) {
      await sendError(client, session, "embedEmpty");
      return;
    }
    await saveSession(client, session);
    return;
  }

  if (lower === "skip") {
    if (session.stage < EMBED_STAGES.length) session.stage++;
    await showEmbedPrompt(client, session, message);
    return;
  }

  const shortcut = parseShortcut(content);
  if (shortcut) {
    const stage = EMBED_STAGES.find((entry) => entry.key === shortcut.key);
    if (!stage) return;
    const result = applyStageValue(stage, session.embedData, shortcut.value);
    if (result.error) {
      await sendError(client, session, result.error);
      return;
    }
    await showEmbedPrompt(client, session, message);
    return;
  }

  if (session.stage >= EMBED_STAGES.length) {
    await showEmbedPrompt(client, session, message);
    return;
  }

  const stage = EMBED_STAGES[session.stage];
  const result = applyStageValue(stage, session.embedData, content);
  if (result.error) {
    await sendError(client, session, result.error);
    return;
  }

  session.stage++;
  await showEmbedPrompt(client, session, message);
}

async function showTypeMenu(client, message, session) {
  const embed = new EmbedBuilder()
    .setColor(session.theme)
    .setTitle(t(client, session, "createTitle"))
    .setDescription(
      `${t(client, session, "createDesc", {
        channel: `<#${session.targetChannelId}>`,
      })}\n\n${t(client, session, "runeGuide")}`
    );

  let sent;
  try {
    sent = await message.room.send({ embeds: [embed] });
  } catch {
    await endSession(client, session, "cancelled");
    return;
  }

  session.botMessageId = sent.id;
  await sent.react("1️⃣").catch(() => {});
  await sent.react("2️⃣").catch(() => {});
  await sent.react("3️⃣").catch(() => {});
  await sent.react("❌").catch(() => {});

  const filter = (reaction, user) =>
    user.id === session.userId &&
    ["1️⃣", "2️⃣", "3️⃣", "❌"].includes(reaction.emoji?.name);

  const collector = sent.createReactionCollector({ filter, time: 120000 });

  collector.on("collect", async (reaction) => {
    collector.stop();
    await clearReactions(sent).catch(() => {});

    const emoji = reaction.emoji?.name;
    if (emoji === "❌") {
      await endSession(client, session, "cancelled");
      return;
    }

    if (emoji === "1️⃣") {
      session.type = "content";
      await promptContentOrScript(client, session);
      return;
    }

    if (emoji === "2️⃣") {
      session.type = "embed";
      session.embedData = {};
      session.stage = 0;
      await showEmbedPrompt(client, session, null);
      return;
    }

    session.type = "script";
    await promptContentOrScript(client, session);
  });

  collector.on("end", (_, reason) => {
    if (reason === "time") {
      endSession(client, session, "timeout").catch(() => {});
    }
  });
}

function makeSession(client, message, db, options) {
  const session = {
    userId: message.author.id,
    guildId: message.spaceId,
    channelId: message.roomId,
    targetChannelId: options.targetChannelId,
    editingId: options.editingId ?? null,
    number: options.number ?? null,
    type: options.type ?? null,
    content: options.content ?? "",
    embedData: options.embedData
      ? JSON.parse(JSON.stringify(options.embedData))
      : {},
    stage: 0,
    waitingFor: null,
    botMessageId: null,
    timeout: null,
    theme: db.theme ?? "#A52F05",
    prefix: db.prefix ?? "f!",
  };

  client.stickyCollector.set(session.userId, session);
  armTimeout(client, session);
  return session;
}

async function startStickyEditor(client, message, db, options) {
  const existing = options.editingId
    ? (db.stickies ?? []).find((entry) => entry.id === options.editingId)
    : null;

  if (options.editingId && !existing) {
    await message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor("#FF0000")
          .setDescription(
            applyVars("That sticky message no longer exists. Use `{prefix}sticky list`.", {
              prefix: db.prefix,
            })
          ),
      ],
    });
    return;
  }

  const session = makeSession(client, message, db, {
    targetChannelId: options.targetChannelId ?? existing.channelId,
    editingId: options.editingId ?? null,
    number: options.number ?? null,
    type: existing?.type ?? null,
    content: existing?.content ?? "",
    embedData: existing?.embedData ?? null,
  });

  if (!existing) {
    await showTypeMenu(client, message, session);
    return;
  }

  if (session.type === "embed") {
    await showEmbedPrompt(client, session, null);
    return;
  }

  await promptContentOrScript(client, session);
}

async function startStickyTypeChange(client, message, db, sticky, type, number) {
  const session = makeSession(client, message, db, {
    targetChannelId: sticky.channelId,
    editingId: sticky.id,
    number,
    type,
  });

  if (type === "embed") {
    await showEmbedPrompt(client, session, null);
    return;
  }

  await promptContentOrScript(client, session);
}

async function cancelStickySession(client, message, db) {
  const session = client.stickyCollector.get(message.author.id);
  if (!session) {
    await message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor("#FF0000")
          .setDescription(
            "You do not have a sticky editor open."
          ),
      ],
    });
    return;
  }

  await endSession(client, session, "cancelled");
}

async function StickyCollector(client, message, db) {
  const session = client.stickyCollector.get(message.author.id);
  if (!session) return;

  const lower = message.content.trim().toLowerCase();
  if (lower === "cancel" || lower === `${db.prefix}sticky stop`) {
    await message.delete().catch(() => {});
    await endSession(client, session, "cancelled");
    return;
  }

  if (session.waitingFor === "embed") {
    await handleEmbed(client, message, session);
    return;
  }

  if (session.waitingFor === "content") {
    await handleContent(client, message, session);
    return;
  }

  if (session.waitingFor === "script") {
    await handleScript(client, message, session);
  }
}

export default StickyCollector;
export { startStickyEditor as startStickyEditor };
export { startStickyTypeChange as startStickyTypeChange };
export { cancelStickySession as cancelStickySession };
export { endSession as endSession };
