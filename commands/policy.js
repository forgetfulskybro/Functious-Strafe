import { clearReactions, removeReactionEmoji, removeReaction } from '../functions/reactionActions.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder, PermissionFlagsBits } from '@strafechat/strafe.js';
import * as __req1 from '../api/trackSettings.js';
const {trackGuildUpdates} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from '../functions/commandPolicies.js';
const {MAX_COOLDOWN_MS, effectiveCooldownMs, formatCooldown, getConfigurableCommands, getPolicy, globalCooldownMs, hasPolicy, removePolicy, updatePolicy,} = { ...(__req2.default ?? {}), ...__req2 };
import * as __req3 from '../functions/dashboardHelp.js';

import { applyVars } from '../functions/text.js';
const {dashboardHelpText} = { ...(__req3.default ?? {}), ...__req3 };

const MENU_TIMEOUT = 5 * 60 * 1000;
const INPUT_TIMEOUT = 60 * 1000;
const BACK = "◀️";
const CLOSE = "❌";
const TOGGLE = "🔁";
const CHANNELS = "📢";
const ROLES = "🎭";
const COOLDOWN = "⏱️";
const CLEANUP = "🧹";
const RESET = "♻️";
const CONFIRM = "✅";

function toArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value.values === "function") return [...value.values()];
  if (typeof value[Symbol.iterator] === "function") return [...value];
  return [];
}

function cooldownLabel(ms) {
  return ms > 0 ? formatCooldown(ms) : "none";
}

export default {
  config: {
    name: "policy",
    usage: "<command>",
    descriptionKey: "policies",
    cooldown: 3000,
    available: true,
    permissions: {
      name: "Manage Guild",
      bitField: PermissionFlagsBits.ManageSpace,
    },
    aliases: ["policies", "commandpolicy", "commandpolicies", "cmdpolicy"],
  },

  run: async (client, message, args, db) => {
    const guildId = message.spaceId ?? message.space?.id;
    if (!guildId || !message.space) return;

    const commands = getConfigurableCommands(client);
    const byName = new Map(
      commands.map((command) => [command.config.name, command])
    );
    const prefix = db.prefix;
    const requested = String(args[0] ?? "").trim().toLowerCase();

    function buildHelpEmbed() {
      return new EmbedBuilder()
        .setColor(db.theme)
        .setTitle("Command Policies")
        .setDescription(
          [
            "Configure command availability, allowed channels and roles, cooldowns, and invocation cleanup.",
            "",
            applyVars("**Usage:** `{prefix}policy <command>`", { prefix }),
            applyVars("**Example:** `{prefix}policy giveaway`", { prefix }),
            "",
            "**You can configure:**",
            "• Whether the command is enabled",
            "• Allowed text channels",
            "• Allowed roles",
            "• A custom cooldown",
            "• Whether the trigger message is deleted",
            "",
            applyVars("Use `{prefix}help` to find a command name, then run `{prefix}policy <command>` to open its menu.", { prefix }),
            "",
            "Channel, role, and cooldown settings are entered by sending a message. The bot will try to delete it after reading.",
            "",
            dashboardHelpText(client, db, message.spaceId, "configuration?tab=policies"),
          ].join("\n")
        )
        .setFooter({
          text: "Policies apply to everyone, including owners.",
        });
    }

    if (!requested) {
      return message.reply({
        embeds: [buildHelpEmbed()],      });
    }

    const match = commands.find(
      (command) =>
        command.config.name === requested ||
        (Array.isArray(command.config.aliases) &&
          command.config.aliases.includes(requested))
    );

    if (!match) {
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor("#FF0000")
            .setDescription(
              applyVars("No configurable command matches `{input}`.\n\nUse `{prefix}policy <command>` to choose a command. You can find command names with `{prefix}help`.", { input: args[0], prefix })
            ),
        ],      });
    }

    let settings = Array.isArray(db.commandSettings)
      ? db.commandSettings
      : [];
    let channelOptions = null;
    let roleOptions = null;
    let view = "editor";
    const selectedName = match.config.name;
    let notice = "";
    let busy = false;
    let collector;
    let inputCollector;

    function getSelectedCommand() {
      return selectedName ? byName.get(selectedName) ?? null : null;
    }

    function getSelectedPolicy() {
      const command = getSelectedCommand();
      return command ? getPolicy(settings, command) : null;
    }

    async function ensureChannels() {
      if (channelOptions !== null) return channelOptions;

      let channels = [];
      try {
        channels = toArray(await message.space.rooms.fetch());
      } catch {}
      if (!channels.length) channels = toArray(message.space.rooms);

      channelOptions = channels
        .filter((channel) => Number(channel?.type) === 3 && channel?.id)
        .map((channel) => ({
          id: String(channel.id),
          name: String(channel.name ?? channel.id),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));

      return channelOptions;
    }

    async function ensureRoles() {
      if (roleOptions !== null) return roleOptions;

      let roles = [];
      try {
        roles = toArray(await message.space.roles.fetch());
      } catch {}
      if (!roles.length) roles = toArray(message.space.roles);

      roleOptions = roles
        .filter(
          (role) =>
            role?.id &&
            role.name !== "@everyone" &&
            String(role.id) !== String(message.space.id)
        )
        .map((role) => ({
          id: String(role.id),
          name: String(role.name ?? role.id),
          position: Number(role.position) || 0,
        }))
        .sort(
          (a, b) =>
            b.position - a.position || a.name.localeCompare(b.name)
        );

      return roleOptions;
    }

    function formatChannelSelection(ids) {
      if (!ids.length) return "All text channels";
      const shown = ids
        .slice(0, 5)
        .map((id) => `<#${id}>`)
        .join(", ");
      return `${shown}${
        ids.length > 5 ? applyVars(" +{count} more", { count: ids.length - 5 }) : ""
      }`;
    }

    function formatRoleSelection(ids) {
      if (!ids.length) return "No role requirement";
      const shown = ids
        .slice(0, 5)
        .map((id) => `<@&${id}>`)
        .join(", ");
      return `${shown}${
        ids.length > 5 ? applyVars(" +{count} more", { count: ids.length - 5 }) : ""
      }`;
    }

    function cleanSelector(value) {
      const text = String(value ?? "").trim();
      const channelMention = /^<#([^>]+)>$/.exec(text);
      if (channelMention) return channelMention[1].trim();
      const roleMention = /^<@&([^>]+)>$/.exec(text);
      if (roleMention) return roleMention[1].trim();
      if (text.startsWith("#")) return text.slice(1).trim();
      if (text.startsWith("@")) return text.slice(1).trim();
      return text;
    }

    function splitSelectors(value) {
      return String(value ?? "")
        .split(/[\n,]+/)
        .map((part) => part.trim())
        .filter(Boolean);
    }

    function findOption(options, value) {
      const token = cleanSelector(value);
      if (!token) return null;

      const byId = options.find((option) => option.id === token);
      if (byId) return byId;

      const lower = token.toLowerCase();
      const exact = options.find(
        (option) => option.name.toLowerCase() === lower
      );
      if (exact) return exact;

      const partial = options.filter((option) =>
        option.name.toLowerCase().startsWith(lower)
      );
      return partial.length === 1 ? partial[0] : null;
    }

    function missingSelectorNotice(kind, values) {
      const shown = values
        .slice(0, 3)
        .map((value) => `\`${String(value).replace(/`/g, "'")}\``)
        .join(", ");
      const extra =
        values.length > 3
          ? applyVars(" and {count} more", { count: values.length - 3 })
          : "";
      return applyVars(kind === "channels"
        ? (values.length === 1
          ? "Could not find channel {values}{extra}."
          : "Could not find channels {values}{extra}.")
        : (values.length === 1
          ? "Could not find role {values}{extra}."
          : "Could not find roles {values}{extra}."), {
        values: shown,
        extra,
      });
    }

    function parseCooldownInput(value) {
      const text = String(value ?? "").trim().toLowerCase();
      if (!text) return { ok: false };
      if (["default", "global", "none", "reset", "off"].includes(text)) {
        return { ok: true, cooldownMs: null };
      }
      if (/^\d+(?:\.\d+)?$/.test(text)) {
        return { ok: true, cooldownMs: Math.round(Number(text) * 1000) };
      }

      const pattern =
        /(\d+(?:\.\d+)?)\s*(milliseconds?|ms|seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d)\b/gi;
      let total = 0;
      let matched = false;
      let cursor = 0;
      let match;

      while ((match = pattern.exec(text))) {
        if (text.slice(cursor, match.index).trim()) return { ok: false };
        matched = true;

        const amount = Number(match[1]);
        const unit = match[2].toLowerCase();
        const factor =
          unit === "ms" || unit.startsWith("millisecond")
            ? 1
            : unit === "s" || unit.startsWith("sec")
              ? 1000
              : unit === "m" || unit.startsWith("min")
                ? 60 * 1000
                : unit === "h" ||
                    unit.startsWith("hr") ||
                    unit.startsWith("hour")
                  ? 60 * 60 * 1000
                  : 24 * 60 * 60 * 1000;

        total += amount * factor;
        cursor = pattern.lastIndex;
      }

      if (!matched || text.slice(cursor).trim()) {
        return { ok: false };
      }
      return { ok: true, cooldownMs: total > 0 ? Math.round(total) : null };
    }

    function withNotice(lines) {
      return notice ? [`> ${notice}`, "", ...lines] : lines;
    }

    function buildEditorEmbed() {
      const command = getSelectedCommand();
      if (!command) return buildHelpEmbed();

      const policy = getPolicy(settings, command);
      const global = globalCooldownMs(command);
      const effective = effectiveCooldownMs(policy, command);
      const globalLabel = cooldownLabel(global);
      const cooldownText =
        policy.cooldownMs == null
          ? applyVars("Global ({cooldown})", { cooldown: globalLabel })
          : applyVars("{cooldown} (custom)", {
              cooldown: cooldownLabel(effective),
            });

      const lines = withNotice([
        applyVars("**Status:** {status}", {
          status: policy.enabled ? "Enabled" : "Disabled",
        }),
        applyVars("**Allowed channels:** {channels}", {
          channels: formatChannelSelection(policy.allowedChannels),
        }),
        applyVars("**Allowed roles:** {roles}", {
          roles: formatRoleSelection(policy.allowedRoles),
        }),
        applyVars("**Cooldown:** {cooldown}", { cooldown: cooldownText }),
        applyVars("**Invocation cleanup:** {cleanup}", {
          cleanup: policy.deleteInvocation
            ? "Delete the trigger message"
            : "Keep the trigger message",
        }),
        "",
        "**Configure**",
        `${TOGGLE} Toggle enabled`,
        `${CHANNELS} Allowed channels`,
        `${ROLES} Allowed roles`,
        `${COOLDOWN} Custom cooldown`,
        `${CLEANUP} Toggle invocation cleanup`,
      ]);

      if (hasPolicy(settings, command)) {
        lines.push(`${RESET} Reset to defaults`);
      }
      lines.push(`${CLOSE} Close`);

      return new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(
          applyVars("Command policy: {command}", {
            command: `${db.prefix}${command.config.name}`,
          })
        )
        .setDescription(lines.join("\n").slice(0, 4096));
    }

    function buildInputEmbed(kind) {
      const command = getSelectedCommand();
      if (!command) return buildHelpEmbed();

      const policy = getPolicy(settings, command);
      const isChannels = kind === "channels";
      const isRoles = kind === "roles";
      const global = globalCooldownMs(command);
      const effective = effectiveCooldownMs(policy, command);
      const globalLabel = cooldownLabel(global);
      const current =
        policy.cooldownMs == null
          ? applyVars("Global ({cooldown})", { cooldown: globalLabel })
          : applyVars("{cooldown} (custom)", {
              cooldown: cooldownLabel(effective),
            });

      const lines = withNotice(
        isChannels
          ? [
              "Send the channel name, ID, or a #channel mention.",
              "Separate multiple channels with commas; this replaces the current selection.",
              "Send `*` to allow every text channel.",
              "",
              applyVars("**Current:** {value}", {
                value: formatChannelSelection(policy.allowedChannels),
              }),
            ]
          : isRoles
            ? [
                "Send the role name, ID, or an @role mention.",
                "Separate multiple roles with commas; this replaces the current selection.",
                "Send `*` to remove the role requirement.",
                "",
                applyVars("**Current:** {value}", {
                  value: formatRoleSelection(policy.allowedRoles),
                }),
              ]
            : [
                "Send a cooldown such as `45s`, `2m`, `1h`, or `1m 30s`.",
                "Send `default` to use the global cooldown.",
                "",
                applyVars("**Global cooldown:** {cooldown}", { cooldown: globalLabel }),
                applyVars("**Current cooldown:** {cooldown}", { cooldown: current }),
                applyVars("**Minimum:** {cooldown}", { cooldown: globalLabel }),
                applyVars("**Maximum:** {cooldown}", {
                  cooldown: formatCooldown(MAX_COOLDOWN_MS),
                }),
              ]
      );

      lines.push("", "Use the reactions below to go back or close.");

      return new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(
          applyVars(
            isChannels
              ? "Allowed channels - {command}"
              : isRoles
                ? "Allowed roles - {command}"
                : "Cooldown - {command}",
            { command: `${db.prefix}${command.config.name}` }
          )
        )
        .setDescription(lines.join("\n").slice(0, 4096))
        .setFooter({
          text: applyVars("Waiting {seconds}s for a message. The bot will try to delete it after reading.", { seconds: INPUT_TIMEOUT / 1000 }),
        });
    }

    function buildResetEmbed() {
      const command = getSelectedCommand();
      if (!command) return buildHelpEmbed();

      return new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(
          applyVars("Reset policy - {command}", {
            command: `${db.prefix}${command.config.name}`,
          })
        )
        .setDescription(
          [
            "Reset this command's policy to its defaults?",
            "",
            "This enables the command, allows all text channels, removes the role requirement, uses the global cooldown, and keeps the trigger message.",
            "",
            `${CONFIRM} Reset to defaults`,
            `${CLOSE} Cancel`,
          ].join("\n")
        )
        .setFooter({ text: "This only affects this command." });
    }

    function buildCurrentEmbed() {
      if (view === "channels" || view === "roles" || view === "cooldown") {
        return buildInputEmbed(view);
      }
      if (view === "reset") return buildResetEmbed();
      return buildEditorEmbed();
    }

    function getReactions() {
      if (view === "editor") {
        const reactions = [TOGGLE, CHANNELS, ROLES, COOLDOWN, CLEANUP];
        const command = getSelectedCommand();
        if (command && hasPolicy(settings, command)) reactions.push(RESET);
        reactions.push(CLOSE);
        return reactions;
      }

      if (view === "channels" || view === "roles" || view === "cooldown") {
        return [BACK, CLOSE];
      }

      if (view === "reset") return [CONFIRM, CLOSE];

      return [CLOSE];
    }

    async function persist(next) {
      const previous = settings;
      await client.database.updateGuild(guildId, {
        commandSettings: next,
      });

      settings = next;
      db.commandSettings = next;

      await trackGuildUpdates(client, {
        guildId,
        userId: message.author.id,
        existing: { ...db, commandSettings: previous },
        updates: { commandSettings: next },
      }).catch(() => {});
    }

    async function patchSelected(patch) {
      const command = getSelectedCommand();
      if (!command) throw new Error("No command selected");
      await persist(updatePolicy(settings, command, patch));
    }

    async function applyInput(kind, content) {
      const command = getSelectedCommand();
      if (!command) return false;

      if (kind === "cooldown") {
        const parsed = parseCooldownInput(content);
        if (!parsed.ok) {
          notice = "Send a cooldown like `45s`, `2m`, or `1h 30s`, or send `default`.";
          return false;
        }

        const global = globalCooldownMs(command);
        const globalLabel = cooldownLabel(global);
        let next = parsed.cooldownMs;
        if (next === null || next <= 0) {
          next = null;
          notice = applyVars("Using the global cooldown ({cooldown}).", { cooldown: globalLabel });
        } else if (next < global) {
          next = null;
          notice = applyVars("That is below the global minimum, so the global cooldown ({cooldown}) will be used.", { cooldown: globalLabel });
        } else if (next > MAX_COOLDOWN_MS) {
          next = MAX_COOLDOWN_MS;
          notice = applyVars("Cooldowns cannot be longer than {max}, so the maximum will be used.", {
            max: formatCooldown(MAX_COOLDOWN_MS),
          });
        } else if (next === global) {
          next = null;
          notice = applyVars("Using the global cooldown ({cooldown}).", { cooldown: globalLabel });
        } else {
          notice = applyVars("Cooldown set to {cooldown}.", {
            cooldown: formatCooldown(next),
          });
        }

        await patchSelected({ cooldownMs: next });
        return true;
      }

      const isChannels = kind === "channels";
      const options = isChannels ? await ensureChannels() : await ensureRoles();
      const tokens = splitSelectors(content);

      if (!tokens.length) {
        notice = "Send at least one value.";
        return false;
      }

      if (tokens.length === 1 && tokens[0] === "*") {
        await patchSelected(
          isChannels ? { allowedChannels: [] } : { allowedRoles: [] }
        );
        notice = isChannels
          ? "All text channels are allowed."
          : "The role requirement was removed.";
        return true;
      }

      const ids = [];
      const missing = [];
      for (const token of tokens) {
        const option = findOption(options, token);
        if (!option) {
          missing.push(token);
          continue;
        }
        if (!ids.includes(option.id)) ids.push(option.id);
      }

      if (missing.length) {
        notice = missingSelectorNotice(kind, missing);
        return false;
      }

      await patchSelected(
        isChannels ? { allowedChannels: ids } : { allowedRoles: ids }
      );
      notice = isChannels
        ? applyVars("Allowed channels updated: {channels}.", {
            channels: formatChannelSelection(ids),
          })
        : applyVars("Allowed roles updated: {roles}.", { roles: formatRoleSelection(ids) });
      return true;
    }

    let menuMsg;
    const currentReactions = new Set();

    async function syncReactions() {
      const desired = new Set(getReactions());

      for (const emoji of [...currentReactions]) {
        if (desired.has(emoji)) continue;
        try {
          await removeReactionEmoji(menuMsg, emoji);
          currentReactions.delete(emoji);
        } catch {}
      }

      for (const emoji of desired) {
        if (currentReactions.has(emoji)) continue;
        try {
          await menuMsg.react(emoji);
          currentReactions.add(emoji);
        } catch {}
      }
    }

    function stopInputCollector(reason = "done") {
      const active = inputCollector;
      if (!active) return;
      inputCollector = null;
      active.stop(reason);
    }

    function startInputCollector(kind) {
      if (!message.room?.createMessageCollector) {
        view = "editor";
        notice = "This channel cannot accept text input.";
        render().catch(() => {});
        return;
      }

      let active;
      try {
        active = message.room.createMessageCollector({
          filter: (input) =>
            input.author?.id === message.author.id && !input.author.bot,
          time: INPUT_TIMEOUT,
        });
      } catch (error) {
        console.error("[policy] message collector:", error);
        view = "editor";
        notice = "Could not start listening for a message.";
        render().catch(() => {});
        return;
      }

      inputCollector = active;
      active.on("collect", async (input) => {
        const content = String(input.content ?? "").trim();
        await input.delete().catch(() => {});
        if (view !== kind || inputCollector !== active || busy) return;

        if (!content) {
          notice = "Send a text message with the value.";
          await render().catch(() => {});
          return;
        }

        busy = true;
        try {
          const applied = await applyInput(kind, content);
          if (applied) {
            stopInputCollector("done");
            view = "editor";
          }
          await render();
        } catch (error) {
          console.error("[policy] input handler:", error);
          notice = "Something went wrong while saving that setting.";
          await render().catch(() => {});
        } finally {
          busy = false;
        }
      });

      active.on("end", (_, reason) => {
        if (inputCollector !== active) return;
        inputCollector = null;
        if (reason !== "time" || view !== kind) return;
        view = "editor";
        notice = "No value was received in time. Click a setting to try again.";
        render().catch(() => {});
      });
    }

    async function openInput(kind) {
      stopInputCollector("replaced");
      view = kind;
      notice = "";
      const shown = await render();
      if (shown) startInputCollector(kind);
    }

    async function render() {
      try {
        await menuMsg.edit({
          embeds: [buildCurrentEmbed()],        });
      } catch {
        stopInputCollector("deleted");
        collector?.stop("deleted");
        return false;
      }
      await syncReactions();
      return true;
    }

    async function close() {
      stopInputCollector("closed");
      collector?.stop("closed");
      await clearReactions(menuMsg).catch(() => {});
      currentReactions.clear();
      await menuMsg
        .edit({
          embeds: [
            new EmbedBuilder()
              .setColor(db.theme)
              .setDescription("Command policy editor closed."),
          ],        })
        .catch(() => {});
    }

    async function handleReaction(emoji) {
      const command = getSelectedCommand();
      const policy = getSelectedPolicy();

      if (view === "editor") {
        if (!command || !policy) return close();

        if (emoji === CLOSE) return close();
        if (emoji === TOGGLE) {
          await patchSelected({ enabled: !policy.enabled });
          await render();
          return;
        }
        if (emoji === CHANNELS) {
          await openInput("channels");
          return;
        }
        if (emoji === ROLES) {
          await openInput("roles");
          return;
        }
        if (emoji === COOLDOWN) {
          await openInput("cooldown");
          return;
        }
        if (emoji === CLEANUP) {
          await patchSelected({
            deleteInvocation: !policy.deleteInvocation,
          });
          await render();
          return;
        }
        if (emoji === RESET && hasPolicy(settings, command)) {
          view = "reset";
          await render();
        }
        return;
      }

      if (view === "channels" || view === "roles" || view === "cooldown") {
        if (!command || !policy) return close();

        if (emoji === CLOSE) return close();
        if (emoji === BACK) {
          stopInputCollector("cancelled");
          view = "editor";
          notice = "";
          await render();
        }
        return;
      }

      if (view === "reset") {
        if (!command) return close();

        if (emoji === CONFIRM) {
          await persist(removePolicy(settings, command));
          notice = "Command policy reset to defaults.";
          view = "editor";
          await render();
          return;
        }
        if (emoji === CLOSE) {
          view = "editor";
          await render();
        }
      }
    }

    menuMsg = await message.reply({
      embeds: [buildCurrentEmbed()],    });

    collector = menuMsg.createReactionCollector({
      filter: (reaction, user) =>
        user?.id === message.author.id &&
        !user.bot &&
        getReactions().includes(reaction.emoji?.name),
      time: MENU_TIMEOUT,
    });

    collector.on("collect", async (reaction) => {
      const emoji = reaction.emoji?.name;
      if (!emoji) return;

      collector.collected.clear();

      if (busy) {
        await removeReaction(menuMsg, emoji, message.author.id).catch(() => {});
        return;
      }

      busy = true;
      try {
        await removeReaction(menuMsg, emoji, message.author.id).catch(() => {});
        notice = "";
        await handleReaction(emoji);
      } catch (error) {
        console.error("[policies] reaction handler:", error);
        notice = "Something went wrong while saving that setting.";
        await render().catch(() => {});
      } finally {
        busy = false;
      }
    });

    collector.on("end", (_, reason) => {
      if (reason !== "time") return;
      stopInputCollector("timeout");
      clearReactions(menuMsg).catch(() => {});
      currentReactions.clear();
      menuMsg
        .edit({
          embeds: [
            new EmbedBuilder()
              .setColor(db.theme)
              .setDescription(
                applyVars("Command policy editor timed out. Run `{prefix}policy {command}` to reopen it.", {
                  prefix: db.prefix,
                  command: selectedName,
                })
              ),
          ],        })
        .catch(() => {});
    });

    await syncReactions();
  },
};
