import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder } from '@strafechat/strafe.js';
import * as __req1 from './birthdayHelpers.js';

import { applyVars } from './text.js';
const {getMonthName, ordinal} = { ...(__req1.default ?? {}), ...__req1 };

const DEFAULT_TIMEZONE = "UTC";
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function normalizeSpaceBirthday(value) {
  const config = value && typeof value === "object" ? value : {};
  return {
    month: Number.isInteger(config.month) ? config.month : null,
    day: Number.isInteger(config.day) ? config.day : null,
    year: Number.isInteger(config.year) ? config.year : null,
    enabled: config.enabled === true,
    channelId: config.channelId || null,
    roleId: config.roleId || null,
    ping: config.ping === true,
    message: typeof config.message === "string" && config.message.trim() ? config.message : null,
    timezone: typeof config.timezone === "string" && config.timezone.trim()
      ? config.timezone
      : DEFAULT_TIMEZONE,
    lastAnnouncedYear: Number.isInteger(config.lastAnnouncedYear)
      ? config.lastAnnouncedYear
      : null,
  };
}

function getTimeZoneParts(date, timeZone = DEFAULT_TIMEZONE) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZone || DEFAULT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  const get = (type) => Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

function getTimeZoneOffsetMs(date, timeZone) {
  const parts = getTimeZoneParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  return asUtc - date.getTime();
}

function zonedTimeToUtc(year, month, day, hour = 0, minute = 0, timeZone = DEFAULT_TIMEZONE) {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const firstOffset = getTimeZoneOffsetMs(new Date(guess), timeZone);
  let result = guess - firstOffset;
  const secondOffset = getTimeZoneOffsetMs(new Date(result), timeZone);
  if (secondOffset !== firstOffset) result = guess - secondOffset;
  return result;
}

function validSpaceDate(month, day) {
  return Number.isInteger(month) && month >= 1 && month <= 12 &&
    Number.isInteger(day) && day >= 1 && day <= MONTH_DAYS[month - 1];
}

function getGuildCreationDate(guild, timezone = DEFAULT_TIMEZONE) {
  const timestamp = Number(guild?.createdTimestamp);
  if (!Number.isFinite(timestamp) || timestamp <= 0) return null;

  try {
    const { year, month, day } = getTimeZoneParts(
      new Date(timestamp),
      timezone || DEFAULT_TIMEZONE
    );
    if (!validSpaceDate(month, day)) return null;
    return { month, day, year };
  } catch {
    return null;
  }
}

function spaceDateForYear(year, month, day) {
  if (month === 2 && day === 29 && !isLeapYear(year)) return { month: 2, day: 28 };
  return { month, day };
}

function nextSpaceBirthdayTimestamp(month, day, timezone = DEFAULT_TIMEZONE, after = Date.now()) {
  if (!validSpaceDate(month, day)) return null;
  const timeZone = timezone || DEFAULT_TIMEZONE;
  const now = new Date(after);
  const local = getTimeZoneParts(now, timeZone);

  for (let offset = 0; offset <= 2; offset++) {
    const year = local.year + offset;
    const target = spaceDateForYear(year, month, day);
    const timestamp = zonedTimeToUtc(year, target.month, target.day, 0, 0, timeZone);
    if (timestamp > after) return timestamp;
  }

  return null;
}

function isSpaceBirthdayToday(config, now = Date.now()) {
  const normalized = normalizeSpaceBirthday(config);
  if (!normalized.month || !normalized.day) return false;
  const local = getTimeZoneParts(new Date(now), normalized.timezone);
  const target = spaceDateForYear(local.year, normalized.month, normalized.day);
  return local.month === target.month && local.day === target.day;
}

function spaceBirthdayYear(config, now = Date.now()) {
  const normalized = normalizeSpaceBirthday(config);
  if (!normalized.year) return null;
  const local = getTimeZoneParts(new Date(now), normalized.timezone);
  return Math.max(0, local.year - normalized.year);
}

function formatSpaceDate(client, db, config) {
  const normalized = normalizeSpaceBirthday(config);
  if (!normalized.month || !normalized.day) return null;
  return `${ordinal(normalized.day, client)} ${getMonthName(
    normalized.month - 1,
    client
  )}`;
}

function applySpacePlaceholders(text, data) {
  return String(text).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(data, key) ? String(data[key]) : match
  );
}

function buildSpaceBirthdayEmbed(client, db, guild, config, now = Date.now()) {
  const normalized = normalizeSpaceBirthday(config);
  const date = formatSpaceDate(client, db, normalized);
  if (!date) return null;

  const years = spaceBirthdayYear(normalized, now);
  const guildName = guild?.name || "space";
  const memberCount = guild ? guild.members.cache.size : 0;

  const title = applyVars("Happy Space Birthday, {guild}!", {
    guild: guildName,
  });

  const defaultDescription = years != null
    ? applyVars("The **{guild}** space is celebrating **{years} years** today! Founded on {date}.", {
        guild: guildName,
        years,
        date,
      })
    : applyVars("Happy space birthday to **{guild}**! Founded on {date}.", {
        guild: guildName,
        date,
      });

  const description = normalized.message
    ? applySpacePlaceholders(normalized.message, {
        server: guildName,
        space: guildName,
        guild: guildName,
        years: years ?? "",
        date,
        memberCount,
      })
    : defaultDescription;

  const embed = new EmbedBuilder()
    .setColor(db.theme)
    .setTitle(title)
    .setDescription(description.slice(0, 4096));

  if (years != null) {
    embed.addFields({
      name: "Years",
      value: String(years),
      inline: true,
    });
  }

  embed.addFields({
    name: "Space Birthday",
    value: date,
    inline: true,
  });

  return embed;
}

function buildSpaceBirthdayPayload(client, db, guild, config, now = Date.now()) {
  const normalized = normalizeSpaceBirthday(config);
  const embed = buildSpaceBirthdayEmbed(client, db, guild, normalized, now);
  if (!embed) return null;

  const content = normalized.ping && normalized.roleId
    ? `<@&${normalized.roleId}>`
    : undefined;

  return {
    payload: {
      embeds: [embed],
      ...(content ? { content } : {}),    },
    config: normalized,
  };
}

export default {
  DEFAULT_TIMEZONE,
  MONTH_DAYS,
  isLeapYear,
  normalizeSpaceBirthday,
  getTimeZoneParts,
  zonedTimeToUtc,
  validSpaceDate,
  getGuildCreationDate,
  spaceDateForYear,
  nextSpaceBirthdayTimestamp,
  isSpaceBirthdayToday,
  spaceBirthdayYear,
  formatSpaceDate,
  applySpacePlaceholders,
  buildSpaceBirthdayEmbed,
  buildSpaceBirthdayPayload,
};
