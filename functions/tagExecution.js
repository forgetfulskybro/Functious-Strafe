const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { EmbedBuilder } = require('@strafechat/strafe.js');
const { runTagSafe } = require('../interpreter/index.js');
const { trackGuildUpdates } = require('../api/trackSettings.js');
const { resolveSource } = require('./messageSource.js');

const { applyVars } = require('./text.js');
const MESSAGES = {
  "Commands.tags.alreadyExists": "A tag with the name \"{name}\" already exists.",
  "Commands.tags.anyTriggerTagAlready": "`{name}` is already **{state}** as an anywhere trigger.",
  "Commands.tags.anyTriggerTagDisabled": "`{name}` will no longer run when its name appears in a message.",
  "Commands.tags.anyTriggerTagEnabled": "`{name}` will now run whenever its name appears anywhere in a message.",
  "Commands.tags.anyTriggerUsage": "Usage: `{prefix}tags anytrigger <name> [on|off]`",
  "Commands.tags.anyTriggerWord": "Anywhere trigger",
  "Commands.tags.authorField": "Author",
  "Commands.tags.botTrigger": "Bot triggering",
  "Commands.tags.botTriggerDisabled": "Bots can no longer trigger `{name}`.",
  "Commands.tags.botTriggerEnabled": "`{name}` now allows bot triggering.",
  "Commands.tags.botTriggerTagAlready": "`{name}` already has bot triggering **{state}**.",
  "Commands.tags.botTriggerTagStatus": "`{name}` can be triggered by bots: **{state}**.",
  "Commands.tags.botTriggerUsage": "Usage: `{prefix}tags bots <name> on|off`",
  "Commands.tags.cancel": "Cancel",
  "Commands.tags.changeType": "Change type",
  "Commands.tags.changeTypeTitle": "Change type - {name}",
  "Commands.tags.confirmDelete": "Are you sure you want to delete the tag \"{name}\"?",
  "Commands.tags.content": "Content",
  "Commands.tags.contentAlready": "`{name}` already triggers on **{content}**.",
  "Commands.tags.contentBoth": "Messages and embeds",
  "Commands.tags.contentEmbeds": "Embeds",
  "Commands.tags.contentInvalid": "Choose `messages`, `embeds`, or `both`.\n\nUsage: `{prefix}tags content <name> messages|embeds|both`",
  "Commands.tags.contentLabel": "Trigger content",
  "Commands.tags.contentMessages": "Messages",
  "Commands.tags.contentSet": "`{name}` will now trigger on **{content}**.",
  "Commands.tags.contentSource": "Content / Source",
  "Commands.tags.contentStatus": "`{name}` triggers on: **{content}**.",
  "Commands.tags.contentTooLong": "Content too long (max {max} characters for {type}).",
  "Commands.tags.contentTruncated": "The content was truncated because it's very long. Use the view command if you need the full version.",
  "Commands.tags.contentUpdated": "Tag content updated successfully.",
  "Commands.tags.contentUsage": "Usage: `{prefix}tags content <name> messages|embeds|both`",
  "Commands.tags.created": "Created",
  "Commands.tags.createdAt": "Created at",
  "Commands.tags.createdBy": "Created by",
  "Commands.tags.createdSuccess": "Tag \"{name}\" created successfully ({type})!",
  "Commands.tags.creatingEmbed": "Create an embed tag",
  "Commands.tags.creatingScript": "Create a script tag",
  "Commands.tags.creatingTags": "Creating Tags",
  "Commands.tags.creatingText": "Create a text tag",
  "Commands.tags.currentContent": "Current content",
  "Commands.tags.currentType": "Current type: **{type}**",
  "Commands.tags.deleteCancelled": "Tag deletion cancelled.",
  "Commands.tags.deleteTag": "Delete a tag",
  "Commands.tags.deletedSuccess": "Tag \"{name}\" has been deleted.",
  "Commands.tags.description": "Create and manage tags for quick message sending.",
  "Commands.tags.descriptionField": "Description",
  "Commands.tags.editCancelled": "Edit cancelled.",
  "Commands.tags.editContent": "Edit content / source",
  "Commands.tags.editContentTitle": "Edit content - {name}",
  "Commands.tags.editName": "Change name",
  "Commands.tags.editOptions": "Edit Options",
  "Commands.tags.editOptionsDesc": "React to choose what to edit:",
  "Commands.tags.editTag": "Edit a tag",
  "Commands.tags.editTrigger": "Edited message triggering",
  "Commands.tags.editTriggerDisabled": "`{name}` will no longer run when a message is edited.",
  "Commands.tags.editTriggerEnabled": "`{name}` will now run when its message is edited.",
  "Commands.tags.editTriggerTagAlready": "`{name}` already has edited message triggering **{state}**.",
  "Commands.tags.editTriggerTagStatus": "`{name}` can be triggered by edited messages: **{state}**.",
  "Commands.tags.editTriggerUsage": "Usage: `{prefix}tags edits <name> on|off`",
  "Commands.tags.editing": "Editing: {name}",
  "Commands.tags.embed": "Embed",
  "Commands.tags.embedJsonInvalid": "Invalid embed JSON. Use an object with keys like `title`, `description`, `color`, `author`, `footer`, `fields`, `image`, or `thumbnail`.",
  "Commands.tags.embedTooLong": "Embed description cannot exceed 4096 characters.",
  "Commands.tags.empty": "(empty)",
  "Commands.tags.fieldsField": "Fields",
  "Commands.tags.footerField": "Footer",
  "Commands.tags.help": "Viewing Tag System Help",
  "Commands.tags.helpCreating": "Creating Tags",
  "Commands.tags.helpCustomize": "\n**Per-tag triggers:** `{prefix}tags bots <name> on|off` lets you allow or block bot messages for one tag. `{prefix}tags edits <name> on|off` also runs the tag when a message is edited (off by default). `{prefix}tags content <name> messages|embeds|both` chooses what can trigger it.",
  "Commands.tags.helpEmbedJson": "For full styling, pass JSON instead: `{prefix}tags add rules embed {\"title\":\"Rules\",\"description\":\"Read me\",\"fields\":[{\"name\":\"Rule 1\",\"value\":\"Be kind\"}]}`",
  "Commands.tags.helpExampleScript": "Example (script):",
  "Commands.tags.helpManaging": "Managing",
  "Commands.tags.helpMultiWordNames": "Names can be more than one word: `{prefix}tags add \"my tag\" text Hello!`. You can also leave out the quotes. Quote the name if it contains `text`, `embed`, or `script`.",
  "Commands.tags.helpRegex": "\n**Regex triggers:** `{prefix}tags regex <name> /pattern/flags` sets a JavaScript regular expression for the trigger word. Trigger mode must match the whole message; anywhere mode searches inside messages and embeds. A bare pattern uses the existing/default `i` flag. Use `/pattern/` for case-sensitive matching.",
  "Commands.tags.helpReplySource": "\n**Anywhere trigger:** `{prefix}tags anytrigger <name>` runs the tag whenever its name appears anywhere in a message, not just on its own.\n\nReply to a message when using a tag to make `$message` point to the replied message.",
  "Commands.tags.helpScriptContext": "Script Context",
  "Commands.tags.helpScriptContextDesc": "• `$user`, `$channel`, `$message`, `$guild`\n• `args` (array of arguments)\n• Full language: variables, functions, loops, embeds, random, regex, dates…",
  "Commands.tags.helpTitle": "Tags - Help",
  "Commands.tags.helpTrigger": "\n**Triggers**: `{prefix}tags trigger <name>` runs the tag when only the name is sent. When you turn a tag into a Trigger word, the bot will use the tag's name as the word that is triggered and will reply with its tag.",
  "Commands.tags.helpUsing": "Using Tags",
  "Commands.tags.invalidName": "Invalid name.",
  "Commands.tags.invalidOption": "Invalid option. Use `on` or `off`.",
  "Commands.tags.invalidSelection": "Invalid selection.",
  "Commands.tags.invalidType": "Invalid tag type. Must be \"text\", \"embed\", or \"script\".",
  "Commands.tags.learnMore": "Learn more about Rune scripts here: [Rune Guide](https://functious.vercel.app/guides/rune)",
  "Commands.tags.listItem": "**{n}.** {name} - {uses} uses ({emoji})",
  "Commands.tags.listLegend": "**Legend:** {items}",
  "Commands.tags.listTags": "List all tags",
  "Commands.tags.managingTags": "Managing Tags",
  "Commands.tags.maxTags": "Maximum number of tags (50) reached for this space.",
  "Commands.tags.nameChanged": "Tag name changed to \"{name}\".",
  "Commands.tags.nameInvalid": "Tag name must be 1–32 characters.",
  "Commands.tags.nameLength": "Tag names must be between 1 and 32 characters.",
  "Commands.tags.noOutput": "Script finished with no output.",
  "Commands.tags.noSpaces": "Tag names cannot contain spaces. Use underscores or hyphens instead.",
  "Commands.tags.noTags": "No tags found in this space.",
  "Commands.tags.notFound": "Tag \"{name}\" not found.",
  "Commands.tags.options": "Options",
  "Commands.tags.pickNewType": "Pick the new type for this tag. Existing content will be preserved where possible.",
  "Commands.tags.placeholders.codeBlock": "<code block/script>",
  "Commands.tags.placeholders.content": "<content>",
  "Commands.tags.placeholders.description": "<description>",
  "Commands.tags.placeholders.name": "<name>",
  "Commands.tags.provideContent": "Please provide content for the tag.",
  "Commands.tags.provideDescription": "Please provide a description for the embed tag.",
  "Commands.tags.provideEditName": "Please provide a tag name to edit.",
  "Commands.tags.provideName": "Please provide a tag name.",
  "Commands.tags.provideRemoveName": "Please provide a tag name to remove.",
  "Commands.tags.provideScript": "Please provide the script.",
  "Commands.tags.provideViewName": "Please provide a tag name to view.",
  "Commands.tags.reactTypeOrCancel": "React with the type you want, or ❌ to cancel.",
  "Commands.tags.regexActive": "Active trigger regex: `{regex}`.",
  "Commands.tags.regexCleared": "`{name}` no longer uses a trigger regex. Its name will be used again.",
  "Commands.tags.regexErrorFlags": "Flags must only contain d, g, i, m, s, u, v, or y.",
  "Commands.tags.regexErrorRequired": "Pattern is required.",
  "Commands.tags.regexErrorSyntax": "The pattern could not be parsed: {message}",
  "Commands.tags.regexErrorTooLong": "Pattern must be {max} characters or fewer.",
  "Commands.tags.regexErrorUnicodeFlag": "Unicode property escapes require the u or v flag.",
  "Commands.tags.regexInvalid": "Invalid trigger regex: {error}\n\nUsage: `{prefix}tags regex <name> /pattern/flags`",
  "Commands.tags.regexLabel": "Trigger regex",
  "Commands.tags.regexNotSet": "No regex is set. The trigger uses the tag name.",
  "Commands.tags.regexSet": "`{name}` now uses the trigger regex `{regex}`.",
  "Commands.tags.regexTitle": "Trigger regex - {name}",
  "Commands.tags.regexTriggerHint": "Use `{prefix}tags trigger {name} on` or `{prefix}tags anytrigger {name} on` to activate it.",
  "Commands.tags.regexUsage": "Usage: `{prefix}tags regex <name> /pattern/flags`\nUse `{prefix}tags regex <name> clear` to remove it.",
  "Commands.tags.replyNewContent": "Reply with the new content.",
  "Commands.tags.replyNewEmbed": "Reply with the new description, or a full embed JSON object.",
  "Commands.tags.replyNewName": "Reply with the new name (1–32 chars).",
  "Commands.tags.replyNewScript": "Reply with the new script. You can paste a full code block.",
  "Commands.tags.script": "Script",
  "Commands.tags.scriptError": "Script Error",
  "Commands.tags.scriptTooLong": "Script content cannot exceed 12000 characters.",
  "Commands.tags.sendTag": "Send a tag to the channel",
  "Commands.tags.source": "Source",
  "Commands.tags.specifyType": "Please specify a tag type (text, embed, or script).",
  "Commands.tags.specifyTypeHint": "For scripts, prefer:\n`{prefix}tags add mytag script`\n```\n// your code here\n```",
  "Commands.tags.tagInfo": "Tag: {name}",
  "Commands.tags.tagsList": "Space Tags",
  "Commands.tags.text": "Text",
  "Commands.tags.textTooLong": "Text content cannot exceed 2000 characters.",
  "Commands.tags.title": "Tag System",
  "Commands.tags.titleField": "Title",
  "Commands.tags.triggerBots": "Bot trigger words",
  "Commands.tags.triggerBotsAlready": "Bot trigger words are already **{state}**.",
  "Commands.tags.triggerBotsDisabled": "Bots can no longer use trigger words.",
  "Commands.tags.triggerBotsEnabled": "Bots can now use trigger words.",
  "Commands.tags.triggerBotsStatus": "Bot trigger words are **{state}**.",
  "Commands.tags.triggerTagAlready": "`{name}` is already **{state}** as a trigger word.",
  "Commands.tags.triggerTagDisabled": "`{name}` is no longer a trigger word. Use `{prefix}tag {name}` instead.",
  "Commands.tags.triggerTagEnabled": "`{name}` is now a **trigger word**. Sending its name on its own will run it.",
  "Commands.tags.triggerTagStatus": "`{name}` is **{state}** as a trigger word.",
  "Commands.tags.triggerTitle": "Trigger Word",
  "Commands.tags.triggerUsage": "Usage: `{prefix}tags trigger <name> on|off`",
  "Commands.tags.triggerWord": "Trigger word",
  "Commands.tags.type": "Type",
  "Commands.tags.typeAlready": "Tag is already **{type}**. No changes made.",
  "Commands.tags.typeChangeCancelled": "Type change cancelled.",
  "Commands.tags.typeChanged": "Type of **{name}** changed to **{type}**.",
  "Commands.tags.typeEmbedDesc": "Sends a styled embed with a title, description, color, author, footer, images, and fields. Great for announcements or cleaner replies.",
  "Commands.tags.typeScriptDesc": "Full scripting power. Can use variables, logic, embeds, and dynamic responses based on who runs the tag.",
  "Commands.tags.typeTextDesc": "Plain message content. Simple and reliable - just sends the text when the tag is used.",
  "Commands.tags.unknownType": "Unknown tag type.",
  "Commands.tags.usage": "Usage",
  "Commands.tags.uses": "Uses",
  "Commands.tags.usingTags": "Using Tags",
  "Commands.tags.viewDetails": "View tag details",
};
function __text(key, vars = {}) {
  return applyVars(MESSAGES[key] ?? key, vars);
}

function isHttpUrl(value) {
  return typeof value === "string" && /^https?:\/\/\S+$/i.test(value.trim());
}

function imageUrl(value) {
  if (typeof value === "string") return isHttpUrl(value) ? value.trim() : null;
  if (value && typeof value === "object" && isHttpUrl(value.url)) return value.url.trim();
  return null;
}

function toFluxerEmbed(data) {
  if (!data || typeof data !== "object") return null;

  const embed = new EmbedBuilder();

  if (data.title) embed.setTitle(String(data.title).slice(0, 256));
  if (data.description) embed.setDescription(String(data.description).slice(0, 4096));
  if (isHttpUrl(data.url)) {
    try {
      embed.setURL(String(data.url));
    } catch {}
  }
  if (data.timestamp) {
    try {
      embed.setTimestamp(data.timestamp);
    } catch {}
  }

  if (data.color != null) {
    try {
      embed.setColor(data.color);
    } catch {}
  }

  if (data.author?.name) {
    const a = data.author;
    try {
      embed.setAuthor({
        name: String(a.name).slice(0, 256),
        url: isHttpUrl(a.url) ? a.url : undefined,
        iconURL: isHttpUrl(a.icon_url)
          ? a.icon_url
          : isHttpUrl(a.iconURL)
            ? a.iconURL
            : undefined,
      });
    } catch {}
  }

  if (data.footer?.text) {
    const f = data.footer;
    try {
      embed.setFooter({
        text: String(f.text).slice(0, 2048),
        iconURL: isHttpUrl(f.icon_url)
          ? f.icon_url
          : isHttpUrl(f.iconURL)
            ? f.iconURL
            : undefined,
      });
    } catch {}
  }

  const thumbnail = imageUrl(data.thumbnail);
  if (thumbnail) {
    try {
      embed.setThumbnail(thumbnail);
    } catch {}
  }

  const image = imageUrl(data.image);
  if (image) {
    try {
      embed.setImage(image);
    } catch {}
  }

  if (Array.isArray(data.fields)) {
    for (const field of data.fields.slice(0, 25)) {
      if (!field?.name || !field?.value) continue;
      try {
        embed.addFields({
          name: String(field.name).slice(0, 256),
          value: String(field.value).slice(0, 1024),
          inline: Boolean(field.inline),
        });
      } catch {}
    }
  }

  return embed;
}

function parseTagEmbedData(raw, fallbackColor = null) {
  const text = String(raw ?? "").trim();
  if (!text) return { error: "empty" };

  if (!text.startsWith("{")) {
    return {
      value: {
        description: text.slice(0, 4096),
        ...(fallbackColor ? { color: fallbackColor } : {}),
      },
    };
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: "invalidJson" };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { error: "invalidJson" };
  }

  const embed = {};
  if (typeof data.title === "string" && data.title.trim()) {
    embed.title = data.title.trim().slice(0, 256);
  }
  if (typeof data.description === "string" && data.description.trim()) {
    embed.description = data.description.trim().slice(0, 4096);
  }
  if (isHttpUrl(data.url)) embed.url = data.url.trim();
  if (data.timestamp === true || typeof data.timestamp === "string") {
    embed.timestamp = data.timestamp;
  }
  if (typeof data.color === "string" && data.color.trim()) {
    embed.color = data.color.trim().slice(0, 32);
  } else if (fallbackColor) {
    embed.color = fallbackColor;
  }

  if (data.author && typeof data.author === "object") {
    const name =
      typeof data.author.name === "string" ? data.author.name.trim().slice(0, 256) : "";
    if (name) {
      embed.author = { name };
      if (isHttpUrl(data.author.url)) embed.author.url = data.author.url.trim();
      const icon = data.author.icon_url ?? data.author.iconURL;
      if (isHttpUrl(icon)) embed.author.icon_url = icon.trim();
    }
  }

  if (data.footer && typeof data.footer === "object") {
    const footerText =
      typeof data.footer.text === "string" ? data.footer.text.trim().slice(0, 2048) : "";
    if (footerText) {
      embed.footer = { text: footerText };
      const icon = data.footer.icon_url ?? data.footer.iconURL;
      if (isHttpUrl(icon)) embed.footer.icon_url = icon.trim();
    }
  }

  const thumbnail = imageUrl(data.thumbnail);
  if (thumbnail) embed.thumbnail = { url: thumbnail };

  const image = imageUrl(data.image);
  if (image) embed.image = { url: image };

  const fields = Array.isArray(data.fields)
    ? data.fields
        .filter((field) => field && typeof field.name === "string" && typeof field.value === "string")
        .slice(0, 25)
        .map((field) => ({
          name: field.name.trim().slice(0, 256),
          value: field.value.trim().slice(0, 1024),
          inline: field.inline === true,
        }))
        .filter((field) => field.name && field.value)
    : [];
  if (fields.length) embed.fields = fields;

  if (
    !embed.title &&
    !embed.description &&
    !embed.author &&
    !embed.footer &&
    !embed.thumbnail &&
    !embed.image &&
    !embed.fields
  ) {
    return { error: "empty" };
  }

  return { value: embed };
}

function codeSnippet(code, line, col) {
  if (!code) return null;
  if (line != null) {
    const text = code.split("\n")[line - 1] ?? "";
    const colIndex = Math.min(Math.max(0, (col ?? 1) - 1), text.length);
    const gutter = String(line);
    return `${gutter} | ${text}\n${" ".repeat(gutter.length + 3 + colIndex)}^`;
  }
  const head = code.split("\n").slice(0, 12).join("\n");
  return head.length > 800 ? head.slice(0, 800) + "\n..." : head;
}

function avatarUrl(user) {
  try {
    return user?.displayAvatarURL?.({ dynamic: true }) ?? null;
  } catch {
    return null;
  }
}

function userContext(user, member) {
  return {
    id: user?.id,
    username: user?.username,
    discriminator: user?.discriminator,
    tag: user?.tag ?? (user ? `${user.username}#${user.discriminator ?? "0"}` : null),
    display_name: member?.displayName ?? user?.username,
    global_name: user?.globalName ?? user?.global_name,
    avatar: avatarUrl(user),
    avatar_url: avatarUrl(user),
    bot: Boolean(user?.bot),
    system: Boolean(user?.system),
    created_at: user?.createdTimestamp
      ? new Date(user.createdTimestamp).toISOString()
      : null,
  };
}

function messageContext(message, author) {
  const createdMs =
    message?.createdTimestamp ?? message?.createdAt?.getTime?.() ?? null;
  const createdAt = createdMs ? new Date(createdMs).toISOString() : null;

  return {
    id: message?.id,
    content: message?.content ?? "",
    author_id: author?.id ?? message?.authorId ?? null,
    author: author ? userContext(author, null) : null,
    channel_id: message?.roomId ?? message?.room?.id ?? null,
    guild_id: message?.spaceId ?? message?.space?.id ?? null,
    created_at: createdAt,
    createdTimestamp: createdMs,
    edited_timestamp: message?.editedTimestamp ?? null,
    mentions: message?.mentions
      ? [...(message.mentions.values?.() ?? message.mentions)]
      : [],
    mention_roles: message?.mentionRoles ? [...message.mentionRoles] : [],
    mention_everyone: Boolean(message?.mentionEveryone),
    attachments: message?.attachments
      ? [...(message.attachments.values?.() ?? [message.attachments])]
      : [],
    embeds: message?.embeds
      ? [...(message.embeds.values?.() ?? message.embeds)]
      : [],
    pinned: Boolean(message?.pinned),
    tts: Boolean(message?.tts),
    webhook_id: message?.webhookId ?? null,
    type: message?.type ?? 0,
    flags: message?.flags ?? 0,
    url: message?.url ?? null,
  };
}

function channelContext(channel) {
  if (!channel) return null;
  return {
    id: channel.id,
    name: channel.name,
    type: channel.type,
    guild_id: channel.spaceId ?? channel.space?.id ?? null,
    position: channel.position ?? null,
    topic: channel.topic ?? null,
    nsfw: Boolean(channel.nsfw),
    mention: `<#${channel.id}>`,
    rate_limit: channel.rateLimitPerUser ?? 0,
    created_at: channel.createdTimestamp
      ? new Date(channel.createdTimestamp).toISOString()
      : null,
  };
}

function guildContext(guild) {
  if (!guild) return null;
  return {
    id: guild.id,
    name: guild.name,
    icon: guild.icon ?? null,
    icon_url: guild.iconUrl ?? guild.iconURL?.() ?? null,
    banner: guild.banner ?? null,
    banner_url: null,
    description: guild.description ?? null,
    owner_id: guild.ownerId ?? null,
    features: guild.features ?? [],
    premium_tier: 0,
    member_count: guild.members.cache.size,
    memberCount: guild.members.cache.size,
    ownerId: guild.ownerId ?? null,
    preferred_locale: guild.preferredLocale ?? null,
    created_at: guild.createdTimestamp
      ? new Date(guild.createdTimestamp).toISOString()
      : null,
    createdTimestamp: guild.createdTimestamp ?? null,
  };
}

async function resolveTagSource(client, message, args = []) {
  if (!message?.reference?.messageId && args.length === 0) return null;
  try {
    return await resolveSource(client, message, args);
  } catch {
    return null;
  }
}

function buildTagContext(client, message, db, source, args) {
  const sourceMessage = source?.message ?? message;
  const sourceChannel = source?.room ?? message.room;
  const sourceAuthor = sourceMessage?.author ?? message.author;

  return {
    args,
    user: userContext(message.author, message.member),
    channel: channelContext(sourceChannel),
    message: messageContext(sourceMessage, sourceAuthor),
    guild: guildContext(
      sourceMessage?.space ??
        (message.space && message.spaceId === (sourceMessage?.spaceId ?? message.spaceId)
          ? message.space
          : client.spaces.resolve?.(sourceMessage?.spaceId ?? message.spaceId))
    ),
  };
}

async function executeTag(client, message, db, tag, args = [], options = {}) {
  if (!tag) return null;

  const t = (key) => __text(`Commands.tags.${key}`);

  const guildId = message.spaceId ?? message.space?.id;
  if (guildId && db.tags) {
    tag.uses = (tag.uses || 0) + 1;

    try {
      await client.database.updateGuild(guildId, { tags: db.tags });
    } catch {}

    await trackGuildUpdates(client, {
      guildId,
      userId: message.author.id,
      existing: db,
      updates: { tags: db.tags },
    }).catch(() => {});
  }

  if (tag.type === "text") {
    return message.room.send({ content: tag.content });
  }

  if (tag.type === "embed") {
    const embed = toFluxerEmbed({
      ...(tag.embedData || {}),
      color: tag.embedData?.color || db.theme,
    });
    return message.room.send({ embeds: [embed] });
  }

  if (tag.type === "script") {
    const source =
      options.source ??
      (await resolveTagSource(client, message, options.sourceArgs ?? []));
    const context = buildTagContext(client, message, db, source, args);
    const result = runTagSafe(tag.content, context);

    if (!result.ok) {
      const err = result.error;
      const loc =
        err.line != null
          ? ` (line ${err.line}${err.col != null ? `:${err.col}` : ""})`
          : "";
      const snippet = codeSnippet(tag.content, err.line, err.col);
      let description = `\`\`\`\n${err.name}: ${err.message}${loc}\n\`\`\``;
      if (snippet) description += `\n\`\`\`fluxer\n${snippet}\n\`\`\``;

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor("#FF0000")
            .setTitle(t("scriptError"))
            .setDescription(description),
        ],
      });
    }

    const { text, embeds: rawEmbeds, reply } = result.result;
    const payload = {};

    if (text && text.trim()) {
      payload.content = text.slice(0, 2000);
    }

    if (rawEmbeds && rawEmbeds.length) {
      const converted = rawEmbeds.slice(0, 10).map(toFluxerEmbed).filter(Boolean);
      if (converted.length) payload.embeds = converted;
    }

    if (!payload.content && !payload.embeds) {
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(db.theme)
            .setDescription(t("noOutput")),
        ],
      });
    }

    return reply ? message.reply(payload) : message.room.send(payload);
  }

  return message.reply({
    embeds: [
      new EmbedBuilder()
        .setColor("#FF0000")
        .setDescription(t("unknownType")),
    ],
  });
}

export { toFluxerEmbed, parseTagEmbedData, executeTag, buildTagContext, resolveTagSource };