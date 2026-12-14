import getRoom from '../functions/getRoom.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { PermissionFlagsBits } from '@strafechat/strafe.js';
import * as __req1 from '../functions/birthdayHelpers.js';
const {EmbedBuilder} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from '../functions/birthdayHelpers.js';
const {getMonthName, ordinal, validDay, nextBirthdayTimestamp, buildBirthdayAnnouncementPayload,} = { ...(__req2.default ?? {}), ...__req2 };
import * as __req6 from '../models/users.js';
const UserDB = __req6.default ?? __req6;
import Paginator from '../functions/pagination.js';
import * as __req8 from '../functions/getRoles.js';
const getRoles = __req8.default ?? __req8;
import * as __req3 from '../api/trackSettings.js';
const {trackGuildUpdates, trackResource} = { ...(__req3.default ?? {}), ...__req3 };
import * as __req4 from '../functions/spaceBirthday.js';
const {normalizeSpaceBirthday, nextSpaceBirthdayTimestamp, buildSpaceBirthdayPayload, getGuildCreationDate,} = { ...(__req4.default ?? {}), ...__req4 };
import * as __req5 from '../functions/dashboardHelp.js';

import { applyVars } from '../functions/text.js';
const {dashboardHelpText} = { ...(__req5.default ?? {}), ...__req5 };

function userBirthdaySnapshot(userId, userData) {
  const bd = userData?.birthday;
  if (!bd) return null;
  return {
    userId,
    day: bd.day ?? null,
    month: bd.month ?? null,
    age: bd.age ?? null,
    ping: bd.ping ?? true,
    enabledGuilds: bd.enabledGuilds ?? [],
  };
}

function resolveMonth(str, client) {
  const n = parseInt(str, 10);
  if (!isNaN(n) && n >= 1 && n <= 12) return n;
  const s = str.toLowerCase().slice(0, 3);
  const months = Array.from({ length: 12 }, (_, i) => getMonthName(i, client));
  const idx = months.findIndex((m) => m.toLowerCase().startsWith(s));
  return idx !== -1 ? idx + 1 : null;
}

function parseDate(input, client) {
  if (!input) return null;

  const ord = ["th", "st", "nd", "rd"];
  const the = "the";
  const of = "of";

  input = input.trim()
    .replace(new RegExp(`(\\d+)(?:${ord.join("|")})\\b`, "gi"), "$1")
    .replace(new RegExp(`\\b${the}\\b`, "gi"), "")
    .replace(new RegExp(`\\b${of}\\b`, "gi"), "")
    .replace(/\s+/g, " ")
    .trim();

  const numRe = /^(\d{1,2})[\/\-\.](\d{1,2})$/;
  const numMatch = input.match(numRe);
  if (numMatch) {
    const a = parseInt(numMatch[1], 10);
    const b = parseInt(numMatch[2], 10);
    const naOk = a >= 1 && a <= 12 && validDay(a, b);
    const euOk = b >= 1 && b <= 12 && validDay(b, a);

    if (naOk && euOk && a !== b) {
      return { month: a, day: b, ambiguous: true };
    }
    if (naOk) return { month: a, day: b };
    if (euOk) return { month: b, day: a };
    return null;
  }

  const parts = input.split(/\s+/).filter(Boolean);
  if (parts.length === 2) {
    for (const [p0, p1] of [[parts[0], parts[1]], [parts[1], parts[0]]]) {
      const month = resolveMonth(p0, client);
      const day = parseInt(p1, 10);
      if (month && !isNaN(day) && validDay(month, day)) {
        return { month, day };
      }
    }
  }

  return null;
}

function buildViewEmbed(client, db, userData, viewerData) {
  const bday = userData.birthday;
  const tz = userData.timezone || "UTC";
  const nextTs = nextBirthdayTimestamp(bday.month, bday.day, tz);
  const dateStr = `${ordinal(bday.day, client)} ${getMonthName(bday.month - 1, client)}`;

  const embed = new EmbedBuilder()
    .setColor(db.theme)
    .setTitle("Your Birthday")
    .addFields(
      { name: "Date", value: dateStr, inline: true },
      { name: "Time Zone", value: tz, inline: true }
    );

  if (bday.age != null) {
    embed.addFields({ name: "Turning", value: String(bday.age + 1), inline: true });
  }

  embed.addFields({ name: "Countdown", value: `<t:${nextTs}:R> (<t:${nextTs}:f>)`, inline: false });

  let footerText = bday.ping
    ? "You will be pinged when your birthday is announced!"
    : "You will not be pinged when your birthday is announced.";

  if (tz === "UTC") {
    if (!viewerData?.timezone) {
      footerText += applyVars("\nYour timezone is UTC. Use {cmdTimezone} (e.g. America/New_York) so announcements send at the correct local time.", { cmdTimezone: `\`${db.prefix}timezone set <IANA timezone>\`` });
    }
  }

  embed.setFooter({ text: footerText });
  return embed;
}

function cmdTag(prefix, syntax) {
  return `\`${prefix}bday ${syntax}\``;
}

function buildHelpEmbed(client, db, prefix, isAdmin, guildId) {
  const line = (syntax, desc) => `${cmdTag(prefix, syntax)} - ${desc}`;

  const lines = [
    "**Personal**",
    line("set <date>", "Set your birthday"),
    line("age <number|remove>", "Set or remove your age"),
    line("view", "View your birthday & countdown"),
    line("remove", "Remove your birthday"),
    line("preview", "Preview what the announcement looks like"),
    line("ping", "Toggle whether you get pinged on your birthday"),
    line("enable", "Opt into this space's birthday announcements"),
    line("disable", "Opt out of this space's birthday announcements"),
    line("servers", "List spaces you are opted into"),
    line("settings", "View this space's birthday settings"),
    ``,
    "**Date formats accepted:**",
    "`June 29`, `Jun 29`, `29 June`, `29th June`, `29th of June`",
    "`6/29` (NA: MM/DD)   `29/6` (EU: DD/MM)   `6-29`",
  ];

  if (isAdmin) {
    lines.push(
      ``,
      "**Space (Manage Guild)**",
      line("channel <#channel>", "Set the announcement channel"),
      line("role <@role>", "Set the birthday role"),
      line("annping", "Toggle pinging users in announcements"),
      line("list", "View upcoming birthdays in this space"),
      line("force <@user>", "Force-trigger a user's birthday"),
      line("blacklist [@user | remove @user | clear]", "View, add, or remove blacklisted users"),
      line("message [withage <text> | noage <text> | reset]", "Customize the announcement message"),
      line("server set", "Use this space's creation date for the space birthday"),
      line("server channel [#channel|clear]", "Set the space birthday channel"),
      line("server role [@role|clear]", "Set the space birthday ping role"),
      line("server message [<text>|reset]", "Customize the space birthday message"),
      line("server timezone <IANA>", "Set the space birthday timezone"),
      line("server preview", "Preview the space birthday announcement"),
      line("server enable|disable|clear", "Enable, disable, or clear the space birthday"),
      `> Leap-day space birthdays are observed on February 28 in non-leap years`
    );
  }

  lines.push(``, dashboardHelpText(client, db, guildId, "birthdays"));

  return new EmbedBuilder()
    .setColor(db.theme)
    .setTitle("Birthday Commands")
    .setDescription(lines.join("\n"));
}

async function getUserData(userId, client) {
  return client.database.getUser(userId, true);
}

function buildSpaceSettingsEmbed(client, db, prefix) {
  const config = normalizeSpaceBirthday(db.spaceBirthday);
  const embed = new EmbedBuilder()
    .setColor(db.theme)
    .setTitle("Space Birthday");

  if (!config.month || !config.day) {
    return embed.setDescription(
      applyVars("No space birthday is set. Use {cmd}.", { cmd: cmdTag(prefix, "server set") })
    );
  }

  const next = nextSpaceBirthdayTimestamp(
    config.month,
    config.day,
    config.timezone
  );
  const date = `${ordinal(config.day, client)} ${getMonthName(config.month - 1, client)}`;
  const channel = config.channelId || db.birthdayChannel;

  return embed
    .addFields(
      { name: "Space Birthday", value: date, inline: true },
      { name: "Years", value: config.year ? `${config.year} - ${new Date().getFullYear()}` : "Not set", inline: true },
      { name: "Time Zone", value: config.timezone, inline: true },
      { name: "Announcement Channel", value: channel ? `<#${channel}>` : "Not set", inline: true },
      { name: "Birthday Role", value: config.roleId ? `<@&${config.roleId}>` : "Not set", inline: true },
      { name: "Announcement Ping", value: config.ping ? "Enabled" : "Disabled", inline: true },
      { name: "Next Space Birthday", value: next ? `<t:${Math.floor(next / 1000)}:R> (<t:${Math.floor(next / 1000)}:f>)` : "Not set", inline: false },
      { name: "Space Birthday Message", value: config.message ? `> ${config.message.replace(/\n/g, "\n> ")}` : "Not set", inline: false }
    )
    .setFooter({ text: config.enabled ? "Enabled" : "Disabled" });
}

export default {
  config: {
    name: "birthday",
    usage: "help",
    cooldown: 3000,
    available: true,
    permissions: {},
    aliases: ["bday", "bd"],
  },

  run: async (client, message, args, db) => {
    const sub = args[0]?.toLowerCase();
    const prefix = db.prefix;

    const err = (text) => message.reply({ embeds: [new EmbedBuilder().setColor("#FF0000").setDescription(text)] });
    const ok = (text) => message.reply({ embeds: [new EmbedBuilder().setColor(db.theme).setDescription(text)] });

    const member = message.space?.members.resolve(message.author.id);
    const isAdmin = member?.permissions.has(PermissionFlagsBits.ManageSpace) || client.config.owners.includes(message.author.id);

    if (!sub || sub === "help") {
      return message.reply({ embeds: [buildHelpEmbed(client, db, prefix, isAdmin, message.spaceId)] });
    }

    if (sub === "server" || sub === "space") {
      if (!isAdmin) {
        return err("You need the **Manage Guild** permission to manage the space birthday.");
      }

      const action = (args[1] || "view").toLowerCase();
      const existing = normalizeSpaceBirthday(db.spaceBirthday);
    
      const saveConfig = async (nextConfig) => {
        await client.database.updateGuild(message.spaceId, { spaceBirthday: nextConfig });
        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { spaceBirthday: nextConfig },
        });
      };

      if (action === "view" || action === "settings") {
        return message.reply({ embeds: [buildSpaceSettingsEmbed(client, db, prefix)] });
      }

      if (action === "set") {
        const creation = getGuildCreationDate(message.space, existing.timezone);
        if (!creation) {
          return err("Couldn't determine this space's creation date. Please try again.");
        }

        const nextConfig = {
          ...existing,
          month: creation.month,
          day: creation.day,
          year: creation.year,
          enabled: true,
          channelId: existing.channelId || db.birthdayChannel || null,
        };
        await saveConfig(nextConfig);
        const next = nextSpaceBirthdayTimestamp(creation.month, creation.day, nextConfig.timezone);
        return ok(applyVars("Space birthday set to **{date}**{year} from this space's creation date. Next announcement: {next}", {
          date: `${ordinal(creation.day, client)} ${getMonthName(creation.month - 1, client)}`,
          year: ` (${creation.year})`,
          next: next ? `<t:${Math.floor(next / 1000)}:R>` : "Not set",
        }));
      }

      if (action === "channel") {
        const mention = args[2];
        if (!mention) {
          return ok(applyVars("Birthday channel: {channel}\n\nTo set: {cmdChannel}", {
            channel: existing.channelId || db.birthdayChannel ? `<#${existing.channelId || db.birthdayChannel}>` : "Not set",
            cmdChannel: cmdTag(prefix, "server channel #channel"),
          }));
        }
        if (mention.toLowerCase() === "clear" || mention.toLowerCase() === "none") {
          await saveConfig({ ...existing, channelId: null });
          return ok("The space birthday channel has been cleared.");
        }
        const channelId = mention.replace(/[<#>]/g, "");
        const channel = await getRoom(client, channelId).catch(() => null);
        if (!channel || channel.type !== 3) return err("Please mention a valid text channel.");
        await saveConfig({ ...existing, channelId: channel.id });
        return ok(applyVars("Space birthday announcements will be posted in {channel}.", { channel: `<#${channel.id}>` }));
      }

      if (action === "role") {
        const mention = args[2];
        if (!mention) {
          return ok(applyVars("Birthday role: {role}\n\nTo set: {cmdRole}", {
            role: existing.roleId ? `<@&${existing.roleId}>` : "Not set",
            cmdRole: cmdTag(prefix, "server role @role"),
          }));
        }
        if (mention.toLowerCase() === "clear" || mention.toLowerCase() === "none") {
          await saveConfig({ ...existing, roleId: null, ping: false });
          return ok("The space birthday role ping has been cleared.");
        }
        const roleIds = await getRoles([mention], message, client, db, true, true, false);
        if (!roleIds?.length) return;
        await saveConfig({ ...existing, roleId: roleIds[0].id, ping: true });
        return ok(applyVars("{role} will be pinged on the space birthday.", { role: `<@&${roleIds[0].id}>` }));
      }

      if (action === "ping") {
        await saveConfig({ ...existing, ping: !existing.ping });
        return ok(applyVars("Space birthday role ping: **{status}**", { status: !existing.ping ? "On" : "Off" }));
      }

      if (action === "message" || action === "msg") {
        const text = args.slice(2).join(" ").trim();
        if (!text || text.toLowerCase() === "reset") {
          await saveConfig({ ...existing, message: null });
          return ok("The space birthday message was reset to the default embed.");
        }
        if (text.length > 1000) return err("The message must be 1000 characters or fewer.");
        await saveConfig({ ...existing, message: text });
        return ok(applyVars("Space birthday message updated to:\n{text}", { text: `> ${text.replace(/\n/g, "\n> ")}` }));
      }

      if (action === "timezone" || action === "tz") {
        const timezone = args[2];
        if (!timezone) return err(applyVars("Usage: {cmd}", { cmd: cmdTag(prefix, "server timezone <IANA>") }));
        try {
          new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
        } catch {
          return err("That is not a valid IANA timezone. Example: `Europe/London`.");
        }
        await saveConfig({ ...existing, timezone });
        return ok(applyVars("Space birthday timezone set to **{timezone}**.", { timezone }));
      }

      if (action === "preview") {
        if (!existing.month || !existing.day) {
          return err(applyVars("No space birthday is set. Use {cmd}.", { cmd: cmdTag(prefix, "server set") }));
        }
        const result = buildSpaceBirthdayPayload(client, db, message.space, existing);
        if (!result) return err(applyVars("Couldn't understand that date. Use a date like `June 29 2020` or `6/29`.\nUsage: {cmd}", { cmd: cmdTag(prefix, "server set") }));
        return message.reply({
          ...result.payload,
          content: "Space birthday preview",        });
      }

      if (action === "enable" || action === "disable") {
        if (action === "enable" && (!existing.month || !existing.day)) {
          return err(applyVars("No space birthday is set. Use {cmd}.", { cmd: cmdTag(prefix, "server set") }));
        }
        await saveConfig({ ...existing, enabled: action === "enable" });
        return ok(action === "enable" ? "Space birthday announcements are now enabled." : "Space birthday announcements are now disabled.");
      }

      if (action === "clear") {
        await saveConfig({
          ...normalizeSpaceBirthday(null),
          channelId: null,
          roleId: null,
          message: null,
          timezone: existing.timezone,
        });
        return ok("The space birthday configuration has been cleared.");
      }

      return message.reply({ embeds: [buildSpaceSettingsEmbed(client, db, prefix)] });
    }

    if (sub === "set" || sub === "edit") {
      const dateInput = args.slice(1).join(" ");
      if (!dateInput) {
        return err(
          applyVars("Please provide a date.\nExamples: `{prefix}bday {sub} June 29`\n`{prefix}bday {sub} 29 June`\n`{prefix}bday {sub} 6/29`\n`{prefix}bday {sub} 29/6`", { prefix, sub: "set" })
        );
      }

      const parsed = parseDate(dateInput, client);
      if (!parsed) {
        return err(
          "Couldn't understand that date. Try one of these:\n• `June 29` or `29 June` or `29th June`\n• `6/29` (MM/DD) or `29/6` (DD/MM)"
        );
      }

      const userData = await getUserData(message.author.id, client);
      const hadBirthday = Boolean(userData.birthday?.day);

      const newBirthday = {
        day: parsed.day,
        month: parsed.month,
        age: userData.birthday?.age ?? null,
        lastBirthday: null,
        ping: userData.birthday?.ping ?? true,
        enabledGuilds: userData.birthday?.enabledGuilds ?? [],
      };

      await client.database.updateUser(message.author.id, { birthday: newBirthday }, true);
      await trackResource(client, {
        userId: message.author.id,
        groupId: message.spaceId,
        category: 'birthdays',
        key: 'userBirthday',
        action: hadBirthday ? "update" : "create",
        label: 'User Birthday',
        value: userBirthdaySnapshot(message.author.id, { birthday: newBirthday }),
        previous: userBirthdaySnapshot(message.author.id, userData),
      });

      const tz = userData.timezone || "UTC";
      const nextTs = nextBirthdayTimestamp(parsed.month, parsed.day, tz);
      const dateStr = `${ordinal(parsed.day, client)} ${getMonthName(parsed.month - 1, client)}`;
      const ambiguousNote = parsed.ambiguous
        ? applyVars("\n> Your date was ambiguous (could be MM/DD or DD/MM). Saved as **{date}**. Use {cmdEdit} if that's wrong.", { date: dateStr, cmdEdit: cmdTag(prefix, "set") })
        : "";

      let tzNote = "";
      if (tz === "UTC") {
        if (!userData?.timezone) {
          tzNote = applyVars("\n\n> Your timezone is currently UTC. Use {cmdTimezone} so the countdown and announcements use the correct local time.", { cmdTimezone: `\`${prefix}timezone set <IANA timezone>\`` });
        }
      }

      const optedIn = (userData.birthday?.enabledGuilds ?? []).includes(message.spaceId);
      const successText = hadBirthday
        ? (optedIn
          ? "Birthday updated to **{date}**!\nCountdown: {countdown}{ambiguous}\n\n> Your birthday is **enabled** in this space - it will be announced here.{tzNote}"
          : "Birthday updated to **{date}**!\nCountdown: {countdown}{ambiguous}\n\n> Run {cmdEnable} to opt into announcements for this space.{tzNote}")
        : (optedIn
          ? "Birthday set to **{date}**!\nCountdown: {countdown}{ambiguous}\n\n> Your birthday is **enabled** in this space - it will be announced here.{tzNote}"
          : "Birthday set to **{date}**!\nCountdown: {countdown}{ambiguous}\n\n> Run {cmdEnable} to opt into announcements for this space.{tzNote}");

      return ok(
        applyVars(successText, {
          date: dateStr,
          countdown: `<t:${nextTs}:R>`,
          ambiguous: ambiguousNote,
          cmdEnable: cmdTag(prefix, "enable"),
          tzNote,
        })
      );
    }

    if (sub === "age") {
      const userData = await getUserData(message.author.id, client);
      if (!userData.birthday?.day) return err(applyVars("Set your birthday first with {cmdSet}.", { cmdSet: cmdTag(prefix, "set <date>") }));

      const ageArg = args[1]?.toLowerCase();
      if (!ageArg) {
        const current = userData.birthday.age;
        return ok(current != null
          ? applyVars("Your current age is set to **{age}**, so you will be turning **{next}** on your next birthday.\nUse {cmdAge} to update it or {cmdAgeRemove} to remove it.", { age: current, next: current + 1, cmdAge: cmdTag(prefix, "age <number>"), cmdAgeRemove: cmdTag(prefix, "age remove") })
          : applyVars("No age set. Use {cmdAge} to set your **current** age and the bot will display what you are turning on your next birthday.", { cmdAge: cmdTag(prefix, "age <number>") })
        );
      }

      if (ageArg === "remove" || ageArg === "clear" || ageArg === "reset") {
        await client.database.updateUser(message.author.id, {
          birthday: { ...userData.birthday, age: null },
        }, true);
        await trackResource(client, {
          userId: message.author.id,
          groupId: message.spaceId,
          category: 'birthdays',
          key: 'userBirthday',
          action: "update",
          label: 'User Birthday',
          value: userBirthdaySnapshot(message.author.id, { birthday: { ...userData.birthday, age: null } }),
          previous: userBirthdaySnapshot(message.author.id, userData),
        });
        return ok("Your age has been removed from birthday announcements.");
      }

      const age = parseInt(ageArg, 10);
      if (isNaN(age) || age < 1 || age > 150) {
        return err("Please provide a valid age between 1 and 150.");
      }

      await client.database.updateUser(message.author.id, {
        birthday: { ...userData.birthday, age },
      }, true);
      await trackResource(client, {
        userId: message.author.id,
        groupId: message.spaceId,
        category: 'birthdays',
        key: 'userBirthday',
        action: "update",
        label: 'User Birthday',
        value: userBirthdaySnapshot(message.author.id, { birthday: { ...userData.birthday, age } }),
        previous: userBirthdaySnapshot(message.author.id, userData),
      });
      return ok(applyVars("Current age set to **{age}**. You will be shown as turning **{next}** on your next birthday announcement.", { age, next: age + 1 }));
    }

    if (sub === "view") {
      const userData = await getUserData(message.author.id, client);
      if (!userData.birthday?.day) return err(applyVars("You haven't set a birthday yet. Use {cmdSet}.", { cmdSet: cmdTag(prefix, "set <date>") }));
      const viewerData = await getUserData(message.author.id, client);
      return message.reply({ embeds: [buildViewEmbed(client, db, userData, viewerData)] });
    }

    if (sub === "remove") {
      const userData = await getUserData(message.author.id, client);
      if (!userData.birthday?.day) return err("You don't have a birthday set.");
      await client.database.updateUser(message.author.id, {
        birthday: { day: null, month: null, age: null, ping: true, enabledGuilds: [] },
      }, true);
      await trackResource(client, {
        userId: message.author.id,
        groupId: message.spaceId,
        category: 'birthdays',
        key: 'userBirthday',
        action: "delete",
        label: 'User Birthday',
        value: null,
        previous: userBirthdaySnapshot(message.author.id, userData),
      });
      return ok("Your birthday has been removed.");
    }

    if (sub === "preview") {
      const userData = await getUserData(message.author.id, client);
      if (!userData.birthday?.day) return err(applyVars("Set your birthday first with {cmdSet}.", { cmdSet: cmdTag(prefix, "set <date>") }));
      const member = message.space?.members.resolve(message.author.id)
        ?? { id: message.author.id, user: message.author, guild: message.space };

      const result = buildBirthdayAnnouncementPayload(
        client,
        db,
        member,
        userData,
        message.space?.name
      );
      const pingUser = userData.birthday?.ping ?? true;
      const previewNote = "This is a preview";

      return message.reply({
        ...result.payload,
        content: [
          previewNote,
          pingUser ? `<@${message.author.id}>` : "",
          result.payload.content ?? "",
        ]
          .filter(Boolean)
          .join("\n\n"),
      });
    }

    if (sub === "ping") {
      const userData = await getUserData(message.author.id, client);
      if (!userData.birthday?.day) return err(applyVars("Set your birthday first with {cmdSet}.", { cmdSet: cmdTag(prefix, "set <date>") }));
      const newPing = !(userData.birthday?.ping ?? true);
      await client.database.updateUser(message.author.id, {
        birthday: { ...userData.birthday, ping: newPing },
      }, true);
      await trackResource(client, {
        userId: message.author.id,
        groupId: message.spaceId,
        category: 'birthdays',
        key: 'userBirthday',
        action: "update",
        label: 'User Birthday',
        value: userBirthdaySnapshot(message.author.id, { birthday: { ...userData.birthday, ping: newPing } }),
        previous: userBirthdaySnapshot(message.author.id, userData),
      });
      return ok(applyVars("Ping on birthday announcement: **{status}**", {
        status: newPing ? "On" : "Off",
      }));
    }

    if (sub === "enable" || sub === "disable") {
      const userData = await getUserData(message.author.id, client);
      if (!userData.birthday?.day) return err(applyVars("Set your birthday first with {cmdSet}.", { cmdSet: cmdTag(prefix, "set <date>") }));

      const guildId = message.spaceId;
      const current = userData.birthday.enabledGuilds ?? [];
      const isEnabled = current.includes(guildId);
      const blacklist = db.birthdayBlacklist ?? [];

      if (sub === "enable") {
        if (blacklist.includes(message.author.id)) {
          return err("You are blacklisted from birthday announcements in this space.");
        }
        if (isEnabled) return ok("Your birthday is already enabled in this space.");
      }
      if (sub === "disable" && !isEnabled) return ok("Your birthday is already disabled in this space.");

      const updated = sub === "enable"
        ? [...current, guildId]
        : current.filter(id => id !== guildId);

      await client.database.updateUser(message.author.id, {
        birthday: { ...userData.birthday, enabledGuilds: updated },
      }, true);
      await trackResource(client, {
        userId: message.author.id,
        groupId: message.spaceId,
        category: 'birthdays',
        key: 'userBirthday',
        action: "update",
        label: 'User Birthday',
        value: userBirthdaySnapshot(message.author.id, { birthday: { ...userData.birthday, enabledGuilds: updated } }),
        previous: userBirthdaySnapshot(message.author.id, userData),
      });

      return ok(sub === "enable"
        ? applyVars("Your birthday is now **enabled** in **{guild}**. The space will announce it when a birthday channel is set.", { guild: message.space?.name || "" })
        : applyVars("Your birthday is now **disabled** in **{guild}**.", { guild: message.space?.name || "" })
      );
    }

    if (sub === "servers") {
      const userData = await getUserData(message.author.id, client);
      const guilds = userData.birthday?.enabledGuilds ?? [];
      if (guilds.length === 0) return ok("You haven't enabled your birthday in any spaces.");

      const perPage = 10;
      const pages = [];

      for (let i = 0; i < guilds.length; i += perPage) {
        const chunk = guilds.slice(i, i + perPage);
        const lines = chunk.map((id, idx) => {
          const g = client.spaces.resolve(id);
          return `${i + idx + 1}. ${g ? `**${g.name}**` : applyVars("Unknown space ({id})", { id })}`;
        });

        pages.push(
          new EmbedBuilder()
            .setColor(db.theme)
            .setTitle("Spaces with your birthday enabled")
            .setDescription(lines.join("\n"))
            .setFooter({ text: applyVars("{count} spaces", { count: guilds.length }) })
        );
      }

      const paginator = new Paginator({
        user: message.author.id,
        client,
        timeout: 60000,
      });

      paginator.add(pages);
      return paginator.start(message.room);
    }

    if (sub === "settings") {
      const blacklist = db.birthdayBlacklist ?? [];
      const usersWithBirthday = await UserDB.find({
        "birthday.day": { $ne: null },
        "birthday.enabledGuilds": message.spaceId,
        userId: { $nin: blacklist },
      }).lean();

      const total = usersWithBirthday.length;
      const currentMonth = new Date().getMonth() + 1;
      const monthCount = usersWithBirthday.filter(u => u.birthday.month === currentMonth).length;

      let nextBirthdayText = "None";
      if (usersWithBirthday.length > 0) {
        const sorted = usersWithBirthday
          .map(u => ({
            userId: u.userId,
            month: u.birthday.month,
            day: u.birthday.day,
            nextTs: nextBirthdayTimestamp(u.birthday.month, u.birthday.day, u.timezone || "UTC"),
          }))
          .sort((a, b) => a.nextTs - b.nextTs);

        const next = sorted[0];
        nextBirthdayText = applyVars("{user} - **{date}** ({relative})", {
          user: `<@${next.userId}>`,
          date: `${ordinal(next.day, client)} ${getMonthName(next.month - 1, client)}`,
          relative: `<t:${next.nextTs}:R>`,
        });
      }

      const channelText = db.birthdayChannel ? `<#${db.birthdayChannel}>` : "Not set";
      const roleText = db.birthdayRole ? `<@&${db.birthdayRole}>` : "Not set";
      const pingText = (db.birthdayPing ?? true) ? "Enabled" : "Disabled";

      const embed = new EmbedBuilder()
        .setColor(db.theme)
        .setTitle(applyVars("Birthday Settings - {guild}", { guild: message.space?.name || "space" }))
        .addFields(
          { name: "Total Birthdays", value: String(total), inline: true },
          { name: applyVars("{month} Birthdays", { month: getMonthName(currentMonth - 1, client) }), value: String(monthCount), inline: true },
          { name: "Announcement Ping", value: pingText, inline: true },
          { name: "Announcement Channel", value: channelText, inline: true },
          { name: "Birthday Role", value: roleText, inline: true },
          {
            name: "Space Birthday",
            value: db.spaceBirthday?.month
              ? `${ordinal(db.spaceBirthday.day, client)} ${getMonthName(db.spaceBirthday.month - 1, client)}${db.spaceBirthday.year ? ` (${db.spaceBirthday.year})` : ""}`
              : "Not set",
            inline: true,
          },
          { name: "\u200b", value: "\u200b", inline: true },
          { name: "Next Birthday", value: nextBirthdayText, inline: false }
        )

      return message.reply({ embeds: [embed] });
    }

    if (sub === "list") {
      const blacklist = db.birthdayBlacklist ?? [];
      const usersWithBirthday = await UserDB.find({
        "birthday.day": { $ne: null },
        "birthday.enabledGuilds": message.spaceId,
        userId: { $nin: blacklist },
      }).lean();

      if (usersWithBirthday.length === 0) {
        return ok("No members have enabled their birthday in this space yet.");
      }

      const sorted = usersWithBirthday
        .map(u => ({
          userId: u.userId,
          month: u.birthday.month,
          day: u.birthday.day,
          nextTs: nextBirthdayTimestamp(u.birthday.month, u.birthday.day, u.timezone || "UTC"),
        }))
        .sort((a, b) => a.nextTs - b.nextTs);

      const perPage = 10;
      const pages = [];

      for (let i = 0; i < sorted.length; i += perPage) {
        const chunk = sorted.slice(i, i + perPage);
        const lines = chunk.map((u, idx) =>
          `${i + idx + 1}. <@${u.userId}> - **${ordinal(u.day, client)} ${getMonthName(u.month - 1, client)}** (<t:${u.nextTs}:R>)`
        );

        pages.push(
          new EmbedBuilder()
            .setColor(db.theme)
            .setTitle(applyVars("Upcoming Birthdays in {guild}", { guild: message.space?.name || "" }))
            .setDescription(lines.join("\n"))
            .setFooter({ text: applyVars("{count} member(s) have enabled their birthday here", { count: sorted.length }) })
        );
      }

      const paginator = new Paginator({
        user: message.author.id,
        client,
        timeout: 60000,
      });

      paginator.add(pages);
      return paginator.start(message.room);
    }

    if (sub === "channel") {
      if (!isAdmin) {
        return err("You need the **Manage Guild** permission to set the birthday channel.");
      }
      const mention = args[1];
      if (!mention) {
        return ok(applyVars("Birthday channel: {channel}\n\nTo set: {cmdChannel}", {
          channel: db.birthdayChannel ? `<#${db.birthdayChannel}>` : "Not set",
          cmdChannel: cmdTag(prefix, "channel #channel"),
        }));
      }
      const channelId = mention.replace(/[<#>]/g, "");
      const channel = await getRoom(client, channelId).catch(() => null);
      if (!channel || channel.type !== 3) return err("Please mention a valid text channel.");
      await client.database.updateGuild(message.spaceId, { birthdayChannel: channel.id });
      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: { birthdayChannel: channel.id },
      });
      return ok(applyVars("Birthday announcements will be posted in {channel}.", { channel: `<#${channel.id}>` }));
    }

    if (sub === "role") {
      if (!isAdmin) {
        return err("You need the **Manage Guild** permission to set the birthday role.");
      }

      const mention = args[1];
      if (!mention) {
        return ok(applyVars("Birthday role: {role}\n\nTo set: {cmdRole}", {
          role: db.birthdayRole ? `<@&${db.birthdayRole}>` : "Not set",
          cmdRole: cmdTag(prefix, "role @role"),
        }));
      }

      const roleIds = await getRoles([mention], message, client, db, true, true, false);
      if (!roleIds || !roleIds.length) return;

      const role = roleIds[0];
      await client.database.updateGuild(message.spaceId, { birthdayRole: role.id });
      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: { birthdayRole: role.id },
      });
      return ok(applyVars("{role} will be given to members on their birthday.", { role: `<@&${role.id}>` }));
    }

    if (sub === "annping") {
      if (!isAdmin) {
        return err("You need the **Manage Guild** permission to toggle birthday pings.");
      }
      const newPing = !(db.birthdayPing ?? true);
      await client.database.updateGuild(message.spaceId, { birthdayPing: newPing });
      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: { birthdayPing: newPing },
      });
      return ok(applyVars("Birthday pings in announcements: **{status}**", {
        status: newPing ? "On" : "Off",
      }));
    }

    if (sub === "message" || sub === "msg") {
      if (!isAdmin) {
        return err("You need the **Manage Guild** permission to customize birthday messages.");
      }

          const action = args[1]?.toLowerCase();
    
      const withAgeLabel = "With age";
      const noAgeLabel = "Without age";
      const defaultText = "*Uses the default embed.*";
      const msgUsageVars = {
        cmdWithAge: cmdTag(prefix, "message withage <text>"),
        cmdNoAge: cmdTag(prefix, "message noage <text>"),
        cmdReset: cmdTag(prefix, "message reset [withage|noage]"),
      };

      const renderValue = (value) =>
        value && value.trim()
          ? `> ${value.trim().replace(/\n/g, "\n> ")}`
          : defaultText;

      if (!action || action === "view") {
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(db.theme)
              .setTitle("Custom Announcement Message")
              .addFields(
                { name: withAgeLabel, value: renderValue(db.birthdayMessageWithAge), inline: false },
                { name: noAgeLabel, value: renderValue(db.birthdayMessageNoAge), inline: false }
              )
              .setDescription("**Placeholders:** `{user}` = the member's name, `{age}` = the age they are turning (with-age messages only)" + "\n\n" + applyVars("Usage:\n{cmdWithAge} - message shown when the member has an age\n{cmdNoAge} - message shown when there is no age\n{cmdReset} - go back to the default", msgUsageVars)),
          ],
        });
      }

      if (action === "reset") {
        const target = args[2]?.toLowerCase();
        const trackUpdates = (updates) =>
          trackGuildUpdates(client, {
            guildId: message.spaceId,
            userId: message.author.id,
            existing: db,
            updates,
          });
        if (!target) {
          await client.database.updateGuild(message.spaceId, {
            birthdayMessageWithAge: null,
            birthdayMessageNoAge: null,
          });
          await trackUpdates({ birthdayMessageWithAge: null, birthdayMessageNoAge: null });
          return ok("Custom birthday messages reset to the default embed.");
        }
        if (target === "withage") {
          await client.database.updateGuild(message.spaceId, { birthdayMessageWithAge: null });
          await trackUpdates({ birthdayMessageWithAge: null });
          return ok("The with-age message was reset to the default embed.");
        }
        if (target === "noage") {
          await client.database.updateGuild(message.spaceId, { birthdayMessageNoAge: null });
          await trackUpdates({ birthdayMessageNoAge: null });
          return ok("The no-age message was reset to the default embed.");
        }
        return err(applyVars("Usage:\n{cmdWithAge} - message shown when the member has an age\n{cmdNoAge} - message shown when there is no age\n{cmdReset} - go back to the default", msgUsageVars));
      }

      if (action === "withage" || action === "noage") {
        const text = args.slice(2).join(" ").trim();
        if (!text) return err("Please provide the message text." + "\n\n" + applyVars("Usage:\n{cmdWithAge} - message shown when the member has an age\n{cmdNoAge} - message shown when there is no age\n{cmdReset} - go back to the default", msgUsageVars));
        if (text.length > 1000) return err("The message must be 1000 characters or fewer.");

        const field = action === "withage" ? "birthdayMessageWithAge" : "birthdayMessageNoAge";
        await client.database.updateGuild(message.spaceId, { [field]: text });
        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { [field]: text },
        });
        return ok(applyVars("Birthday message for **{type}** updated to:\n{text}", {
          type: action === "withage" ? withAgeLabel : noAgeLabel,
          text: `\n> ${text.replace(/\n/g, "\n> ")}`,
        }));
      }

      return err(applyVars("Usage:\n{cmdWithAge} - message shown when the member has an age\n{cmdNoAge} - message shown when there is no age\n{cmdReset} - go back to the default", msgUsageVars));
    }

    if (sub === "blacklist") {
      if (!isAdmin) {
        return err("You need the **Manage Guild** permission to manage the birthday blacklist.");
      }

      const action = args[1]?.toLowerCase();
      const blacklist = db.birthdayBlacklist ?? [];

      if (!action) {
        if (blacklist.length === 0) {
          return ok("No users are blacklisted from birthday announcements in this space yet.");
        }

        const perPage = 10;
        const pages = [];

        for (let i = 0; i < blacklist.length; i += perPage) {
          const chunk = blacklist.slice(i, i + perPage);
          const lines = chunk.map((id, idx) => {
            const m = message.space?.members.resolve(id);
            return `${i + idx + 1}. ${m ? `**${m.user?.username ?? id}**` : `<@${id}>`}`;
          });

          pages.push(
            new EmbedBuilder()
              .setColor(db.theme)
              .setTitle(applyVars("Blacklisted Users - {guild}", { guild: message.space?.name || "" }))
              .setDescription(lines.join("\n"))
              .setFooter({ text: applyVars("{count} blacklisted user(s)", { count: blacklist.length }) })
          );
        }

        const paginator = new Paginator({
          user: message.author.id,
          client,
          timeout: 60000,
        });

        paginator.add(pages);
        return paginator.start(message.room);
      }

      if (action === "clear") {
        if (blacklist.length === 0) {
          return ok("The birthday blacklist is already empty.");
        }
        await client.database.updateGuild(message.spaceId, { birthdayBlacklist: [] });
        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { birthdayBlacklist: [] },
        });
        return ok(applyVars("Cleared the birthday blacklist ({count} user(s) removed).", { count: blacklist.length }));
      }

      if (action === "remove") {
        const targetArg = args[2];
        if (!targetArg) {
          return err(applyVars("Usage: {cmdBlacklistRemove}", { cmdBlacklistRemove: cmdTag(prefix, "blacklist remove @user") }));
        }
        const targetId = targetArg.replace(/[<@!>]/g, "");
        if (!blacklist.includes(targetId)) {
          return err(applyVars("{user} isn't blacklisted from birthday announcements.", { user: `<@${targetId}>` }));
        }
        const updatedBlacklist = blacklist.filter(id => id !== targetId);
        await client.database.updateGuild(message.spaceId, { birthdayBlacklist: updatedBlacklist });
        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { birthdayBlacklist: updatedBlacklist },
        });
        return ok(applyVars("{user} has been removed from the birthday blacklist. They can opt back in with {cmdEnable}.", { user: `<@${targetId}>`, cmdEnable: cmdTag(prefix, "enable") }));
      }

      const mentionArg = args[1];
      const targetId = mentionArg.replace(/[<@!>]/g, "");
      const targetMember = message.space?.members.resolve(targetId)
        ?? await message.space?.members.fetch(targetId).catch(() => null);
      if (!targetMember) return err(applyVars("No user found matching {user}.", { user: `<@${targetId}>` }));

      if (blacklist.includes(targetId)) {
        return ok(applyVars("{user} is already blacklisted from birthday announcements in this space.", { user: `<@${targetId}>` }));
      }

      const updatedBlacklist = [...blacklist, targetId];
      await client.database.updateGuild(message.spaceId, { birthdayBlacklist: updatedBlacklist });
      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: { birthdayBlacklist: updatedBlacklist },
      });

      const targetUserData = await getUserData(targetId, client);
      if (targetUserData.birthday?.enabledGuilds?.includes(message.spaceId)) {
        const updatedGuilds = (targetUserData.birthday.enabledGuilds ?? []).filter(id => id !== message.spaceId);
        await client.database.updateUser(targetId, {
          birthday: { ...targetUserData.birthday, enabledGuilds: updatedGuilds },
        }, true);
      }

      return ok(applyVars("{user} has been blacklisted from birthday announcements in this space. Their birthday has been disabled here.", { user: `<@${targetId}>` }));
    }

    if (sub === "force") {
      if (!isAdmin) {
        return err("You need the **Manage Guild** permission for this.");
      }
      const mentionArg = args[1];
      if (!mentionArg) return err(applyVars("Usage: `{prefix}bday {sub} @user`", { prefix, sub }));

      const targetId = mentionArg.replace(/[<@!>]/g, "");
      const targetMember = message.space?.members.resolve(targetId)
        ?? await message.space?.members.fetch(targetId).catch(() => null);
      if (!targetMember) return err(applyVars("No user found matching {user}.", { user: `<@${targetId}>` }));

      const targetUserData = await getUserData(targetId, client);
      if (!targetUserData.birthday?.day) return err("That user hasn't set a birthday.");

      const channelId = db.birthdayChannel;
      const announceChannel = channelId
        ? await getRoom(client, channelId).catch(() => null)
        : message.room;
      if (!announceChannel) return err(applyVars("No birthday channel set. Use {cmdChannel} first.", { cmdChannel: cmdTag(prefix, "channel #channel") }));

      const result = buildBirthdayAnnouncementPayload(
        client,
        db,
        targetMember,
        targetUserData,
        message.space?.name
      );
      const pingUser = (db.birthdayPing ?? true) && (targetUserData.birthday.ping ?? true);

      if (db.birthdayRole) {
        await targetMember.addRole?.(db.birthdayRole).catch(() => {});
      }

      await announceChannel.send({
        ...result.payload,
        content:
          (
            [pingUser ? `<@${targetId}>` : "", result.payload.content ?? ""]
              .filter(Boolean)
              .join("\n") || undefined
          )?.slice(0, 2000),      });

      client.database.updateUser(targetId, {
        birthday: { ...targetUserData.birthday, lastBirthday: new Date().getFullYear() },
      }, true).catch(() => {});

      await trackResource(client, {
        userId: message.author.id,
        groupId: message.spaceId,
        category: 'birthdays',
        key: 'birthdayAnnouncement',
        action: 'create',
        label: 'Announce Birthday',
        value: {
          userId: targetId,
          channelId: announceChannel.id ?? channelId,
          roleId: db.birthdayRole ?? null,
          ping: pingUser,
        },
      });

      if (announceChannel.id !== message.room.id) {
        return ok(applyVars("Birthday announced in {channel}.", { channel: `<#${announceChannel.id}>` }));
      }
      return;
    }

    return message.reply({ embeds: [buildHelpEmbed(client, db, prefix, isAdmin, message.spaceId)] });
  },
};