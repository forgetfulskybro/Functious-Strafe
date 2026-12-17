const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { EmbedBuilder, PermissionFlagsBits } = require('@strafechat/strafe.js');
const Paginator = require('../functions/pagination.js').default;
const { runTagSafe } = require('../interpreter/index.js');
const { trackGuildUpdates } = require('../api/trackSettings.js');
const { executeTag, buildTagContext, resolveTagSource, parseTagEmbedData } = require('../functions/tagExecution.js');
const { refreshGuild } = require('../functions/tagIndex.js');
const { parseMessageLink } = require('../functions/messageSource.js');
const { dashboardHelpText } = require('../functions/dashboardHelp.js');
const { parseTriggerContent, normalizeTriggerContent, normalizeTriggerRegexFlags, validateTriggerRegex, parseTriggerRegexLiteral, formatTriggerRegex } = require('../functions/tagOptions.js');

const { applyVars } = require('../functions/text.js');

const TAG_TYPES = ["text", "embed", "script"];
const TAG_NAME_MAX = 32;

async function clearReactions(message) {
  const reactions = message?.reactions?.cache;
  if (!reactions) return;
  for (const reaction of [...reactions.values()]) {
    await reaction.remove().catch(() => {});
  }
}

function tokenizeWithPositions(text) {
  const tokens = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = re.exec(String(text ?? "")))) {
    tokens.push({
      value: match[1] ?? match[2] ?? match[3],
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

function tokenizeArgs(text) {
  return tokenizeWithPositions(text).map((token) => token.value);
}

function normalizeTagName(value) {
  let name = String(value ?? "").trim();
  const quoted =
    (name.startsWith('"') && name.endsWith('"')) ||
    (name.startsWith("'") && name.endsWith("'"));

  if (quoted && name.length >= 2) name = name.slice(1, -1).trim();
  return name.replace(/\s+/g, " ");
}

function isValidTagName(name) {
  const length = normalizeTagName(name).length;
  return length >= 1 && length <= TAG_NAME_MAX;
}

function findTagByName(tags, name) {
  const key = normalizeTagName(name).toLowerCase();
  if (!key) return null;

  return (
    (Array.isArray(tags) ? tags : []).find(
      (tag) => normalizeTagName(tag?.name).toLowerCase() === key
    ) ?? null
  );
}

function resolveTagArgs(tags, tokens) {
  for (let length = tokens.length; length >= 1; length--) {
    const tag = findTagByName(tags, tokens.slice(0, length).join(" "));
    if (tag) return { tag, rest: tokens.slice(length) };
  }
  return { tag: null, rest: tokens };
}

function sameTag(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.id && b.id) return String(a.id) === String(b.id);
  return (
    normalizeTagName(a.name).toLowerCase() ===
    normalizeTagName(b.name).toLowerCase()
  );
}

function extractCodeBlock(rest) {
  const start = rest.indexOf("```");
  if (start === -1) return null;

  const afterFirst = rest.indexOf("```", start + 3);
  if (afterFirst === -1) return null;

  const openLineEnd = rest.indexOf("\n", start);
  const codeStart = openLineEnd === -1 ? start + 3 : openLineEnd + 1;

  return {
    code: rest.slice(codeStart, afterFirst),
    tail: rest.slice(afterFirst + 3),
  };
}

function parseTagAdd(message, prefix) {
  const content = String(message?.content ?? "");
  const tokens = tokenizeWithPositions(content);
  const commandNames = new Set([
    "tag",
    "tags",
    `${prefix}tag`.toLowerCase(),
    `${prefix}tags`.toLowerCase(),
  ]);

  const commandIndex = tokens.findIndex((token) =>
    commandNames.has(token.value.toLowerCase())
  );
  if (commandIndex === -1) return null;
  if (!["add", "create"].includes(tokens[commandIndex + 1]?.value.toLowerCase())) {
    return null;
  }

  const nameParts = [];
  let index = commandIndex + 2;
  while (
    index < tokens.length &&
    !TAG_TYPES.includes(tokens[index].value.toLowerCase())
  ) {
    nameParts.push(tokens[index].value);
    index++;
  }

  const name = normalizeTagName(nameParts.join(" "));
  if (index >= tokens.length) return { name, type: null, rawContent: "" };

  return {
    name,
    type: tokens[index].value.toLowerCase(),
    rawContent: content.slice(tokens[index].end).trim(),
  };
}

function sourceContent(source) {
  const replied = source?.message;
  if (!replied) return "";

  const text = String(replied.content ?? "").trim();
  if (text) return text;

  const embeds = replied.embeds
    ? [...(replied.embeds.values?.() ?? replied.embeds)]
    : [];

  return embeds
    .map((embed) => String(embed?.description ?? "").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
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

function makeScriptErrorEmbed(client, db, err, sourceCode = null) {
  const loc =
    err.line != null
      ? ` (line ${err.line}${err.col != null ? `:${err.col}` : ""})`
      : "";

  let description = `\`\`\`\n${err.name}: ${err.message}${loc}\n\`\`\``;

  if (sourceCode && err.line != null) {
    const snippet = codeSnippet(sourceCode, err.line, err.col);
    if (snippet) {
      description += `\n\`\`\`fluxer\n${snippet}\n\`\`\``;
    }
  }

  return new EmbedBuilder()
    .setColor("#FF0000")
    .setTitle("Script Error")
    .setDescription(description);
}

function typeLabel(client, db, type) {
  if (type === "text") return `📝 Text`;
  if (type === "embed") return `📄 Embed`;
  return `⚡ Script`;
}

function typeEmoji(type) {
  if (type === "text") return "📝";
  if (type === "embed") return "📄";
  return "⚡";
}

function triggerContentLabel(client, db, value) {
  const normalized = normalizeTriggerContent(value);
  const key =
    normalized === "messages"
      ? "contentMessages"
      : normalized === "embeds"
        ? "contentEmbeds"
        : "contentBoth";
  return key === "contentMessages"
    ? "Messages"
    : key === "contentEmbeds"
      ? "Embeds"
      : "Messages and embeds";
}

const tagsModule = {
  config: {
    name: "tags",
    description: "Create, edit, and list tags, and make them run on trigger words.",
    usage: "help",
    cooldown: 3000,
    available: true,
    permissions: {
      name: "Manage Space",
      bitField: PermissionFlagsBits.ManageSpace,
    },
    aliases: ["tag"],
  },

  run: async (client, message, args, db) => {
    if (!db) {
      return message.reply('This command only works inside a space room.').catch(() => {});
    }

    const triggerAliases = ["trigger", "triggers", "triggerword", "triggerwords"];
    const anyTriggerAliases = [
      "anytrigger",
      "anytriggers",
      "anytriggerword",
      "anytriggerwords",
      "triggeranywhere",
      "triggeranywhereword",
      "anywheretrigger",
      "anywheretriggerword",
    ];
    const botTriggerAliases = [
      "bots",
      "bot",
      "bottrigger",
      "bottriggers",
      "triggerbot",
      "triggerbots",
    ];
    const editTriggerAliases = [
      "edits",
      "edited",
      "edittrigger",
      "edittriggers",
      "triggeredit",
      "triggeredits",
      "triggered",
      "messageedit",
      "messageedits",
    ];
    const contentAliases = ["content", "contents", "triggercontent", "source"];
    const regexAliases = [
      "regex",
      "regexp",
      "pattern",
      "triggerregex",
      "triggerpattern",
    ];
    const rawSubcommand = args[0]?.toLowerCase();
    const subcommand =
      rawSubcommand === "create"
        ? "add"
        : triggerAliases.includes(rawSubcommand)
          ? "trigger"
          : anyTriggerAliases.includes(rawSubcommand)
            ? "anytrigger"
            : botTriggerAliases.includes(rawSubcommand)
              ? "bottrigger"
              : editTriggerAliases.includes(rawSubcommand)
                ? "edittrigger"
                : regexAliases.includes(rawSubcommand)
                  ? "regex"
                  : contentAliases.includes(rawSubcommand)
                    ? "content"
                    : rawSubcommand;
    const prefix = db.prefix;

    switch (subcommand) {
      default:
        if (args[0]) {
          const tokens = tokenizeArgs(args.join(" "));
          const { tag, rest: remaining } = resolveTagArgs(db.tags, tokens);

          if (!tag) {
            return message.reply({
              embeds: [
                new EmbedBuilder()
                  .setDescription(
                    applyVars("Tag \"{name}\" not found.", { name: tokens.join(" ") })
                  )
                  .setColor("#FF0000"),
              ],
            });
          }

          const sourceArgs = parseMessageLink(remaining[0])
            ? [remaining.shift()]
            : [];

          return executeTag(client, message, db, tag, remaining, { sourceArgs });
        }

      case "help": {
        const embed = new EmbedBuilder()
          .setColor(db.theme)
          .setTitle("Tags - Help")
          .setDescription(
            [
              `**Creating Tags**`,
              `\`${prefix}tags add "my tag" text <content>\``,
              `\`${prefix}tags add <name> embed <description>\``,
              applyVars("For full styling, pass JSON instead: `{prefix}tags add rules embed {\"title\":\"Rules\",\"description\":\"Read me\",\"fields\":[{\"name\":\"Rule 1\",\"value\":\"Be kind\"}]}`", { prefix }),
              `\`${prefix}tags add <name> script <code block/script>\``,
              applyVars("Names can be more than one word: `{prefix}tags add \"my tag\" text Hello!`. You can also leave out the quotes. Quote the name if it contains `text`, `embed`, or `script`.", { prefix }),
              ``,
              `**Example (script):**`,
              `\`${prefix}tags add greet script\``,
              "```rune",
              'say("Hello", $user.username + "!")',
              "say(embed()",
              '  .title("Welcome")',
              '  .description("You are in " + $guild.name)',
              '  .color("blurple"))',
              "```",
              `**Using Tags**`,
              `\`${prefix}tags <name> [args...]\``,
              applyVars("\n**Triggers**: `{prefix}tags trigger <name>` runs the tag when only the name is sent. When you turn a tag into a Trigger word, the bot will use the tag's name as the word that is triggered and will reply with its tag.", { "prefix": db.prefix }),
              applyVars("\n**Anywhere trigger:** `{prefix}tags anytrigger <name>` runs the tag whenever its name appears anywhere in a message, not just on its own.\n\nReply to a message when using a tag to make `$message` point to the replied message.", { prefix }),
              applyVars("\n**Per-tag triggers:** `{prefix}tags bots <name> on|off` lets you allow or block bot messages for one tag. `{prefix}tags edits <name> on|off` also runs the tag when a message is edited (off by default). `{prefix}tags content <name> messages|embeds|both` chooses what can trigger it.", { prefix }),
              applyVars("\n**Regex triggers:** `{prefix}tags regex <name> /pattern/flags` sets a JavaScript regular expression for the trigger word. Trigger mode must match the whole message; anywhere mode searches inside messages and embeds. A bare pattern uses the existing/default `i` flag. Use `/pattern/` for case-sensitive matching.", { prefix }),
              ``,
              `**Managing**`,
              `\`${prefix}tags list\``,
              `\`${prefix}tags view <name>\``,
              `\`${prefix}tags edit <name>\``,
              `\`${prefix}tags remove <name>\``,
              `\`${prefix}tags trigger <name> on|off\``,
              `\`${prefix}tags anytrigger <name> on|off\``,
              `\`${prefix}tags bots <name> on|off\``,
              `\`${prefix}tags edits <name> on|off\``,
              `\`${prefix}tags content <name> messages|embeds|both\``,
              `**Script Context**`,
              "• `$user`, `$channel`, `$message`, `$guild`\n• `args` (array of arguments)\n• Full language: variables, functions, loops, embeds, random, regex, dates…",
              ``,
              "Learn more about Rune scripts here: [Rune Guide](https://functious.vercel.app/guides/rune)",
              "",
              dashboardHelpText(client, db, message.spaceId, "tags"),
            ].join("\n")
          );
        return message.reply({ embeds: [embed] });
      }

      case "regex": {
        const regexTokens = tokenizeArgs(args.slice(1).join(" "));

        if (!regexTokens.length) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Usage: `{prefix}tags regex <name> /pattern/flags`\nUse `{prefix}tags regex <name> clear` to remove it.", { prefix }))
                .setColor("#FF0000"),
            ],
          });
        }

        const { tag: regexTag, rest: regexRest } = resolveTagArgs(
          db.tags,
          regexTokens
        );

        if (!regexTag) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("Tag \"{name}\" not found.", { name: regexTokens.join(" ") })
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const rawPattern = regexRest.join(" ").trim();

        if (!rawPattern) {
          const current = regexTag.triggerRegex
            ? formatTriggerRegex(
                regexTag.triggerRegex,
                regexTag.triggerRegexFlags
              )
            : "No regex is set. The trigger uses the tag name.";

          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor(db.theme)
                .setTitle(applyVars("Trigger regex - {name}", { name: regexTag.name }))
                .setDescription(
                  `${current}\n\n\`${prefix}tags regex ${regexTag.name} /pattern/flags\``
                ),
            ],
          });
        }

        if (["clear", "reset", "off", "none"].includes(rawPattern.toLowerCase())) {
          const updatedTags = db.tags.map((tg) =>
            sameTag(tg, regexTag)
              ? { ...tg, triggerRegex: null, triggerRegexFlags: "i" }
              : tg
          );

          await client.database.updateGuild(message.spaceId, {
            tags: updatedTags,
          });

          await trackGuildUpdates(client, {
            guildId: message.spaceId,
            userId: message.author.id,
            existing: db,
            updates: { tags: updatedTags },
          });

          regexTag.triggerRegex = null;
          regexTag.triggerRegexFlags = "i";
          await refreshGuild(client, message.spaceId);

          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("`{name}` no longer uses a trigger regex. Its name will be used again.", { name: regexTag.name }))
                .setColor(db.theme),
            ],
          });
        }

        const literal = parseTriggerRegexLiteral(rawPattern);
        const pattern = literal ? literal.pattern : rawPattern;
        const flags = literal
          ? literal.flags
          : normalizeTriggerRegexFlags(regexTag.triggerRegexFlags);
        const checked = validateTriggerRegex(pattern, flags, db, client);

        if (checked.error) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("Invalid trigger regex: {error}\n\nUsage: `{prefix}tags regex <name> /pattern/flags`", { error: checked.error, prefix })
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const updatedTags = db.tags.map((tg) =>
          sameTag(tg, regexTag)
            ? {
                ...tg,
                triggerRegex: checked.value.pattern,
                triggerRegexFlags: checked.value.flags,
              }
            : tg
        );

        await client.database.updateGuild(message.spaceId, {
          tags: updatedTags,
        });

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { tags: updatedTags },
        });

        regexTag.triggerRegex = checked.value.pattern;
        regexTag.triggerRegexFlags = checked.value.flags;
        await refreshGuild(client, message.spaceId);

        const regexLabel = formatTriggerRegex(
          checked.value.pattern,
          checked.value.flags
        );
        const triggerHint =
          regexTag.trigger === true || regexTag.anyTrigger === true
            ? ""
            : `\n\n${applyVars("Use `{prefix}tags trigger {name} on` or `{prefix}tags anytrigger {name} on` to activate it.", {
                prefix,
                name: regexTag.name,
              })}`;

        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(
                `${applyVars("`{name}` now uses the trigger regex `{regex}`.", {
                  name: regexTag.name,
                  regex: regexLabel,
                })}${triggerHint}`
              )
              .setColor(db.theme),
          ],
        });
      }

      case "trigger": {
        const triggerTokens = tokenizeArgs(args.slice(1).join(" "));
        const target = triggerTokens[0];

        let value;

        if (!target) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Usage: `{prefix}tags trigger <name> on|off`", { prefix }))
                .setColor("#FF0000"),
            ],
          });
        }

        const truthy = ["on", "enable", "enabled", "true", "yes", "1"];
        const falsy = ["off", "disable", "disabled", "false", "no", "0"];
        const state = (bool) => (bool ? "on" : "off");

        const { tag: triggerTag, rest: triggerRest } = resolveTagArgs(
          db.tags,
          triggerTokens
        );
        value = triggerRest[0]?.toLowerCase();

        if (!triggerTag) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("Tag \"{name}\" not found.", { name: triggerTokens.join(" ") })
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const triggerRegexNote = triggerTag.triggerRegex
          ? `\n${applyVars("Active trigger regex: `{regex}`.", {
              regex: formatTriggerRegex(
                triggerTag.triggerRegex,
                triggerTag.triggerRegexFlags
              ),
            })}`
          : "";

        if (!value) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor(db.theme)
                .setTitle("Trigger Word")
                .setDescription(
                  `${applyVars("`{name}` is **{state}** as a trigger word.", {
                    name: triggerTag.name,
                    state: state(triggerTag.trigger === true),
                  })}${triggerRegexNote}\n\n\`${prefix}tags trigger ${triggerTag.name} on|off\``
                ),
            ],
          });
        }

        if (!truthy.includes(value) && !falsy.includes(value)) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  `Invalid option. Use \`on\` or \`off\`.\n\`${prefix}tags trigger ${triggerTag.name} on|off\``
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const enabled = truthy.includes(value);

        if ((triggerTag.trigger === true && triggerTag.anyTrigger !== true) === enabled) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("`{name}` is already **{state}** as a trigger word.", {
                    name: triggerTag.name,
                    state: state(enabled),
                  })
                )
                .setColor(db.theme),
            ],
          });
        }

        const updatedTags = db.tags.map((tg) =>
          tg.name.toLowerCase() === triggerTag.name.toLowerCase()
            ? enabled
              ? { ...tg, trigger: true, anyTrigger: false }
              : { ...tg, trigger: false }
            : tg
        );

        await client.database.updateGuild(message.spaceId, {
          tags: updatedTags,
        });

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { tags: updatedTags },
        });

        triggerTag.trigger = enabled;
        if (enabled) triggerTag.anyTrigger = false;
        await refreshGuild(client, message.spaceId);

        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(
                `${applyVars(enabled
                  ? "`{name}` is now a **trigger word**. Sending its name on its own will run it."
                  : "`{name}` is no longer a trigger word. Use `{prefix}tag {name}` instead.", { name: triggerTag.name })}${enabled ? triggerRegexNote : ""}`
              )
              .setColor(db.theme),
          ],
        });
      }

      case "anytrigger": {
        const anyTokens = tokenizeArgs(args.slice(1).join(" "));
        const target = anyTokens[0];
        const truthy = ["on", "enable", "enabled", "true", "yes", "1"];
        const falsy = ["off", "disable", "disabled", "false", "no", "0"];
        const state = (bool) => (bool ? "on" : "off");

        if (!target) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Usage: `{prefix}tags anytrigger <name> [on|off]`", { prefix }))
                .setColor("#FF0000"),
            ],
          });
        }

        const { tag: anyTag, rest: anyRest } = resolveTagArgs(
          db.tags,
          anyTokens
        );
        const value = anyRest[0]?.toLowerCase();

        if (!anyTag) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Tag \"{name}\" not found.", { name: anyTokens.join(" ") }))
                .setColor("#FF0000"),
            ],
          });
        }

        const anyRegexNote = anyTag.triggerRegex
          ? `\n${applyVars("Active trigger regex: `{regex}`.", {
              regex: formatTriggerRegex(
                anyTag.triggerRegex,
                anyTag.triggerRegexFlags
              ),
            })}`
          : "";

        if (value && !truthy.includes(value) && !falsy.includes(value)) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  `Invalid option. Use \`on\` or \`off\`.\n\`${prefix}tags anytrigger ${anyTag.name} on|off\``
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const enabled = value ? truthy.includes(value) : true;

        if ((anyTag.anyTrigger === true && anyTag.trigger !== true) === enabled) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("`{name}` is already **{state}** as an anywhere trigger.", {
                    name: anyTag.name,
                    state: state(enabled),
                  })
                )
                .setColor(db.theme),
            ],
          });
        }

        const updatedTags = db.tags.map((tg) =>
          tg.name.toLowerCase() === anyTag.name.toLowerCase()
            ? enabled
              ? { ...tg, anyTrigger: true, trigger: false }
              : { ...tg, anyTrigger: false }
            : tg
        );

        await client.database.updateGuild(message.spaceId, {
          tags: updatedTags,
        });

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { tags: updatedTags },
        });

        anyTag.anyTrigger = enabled;
        if (enabled) anyTag.trigger = false;
        await refreshGuild(client, message.spaceId);

        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(
                `${applyVars(enabled
                  ? "`{name}` will now run whenever its name appears anywhere in a message."
                  : "`{name}` will no longer run when its name appears in a message.", { name: anyTag.name })}${enabled ? anyRegexNote : ""}`
              )
              .setColor(db.theme),
          ],
        });
      }

      case "bottrigger": {
        const botTokens = tokenizeArgs(args.slice(1).join(" "));
        const truthy = ["on", "enable", "enabled", "true", "yes", "1"];
        const falsy = ["off", "disable", "disabled", "false", "no", "0"];
        const state = (bool) => (bool ? "on" : "off");

        if (!botTokens.length) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Usage: `{prefix}tags bots <name> on|off`", { prefix }))
                .setColor("#FF0000"),
            ],
          });
        }

        const { tag: botTag, rest: botRest } = resolveTagArgs(
          db.tags,
          botTokens
        );
        const value = botRest[0]?.toLowerCase();

        if (!botTag) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Tag \"{name}\" not found.", { name: botTokens.join(" ") }))
                .setColor("#FF0000"),
            ],
          });
        }

        const current = botTag.triggerBots !== false;

        if (!value) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor(db.theme)
                .setTitle("Bot triggering")
                .setDescription(
                  [
                    applyVars("`{name}` can be triggered by bots: **{state}**.", {
                      name: botTag.name,
                      state: state(current),
                    }),
                    "",
                    `\`${prefix}tags bots ${botTag.name} on|off\``,
                  ].join("\n")
                ),
            ],
          });
        }

        if (!truthy.includes(value) && !falsy.includes(value)) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  `Invalid option. Use \`on\` or \`off\`.\n\`${prefix}tags bots ${botTag.name} on|off\``
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const enabled = truthy.includes(value);

        if (current === enabled) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("`{name}` already has bot triggering **{state}**.", {
                    name: botTag.name,
                    state: state(enabled),
                  })
                )
                .setColor(db.theme),
            ],
          });
        }

        const updatedTags = db.tags.map((tg) =>
          sameTag(tg, botTag) ? { ...tg, triggerBots: enabled } : tg
        );

        await client.database.updateGuild(message.spaceId, {
          tags: updatedTags,
        });

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { tags: updatedTags },
        });

        botTag.triggerBots = enabled;
        await refreshGuild(client, message.spaceId);

        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(
                `${applyVars(enabled
                  ? "`{name}` now allows bot triggering."
                  : "Bots can no longer trigger `{name}`.", { name: botTag.name })}`
              )
              .setColor(db.theme),
          ],
        });
      }

      case "edittrigger": {
        const editTokens = tokenizeArgs(args.slice(1).join(" "));
        const truthy = ["on", "enable", "enabled", "true", "yes", "1"];
        const falsy = ["off", "disable", "disabled", "false", "no", "0"];
        const state = (bool) => (bool ? "on" : "off");

        if (!editTokens.length) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Usage: `{prefix}tags edits <name> on|off`", { prefix }))
                .setColor("#FF0000"),
            ],
          });
        }

        const { tag: editTag, rest: editRest } = resolveTagArgs(
          db.tags,
          editTokens
        );
        const value = editRest[0]?.toLowerCase();

        if (!editTag) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Tag \"{name}\" not found.", { name: editTokens.join(" ") }))
                .setColor("#FF0000"),
            ],
          });
        }

        const current = editTag.triggerEdits === true;

        if (!value) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor(db.theme)
                .setTitle("Edited message triggering")
                .setDescription(
                  [
                    applyVars("`{name}` can be triggered by edited messages: **{state}**.", {
                      name: editTag.name,
                      state: state(current),
                    }),
                    "",
                    `\`${prefix}tags edits ${editTag.name} on|off\``,
                  ].join("\n")
                ),
            ],
          });
        }

        if (!truthy.includes(value) && !falsy.includes(value)) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  `Invalid option. Use \`on\` or \`off\`.\n\`${prefix}tags edits ${editTag.name} on|off\``
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const enabled = truthy.includes(value);

        if (current === enabled) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("`{name}` already has edited message triggering **{state}**.", {
                    name: editTag.name,
                    state: state(enabled),
                  })
                )
                .setColor(db.theme),
            ],
          });
        }

        const updatedTags = db.tags.map((tg) =>
          sameTag(tg, editTag) ? { ...tg, triggerEdits: enabled } : tg
        );

        await client.database.updateGuild(message.spaceId, {
          tags: updatedTags,
        });

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { tags: updatedTags },
        });

        editTag.triggerEdits = enabled;
        await refreshGuild(client, message.spaceId);

        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(
                applyVars(enabled
                  ? "`{name}` will now run when its message is edited."
                  : "`{name}` will no longer run when a message is edited.", {
                  name: editTag.name,
                })
              )
              .setColor(db.theme),
          ],
        });
      }

      case "content": {
        const contentTokens = tokenizeArgs(args.slice(1).join(" "));

        if (!contentTokens.length) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Usage: `{prefix}tags content <name> messages|embeds|both`", { prefix }))
                .setColor("#FF0000"),
            ],
          });
        }

        const { tag: contentTag, rest: contentRest } = resolveTagArgs(
          db.tags,
          contentTokens
        );
        const value = contentRest[0]?.toLowerCase();

        if (!contentTag) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("Tag \"{name}\" not found.", { name: contentTokens.join(" ") })
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const current = normalizeTriggerContent(contentTag.triggerContent);

        if (!value) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setColor(db.theme)
                .setTitle("Trigger content")
                .setDescription(
                  `${applyVars("`{name}` triggers on: **{content}**.", {
                    name: contentTag.name,
                    content: triggerContentLabel(client, db, current),
                  })}\n\n\`${prefix}tags content ${contentTag.name} messages|embeds|both\``
                ),
            ],
          });
        }

        const next = parseTriggerContent(value);

        if (!next) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Choose `messages`, `embeds`, or `both`.\n\nUsage: `{prefix}tags content <name> messages|embeds|both`", { prefix }))
                .setColor("#FF0000"),
            ],
          });
        }

        if (current === next) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("`{name}` already triggers on **{content}**.", {
                    name: contentTag.name,
                    content: triggerContentLabel(client, db, next),
                  })
                )
                .setColor(db.theme),
            ],
          });
        }

        const updatedTags = db.tags.map((tg) =>
          sameTag(tg, contentTag) ? { ...tg, triggerContent: next } : tg
        );

        await client.database.updateGuild(message.spaceId, {
          tags: updatedTags,
        });

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { tags: updatedTags },
        });

        contentTag.triggerContent = next;
        await refreshGuild(client, message.spaceId);

        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(
                applyVars("`{name}` will now trigger on **{content}**.", {
                  name: contentTag.name,
                  content: triggerContentLabel(client, db, next),
                })
              )
              .setColor(db.theme),
          ],
        });
      }

      case "add": {
        const parsed = parseTagAdd(message, prefix);

        if (!parsed?.name) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  `Please provide a tag name.\nUsage: \`${prefix}tags add "my tag" text|embed|script <content>\``
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const tagName = parsed.name;

        if (!isValidTagName(tagName)) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription("Tag name must be 1–32 characters.")
                .setColor("#FF0000"),
            ],
          });
        }

        if (findTagByName(db.tags, tagName)) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("A tag with the name \"{name}\" already exists.", { name: tagName }))
                .setColor("#FF0000"),
            ],
          });
        }

        if ((db.tags?.length || 0) >= 50) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription("Maximum number of tags (50) reached for this space.")
                .setColor("#FF0000"),
            ],
          });
        }

        if (!parsed.type) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  `Please specify a tag type (text, embed, or script).\n\n` +
                    applyVars("For scripts, prefer:\n`{prefix}tags add mytag script`\n```\n// your code here\n```", { prefix })
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const tagType = parsed.type;
        if (!TAG_TYPES.includes(tagType)) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription("Invalid tag type. Must be \"text\", \"embed\", or \"script\".")
                .setColor("#FF0000"),
            ],
          });
        }

        const fenced = extractCodeBlock(parsed.rawContent);
        let content = fenced ? fenced.code : parsed.rawContent;

        if (!content.trim()) {
          const source = await resolveTagSource(client, message);
          content = sourceContent(source);
        }

        if (!content.trim()) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  tagType === "script" ? "Please provide the script." : "Please provide content for the tag."
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const limits = { text: 2000, embed: 6000, script: 12000 };
        if (content.length > limits[tagType]) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("Content too long (max {max} characters for {type}).", { max: limits[tagType], type: tagType })
                )
                .setColor("#FF0000"),
            ],
          });
        }

        if (tagType === "script") {
          const check = runTagSafe(content, buildTagContext(client, message, db, null, []));
          if (!check.ok) {
            return message.reply({
              embeds: [makeScriptErrorEmbed(client, db, check.error, content)],
            });
          }
        }

        let embedData = null;
        if (tagType === "embed") {
          const parsedEmbed = parseTagEmbedData(content, db.theme);
          if (parsedEmbed.error) {
            return message.reply({
              embeds: [
                new EmbedBuilder()
                  .setDescription(
                    parsedEmbed.error === "invalidJson"
                      ? "Invalid embed JSON. Use an object with keys like `title`, `description`, `color`, `author`, `footer`, `fields`, `image`, or `thumbnail`."
                      : "Please provide content for the tag."
                  )
                  .setColor("#FF0000"),
              ],
            });
          }
          embedData = parsedEmbed.value;
        }

        const newTag = {
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          name: tagName,
          type: tagType,
          content: tagType === "text" || tagType === "script" ? content : null,
          embedData,
          createdBy: message.author.id,
          createdAt: Date.now(),
          uses: 0,
          trigger: false,
          anyTrigger: false,
          triggerBots: true,
          triggerEdits: false,
          triggerRegex: null,
          triggerRegexFlags: "i",
          triggerContent: "both",
        };

        await client.database.updateGuild(message.spaceId, {
          tags: [...(db.tags || []), newTag],
        });

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { tags: [...(db.tags || []), newTag] },
        });

        await refreshGuild(client, message.spaceId);

        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(applyVars("Tag \"{name}\" created successfully ({type})!", { name: tagName, type: tagType }))
              .setColor(db.theme),
          ],
        });
      }

      case "remove": {
        const removeTokens = tokenizeArgs(args.slice(1).join(" "));

        if (!removeTokens.length) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  `Please provide a tag name to remove.\nUsage: \`${prefix}tags remove <name>\``
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const { tag: removedTag } = resolveTagArgs(db.tags, removeTokens);

        if (!removedTag) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  applyVars("Tag \"{name}\" not found.", { name: removeTokens.join(" ") })
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const tagIndex = db.tags.indexOf(removedTag);

        const confirmEmbed = new EmbedBuilder()
          .setColor(db.theme)
          .setDescription(applyVars("Are you sure you want to delete the tag \"{name}\"?", { name: removedTag.name }))
          .addFields(
            {
              name: "Type",
              value: typeLabel(client, db, removedTag.type),
              inline: true,
            },
            {
              name: "Uses",
              value: String(removedTag.uses || 0),
              inline: true,
            }
          );

        const confirmMsg = await message.reply({ embeds: [confirmEmbed] });
        await confirmMsg.react("✅");
        await confirmMsg.react("❌");

        const filter = (reaction, user) =>
          ["✅", "❌"].includes(reaction.emoji.name) && user.id === message.author.id;

        try {
          const collector = confirmMsg.createReactionCollector({ filter, time: 30000 });

          collector.on("collect", async (reaction) => {
            if (reaction.emoji.name === "✅") {
              const updatedTags = db.tags.filter((_, i) => i !== tagIndex);
              await client.database.updateGuild(message.spaceId, { tags: updatedTags });

              await trackGuildUpdates(client, {
                guildId: message.spaceId,
                userId: message.author.id,
                existing: db,
                updates: { tags: updatedTags },
              });

              await refreshGuild(client, message.spaceId);
              
              await confirmMsg.edit({
                embeds: [
                  new EmbedBuilder()
                    .setDescription(applyVars("Tag \"{name}\" has been deleted.", { name: removedTag.name }))
                    .setColor(db.theme),
                ],
              });
            } else {
              await confirmMsg.edit({
                embeds: [
                  new EmbedBuilder()
                    .setDescription("Tag deletion cancelled.")
                    .setColor(db.theme),
                ],
              });
            }
            await clearReactions(confirmMsg).catch(() => {});
            collector.stop();
          });

          collector.on("end", (_, reason) => {
            if (reason === "time") clearReactions(confirmMsg).catch(() => {});
          });
        } catch (err) {
          console.error("Error in reaction collector:", err);
        }
        break;
      }

      case "edit": {
        const editTokens = tokenizeArgs(args.slice(1).join(" "));

        if (!editTokens.length) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  `Please provide a tag name to edit.\nUsage: \`${prefix}tags edit <name>\``
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const { tag: editingTag } = resolveTagArgs(db.tags, editTokens);

        if (!editingTag) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Tag \"{name}\" not found.", { name: editTokens.join(" ") }))
                .setColor("#FF0000"),
            ],
          });
        }

        const editTagIndex = db.tags.indexOf(editingTag);

        const contentPreview =
          editingTag.type === "script" || editingTag.type === "text"
            ? (editingTag.content || "").substring(0, 350) +
              ((editingTag.content || "").length > 350 ? "…" : "")
            : (editingTag.embedData?.description || "").substring(0, 350) +
              ((editingTag.embedData?.description || "").length > 350 ? "…" : "");

        const menuEmbed = new EmbedBuilder()
          .setColor(db.theme)
          .setTitle(applyVars("Editing: {name}", { name: editingTag.name }))
          .setDescription(
            [
              `**Type:** ${typeLabel(client, db, editingTag.type)}`,
              `**Uses:** ${editingTag.uses || 0}`,
              `**Created:** <t:${Math.floor(editingTag.createdAt / 1000)}:R>`,
              ``,
              `**Content / Source:**`,
              "```",
              contentPreview || "(empty)",
              "```",
              ``,
              `**Options**`,
              `1️⃣ Change name`,
              `2️⃣ Edit content / source`,
              `3️⃣ Change type`,
              `❌ Cancel`,
            ].join("\n")
          );

        const menuMsg = await message.reply({ embeds: [menuEmbed] });
        await menuMsg.react("1️⃣");
        await menuMsg.react("2️⃣");
        await menuMsg.react("3️⃣");
        await menuMsg.react("❌");

        const editFilter = (reaction, user) =>
          ["1️⃣", "2️⃣", "3️⃣", "❌"].includes(reaction.emoji.name) &&
          user.id === message.author.id;

        try {
          const editCollector = menuMsg.createReactionCollector({
            filter: editFilter,
            time: 90000,
          });

          editCollector.on("collect", async (reaction) => {
            if (reaction.emoji.name === "1️⃣") {
              await clearReactions(menuMsg).catch(() => {});
              await menuMsg.edit({
                embeds: [
                  new EmbedBuilder()
                    .setColor(db.theme)
                    .setDescription("Reply with the new name (1–32 chars)."),
                ],
              });

              const nameCollector = message.room.createMessageCollector({
                filter: (m) => m.author.id === message.author.id,
                time: 60000,
                max: 1,
              });

              nameCollector.on("collect", async (m) => {
                const newName = normalizeTagName(m.content);
                if (!isValidTagName(newName)) {
                  return m.reply({
                    embeds: [
                      new EmbedBuilder()
                        .setDescription("Invalid name.")
                        .setColor("#FF0000"),
                    ],
                  });
                }
                if (
                  db.tags.some(
                    (tg) =>
                      tg !== editingTag &&
                      normalizeTagName(tg.name).toLowerCase() ===
                        newName.toLowerCase()
                  )
                ) {
                  return m.reply({
                    embeds: [
                      new EmbedBuilder()
                        .setDescription(applyVars("A tag with the name \"{name}\" already exists.", { name: newName }))
                        .setColor("#FF0000"),
                    ],
                  });
                }

                const updated = [...db.tags];
                updated[editTagIndex].name = newName;
                await client.database.updateGuild(message.spaceId, { tags: updated });

                await trackGuildUpdates(client, {
                  guildId: message.spaceId,
                  userId: message.author.id,
                  existing: db,
                  updates: { tags: updated },
                });

                await refreshGuild(client, message.spaceId);
                
                await menuMsg.edit({
                  embeds: [
                    new EmbedBuilder()
                      .setDescription(applyVars("Tag name changed to \"{name}\".", { name: newName }))
                      .setColor(db.theme),
                  ],
                });
              });
            }

            else if (reaction.emoji.name === "2️⃣") {
              await clearReactions(menuMsg).catch(() => {});

              const currentContent =
                editingTag.type === "embed"
                  ? JSON.stringify(editingTag.embedData ?? {}, null, 2)
                  : (editingTag.content || "");

              const maxPreview = 3400;
              const isTruncated = currentContent.length > maxPreview;
              const displayContent = isTruncated
                ? currentContent.slice(0, maxPreview) + "\n…"
                : currentContent || "(empty)";

              const lang = editingTag.type === "script" ? "fluxer" : "";

              await menuMsg.edit({
                embeds: [
                  new EmbedBuilder()
                    .setColor(db.theme)
                    .setTitle(applyVars("Edit content - {name}", { name: editingTag.name }))
                    .setDescription(
                      [
                        editingTag.type === "script"
                          ? "Reply with the new script. You can paste a full code block."
                          : editingTag.type === "embed"
                            ? "Reply with the new description, or a full embed JSON object."
                            : "Reply with the new content.",
                        "",
                        `**Current content:**`,
                        "```" + lang,
                        displayContent,
                        "```",
                        isTruncated ? `\n*The content was truncated because it's very long. Use the view command if you need the full version.*` : "",
                      ]
                        .filter(Boolean)
                        .join("\n")
                    ),
                ],
              });

              const contentCollector = message.room.createMessageCollector({
                filter: (m) => m.author.id === message.author.id,
                time: 180000,
                max: 1,
              });

              contentCollector.on("collect", async (m) => {
                let newContent = m.content.trim();
                const fenced = extractCodeBlock(newContent);
                if (fenced) newContent = fenced.code;

                if (editingTag.type === "script") {
                  const check = runTagSafe(newContent, buildTagContext(client, message, db, null, []));
                  if (!check.ok) {
                    return m.reply({
                      embeds: [makeScriptErrorEmbed(client, db, check.error, newContent)],
                    });
                  }
                }

                const updated = [...db.tags];
                if (editingTag.type === "text" || editingTag.type === "script") {
                  updated[editTagIndex].content = newContent;
                } else if (newContent.trim().startsWith("{")) {
                  const parsedEmbed = parseTagEmbedData(newContent, db.theme);
                  if (parsedEmbed.error) {
                    return m.reply({
                      embeds: [
                        new EmbedBuilder()
                          .setDescription("Invalid embed JSON. Use an object with keys like `title`, `description`, `color`, `author`, `footer`, `fields`, `image`, or `thumbnail`.")
                          .setColor("#FF0000"),
                      ],
                    });
                  }
                  updated[editTagIndex].embedData = parsedEmbed.value;
                } else {
                  updated[editTagIndex].embedData = {
                    ...(updated[editTagIndex].embedData || {}),
                    description: newContent,
                  };
                }

                await client.database.updateGuild(message.spaceId, { tags: updated });

                await trackGuildUpdates(client, {
                  guildId: message.spaceId,
                  userId: message.author.id,
                  existing: db,
                  updates: { tags: updated },
                });

                await refreshGuild(client, message.spaceId);
                
                await menuMsg.edit({
                  embeds: [
                    new EmbedBuilder()
                      .setDescription("Tag content updated successfully.")
                      .setColor(db.theme),
                  ],
                });
              });
            }

            else if (reaction.emoji.name === "3️⃣") {
              await clearReactions(menuMsg).catch(() => {});

              const typeEmbed = new EmbedBuilder()
                .setColor(db.theme)
                .setTitle(applyVars("Change type - {name}", { name: editingTag.name }))
                .setDescription(
                  [
                    applyVars("Current type: **{type}**", { type: typeLabel(client, db, editingTag.type) }),
                    ``,
                    "Pick the new type for this tag. Existing content will be preserved where possible.",
                    ``,
                    `📝 **Text**`,
                    "Plain message content. Simple and reliable - just sends the text when the tag is used.",
                    ``,
                    `📄 **Embed**`,
                    "Sends a styled embed with a title, description, color, author, footer, images, and fields. Great for announcements or cleaner replies.",
                    ``,
                    `⚡ **Script**`,
                    "Full scripting power. Can use variables, logic, embeds, and dynamic responses based on who runs the tag.",
                    ``,
                    "React with the type you want, or ❌ to cancel.",
                  ].join("\n")
                );

              await menuMsg.edit({ embeds: [typeEmbed] });
              await menuMsg.react("📝");
              await menuMsg.react("📄");
              await menuMsg.react("⚡");
              await menuMsg.react("❌");

              const typeFilter = (reaction, user) =>
                ["📝", "📄", "⚡", "❌"].includes(reaction.emoji.name) &&
                user.id === message.author.id;

              const typeCollector = menuMsg.createReactionCollector({
                filter: typeFilter,
                time: 60000,
                max: 1,
              });

              typeCollector.on("collect", async (typeReaction) => {
                if (typeReaction.emoji.name === "❌") {
                  await clearReactions(menuMsg).catch(() => {});
                  await menuMsg.edit({
                    embeds: [
                      new EmbedBuilder()
                        .setDescription("Type change cancelled.")
                        .setColor(db.theme),
                    ],
                  });
                  return;
                }

                const typeMap = {
                  "📝": "text",
                  "📄": "embed",
                  "⚡": "script",
                };
                const next = typeMap[typeReaction.emoji.name];

                if (!next || next === editingTag.type) {
                  await clearReactions(menuMsg).catch(() => {});
                  await menuMsg.edit({
                    embeds: [
                      new EmbedBuilder()
                        .setDescription(
                          next === editingTag.type
                            ? applyVars("Tag is already **{type}**. No changes made.", { type: next })
                            : "Invalid selection."
                        )
                        .setColor(db.theme),
                    ],
                  });
                  return;
                }

                const updated = [...db.tags];
                const cur = updated[editTagIndex];

                if (cur.type === "text" && next === "embed") {
                  cur.embedData = {
                    description: cur.content || "",
                    color: db.theme,
                  };
                  cur.content = null;
                } else if (cur.type === "text" && next === "script") {
                } else if (cur.type === "embed" && next === "text") {
                  cur.content = cur.embedData?.description || "";
                  cur.embedData = null;
                } else if (cur.type === "embed" && next === "script") {
                  cur.content = cur.embedData?.description || "";
                  cur.embedData = null;
                } else if (cur.type === "script" && next === "text") {
                } else if (cur.type === "script" && next === "embed") {
                  cur.embedData = {
                    description: cur.content || "",
                    color: db.theme,
                  };
                  cur.content = null;
                }

                cur.type = next;
                await client.database.updateGuild(message.spaceId, { tags: updated });

                await trackGuildUpdates(client, {
                  guildId: message.spaceId,
                  userId: message.author.id,
                  existing: db,
                  updates: { tags: updated },
                });

                await refreshGuild(client, message.spaceId);

                await clearReactions(menuMsg).catch(() => {});
                await menuMsg.edit({
                  embeds: [
                    new EmbedBuilder()
                      .setDescription(
                        applyVars("Type of **{name}** changed to **{type}**.", {
                          name: cur.name,
                          type: typeLabel(client, db, next),
                        })
                      )
                      .setColor(db.theme),
                  ],
                });
              });

              typeCollector.on("end", (_, reason) => {
                if (reason === "time") {
                  clearReactions(menuMsg).catch(() => {});
                }
              });
            }

            else if (reaction.emoji.name === "❌") {
              await clearReactions(menuMsg).catch(() => {});
              await menuMsg.edit({
                embeds: [
                  new EmbedBuilder()
                    .setDescription("Edit cancelled.")
                    .setColor(db.theme),
                ],
              });
            }

            editCollector.stop();
          });

          editCollector.on("end", (_, reason) => {
            if (reason === "time") clearReactions(menuMsg).catch(() => {});
          });
        } catch (err) {
          console.error("Error in edit collector:", err);
        }
        break;
      }

      case "view": {
        const viewTokens = tokenizeArgs(args.slice(1).join(" "));

        if (!viewTokens.length) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(
                  `Please provide a tag name to view.\nUsage: \`${prefix}tags view <name>\``
                )
                .setColor("#FF0000"),
            ],
          });
        }

        const { tag: viewTag } = resolveTagArgs(db.tags, viewTokens);

        if (!viewTag) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Tag \"{name}\" not found.", { name: viewTokens.join(" ") }))
                .setColor("#FF0000"),
            ],
          });
        }

        const viewEmbed = new EmbedBuilder()
          .setColor(db.theme)
          .setTitle(applyVars("Tag: {name}", { name: viewTag.name }))
          .addFields(
            {
              name: "Type",
              value: typeLabel(client, db, viewTag.type),
              inline: true,
            },
            {
              name: "Trigger word",
              value: viewTag.trigger === true ? "on" : "off",
              inline: true,
            },
            {
              name: "Anywhere trigger",
              value: viewTag.anyTrigger === true ? "on" : "off",
              inline: true,
            },
            {
              name: "Bot triggering",
              value: viewTag.triggerBots !== false ? "on" : "off",
              inline: true,
            },
            {
              name: "Edited message triggering",
              value: viewTag.triggerEdits === true ? "on" : "off",
              inline: true,
            },
            {
              name: "Trigger content",
              value: triggerContentLabel(client, db, viewTag.triggerContent),
              inline: true,
            },
            {
              name: "Trigger regex",
              value: viewTag.triggerRegex
                ? `\`${formatTriggerRegex(
                    viewTag.triggerRegex,
                    viewTag.triggerRegexFlags
                  )}\``
                : "No regex is set. The trigger uses the tag name.",
              inline: false,
            },
            {
              name: "Uses",
              value: String(viewTag.uses || 0),
              inline: true,
            },
            {
              name: "Created by",
              value: `<@${viewTag.createdBy}>`,
              inline: true,
            },
            {
              name: "Created",
              value: `<t:${Math.floor(viewTag.createdAt / 1000)}:F>`,
              inline: true,
            }
          );

        if (viewTag.type === "text" || viewTag.type === "script") {
          const src = viewTag.content || "";
          viewEmbed.addFields({
            name: viewTag.type === "script" ? "Source" : "Content",
            value:
              "```" +
              (viewTag.type === "script" ? "fluxer\n" : "\n") +
              src.substring(0, 1000) +
              (src.length > 1000 ? "\n…" : "") +
              "\n```",
          });
        } else {
          const data = viewTag.embedData || {};
          if (data.title) {
            viewEmbed.addFields({
              name: "Title",
              value: String(data.title).substring(0, 256),
            });
          }
          viewEmbed.addFields({
            name: "Description",
            value: (data.description || "").substring(0, 1024) || "-",
          });
          if (data.author?.name) {
            viewEmbed.addFields({
              name: "Author",
              value: String(data.author.name).substring(0, 256),
            });
          }
          if (data.footer?.text) {
            viewEmbed.addFields({
              name: "Footer",
              value: String(data.footer.text).substring(0, 1024),
            });
          }
          if (Array.isArray(data.fields) && data.fields.length) {
            viewEmbed.addFields({
              name: "Fields",
              value: String(data.fields.length),
            });
          }
        }

        return message.reply({ embeds: [viewEmbed] });
      }

      case "list": {
        if (!db.tags || db.tags.length === 0) {
          return message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription("No tags found in this space.")
                .setColor("#FF0000"),
            ],
          });
        }

        const tagsPerPage = 10;
        const pages = [];

        for (let i = 0; i < db.tags.length; i += tagsPerPage) {
          const pageTags = db.tags.slice(i, i + tagsPerPage);
          const listItems = pageTags
            .map((tag, idx) =>
              applyVars("**{n}.** {name} - {uses} uses ({emoji})", {
                n: i + idx + 1,
                name: [
                  tag.name,
                  tag.trigger === true ? "🔔" : null,
                  tag.anyTrigger === true ? "🌐" : null,
                  tag.triggerRegex ? "🧩" : null,
                ]
                  .filter(Boolean)
                  .join(" "),
                uses: tag.uses || 0,
                emoji: typeEmoji(tag.type),
              })
            )
            .join("\n");
          const legend = new Set();

          for (const tag of pageTags) {
            legend.add(`${typeEmoji(tag.type)} ${tag.type === "text" ? "Text" : tag.type === "embed" ? "Embed" : tag.type === "script" ? "Script" : tag.type}`);
            if (tag.trigger === true) legend.add(`🔔 Trigger word`);
            if (tag.anyTrigger === true) legend.add(`🌐 Anywhere trigger`);
            if (tag.triggerRegex) legend.add(`🧩 Trigger regex`);
          }

          const pageEmbed = new EmbedBuilder()
            .setColor(db.theme)
            .setTitle("Space Tags")
            .setDescription(
              `${listItems}\n\n${applyVars("**Legend:** {items}", {
                items: [...legend].join(" · "),
              })}`
            );
          pages.push(pageEmbed);
        }

        const paginator = new Paginator({
          user: message.author.id,
          client,
          timeout: 60000,
        });

        pages.forEach((p) => paginator.add(p));
        await paginator.start(message.room.id);
        break;
      }
    }
  },
};

export default tagsModule;
