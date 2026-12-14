import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
const mongoose = require("mongoose");
import * as __req2 from '../models/guilds.js';
const GuildDB = __req2.default ?? __req2;
import * as __req0 from './spaceBirthday.js';
const {normalizeSpaceBirthday, nextSpaceBirthdayTimestamp, isSpaceBirthdayToday, getTimeZoneParts, buildSpaceBirthdayPayload,} = { ...(__req0.default ?? {}), ...__req0 };
import * as __req1 from '../api/trackSettings.js';
const {trackResource} = { ...(__req1.default ?? {}), ...__req1 };

const MAX_SINGLE_TIMEOUT_MS = 2 ** 31 - 1;
const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000;

let clientRef = null;
const queue = new Map();

function clearGuildTimer(guildId) {
  const entry = queue.get(guildId);
  if (entry?.timer) clearTimeout(entry.timer);
  queue.delete(guildId);
}

async function resolveGuild(guildId) {
  const cached = clientRef?.spaces.resolve?.(guildId);
  if (cached) return cached;
  try {
    return (await clientRef?.spaces?.fetch?.(guildId)) ?? null;
  } catch {
    return null;
  }
}

function currentYearInTimeZone(timezone, now = Date.now()) {
  try {
    return getTimeZoneParts(new Date(now), timezone || "UTC").year;
  } catch {
    return new Date(now).getUTCFullYear();
  }
}

async function announceSpaceBirthday(guildId) {
  if (!clientRef) return false;

  const guild = await resolveGuild(guildId);
  if (!guild) return false;

  const db = await clientRef.database.getGuild(guildId, false, true);
  const raw = db?.spaceBirthday;
  const config = normalizeSpaceBirthday(raw);
  if (!config.enabled || !config.month || !config.day) return false;

  const year = currentYearInTimeZone(config.timezone);
  if (config.lastAnnouncedYear === year) return false;

  const channelId = config.channelId || db?.birthdayChannel;
  if (!channelId) {
    console.error(`[SpaceBirthday] No channel configured for guild ${guildId}`);
    return false;
  }

  const channel = clientRef.rooms.resolve(channelId) ?? await clientRef.rooms.fetch(channelId).catch(() => null);
  if (!channel) {
    console.error(`[SpaceBirthday] Channel ${channelId} not found for guild ${guildId}`);
    return false;
  }

  const result = buildSpaceBirthdayPayload(clientRef, db, guild, config);
  if (!result) return false;

  try {
    const sent = await channel.send(result.payload);
    await clientRef.database.updateGuild(guildId, {
      spaceBirthday: {
        ...config,
        lastAnnouncedYear: year,
      },
    });

    await trackResource(clientRef, {
      userId: null,
      groupId: guildId,
      category: "birthdays",
      key: "spaceBirthdayAnnouncement",
      action: "create",
      label: "Space Birthday Announcement",
      value: {
        channelId: channel.id ?? channelId,
        messageId: sent?.id ?? null,
        year,
        date: { month: config.month, day: config.day },
      },
    });

    return true;
  } catch (err) {
    console.error(`[SpaceBirthday] Failed to announce for guild ${guildId}:`, err);
    return false;
  }
}

function arm(guildId, config, target) {
  const remaining = target - Date.now();

  if (remaining <= 0) {
    announceSpaceBirthday(guildId)
      .catch(() => {})
      .finally(() => refreshGuild(guildId));
    return;
  }

  const delay = Math.min(remaining, MAX_SINGLE_TIMEOUT_MS);
  const timer = setTimeout(() => {
    const entry = queue.get(guildId);
    if (!entry || entry.target !== target) return;

    if (remaining <= MAX_SINGLE_TIMEOUT_MS) {
      queue.delete(guildId);
      announceSpaceBirthday(guildId)
        .catch(() => {})
        .finally(() => refreshGuild(guildId));
    } else {
      arm(guildId, config, target);
    }
  }, delay);

  if (timer.unref) timer.unref();
  queue.set(guildId, { timer, target });
}

function schedule(guildId, rawConfig) {
  clearGuildTimer(guildId);

  const config = normalizeSpaceBirthday(rawConfig);
  if (!config.enabled || !config.month || !config.day) return;

  const target = nextSpaceBirthdayTimestamp(
    config.month,
    config.day,
    config.timezone
  );
  if (!target) return;

  arm(guildId, config, target);
}

async function refreshGuild(guildId) {
  if (!clientRef) return;
  try {
    const db = await clientRef.database.getGuild(guildId, false, true);
    schedule(guildId, db?.spaceBirthday);
  } catch (err) {
    console.error(`[SpaceBirthday] Failed to refresh guild ${guildId}:`, err);
  }
}

async function loadSpaceBirthdays() {
  if (!clientRef) return;

  try {
    const guilds = await GuildDB.find({
      "spaceBirthday.enabled": true,
      "spaceBirthday.month": { $ne: null },
      "spaceBirthday.day": { $ne: null },
    }).lean();

    const active = new Set();
    for (const guild of guilds) {
      active.add(String(guild.id));
      const config = normalizeSpaceBirthday(guild.spaceBirthday);
      const year = currentYearInTimeZone(config.timezone);

      if (
        isSpaceBirthdayToday(config) &&
        config.lastAnnouncedYear !== year
      ) {
        announceSpaceBirthday(guild.id)
          .catch(() => {})
          .finally(() => refreshGuild(guild.id));
      } else {
        schedule(guild.id, config);
      }
    }

    for (const guildId of queue.keys()) {
      if (!active.has(guildId)) clearGuildTimer(guildId);
    }
  } catch (err) {
    console.error("[SpaceBirthday] Failed to load space birthdays:", err);
  }
}

function whenDatabaseReady() {
  return new Promise((resolve) => {
    if (mongoose.connection.readyState === 1) return resolve();
    mongoose.connection.once("connected", resolve);
  });
}

function startSpaceBirthdayCheck(client) {
  clientRef = client;

  (async () => {
    await whenDatabaseReady();
    await loadSpaceBirthdays();
  })();

  const interval = setInterval(loadSpaceBirthdays, REFRESH_INTERVAL_MS);
  if (interval.unref) interval.unref();
}

function stopSpaceBirthdayCheck() {
  for (const guildId of queue.keys()) clearGuildTimer(guildId);
  queue.clear();
  clientRef = null;
}

export default {
  startSpaceBirthdayCheck,
  stopSpaceBirthdayCheck,
  announceSpaceBirthday,
  loadSpaceBirthdays,
};
