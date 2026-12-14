import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
const CACHE_TTL_MS = 60 * 60 * 1000;
const NEGATIVE_TTL_MS = 15 * 60 * 1000;
const FETCH_DELAY_MS = 250;
const QUEUE_MAX = 500;
const SWEEP_INTERVAL_MS = 10 * 60 * 1000;

const cache = new Map();
const failed = new Map();
const queue = [];
const queued = new Set();
let processing = false;
let sweepStarted = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function snapshotUser(user, userId) {
  let avatarUrl = null;
  try {
    avatarUrl = typeof user?.displayAvatarURL === 'function'
      ? user.displayAvatarURL({ size: 128 })
      : null;
  } catch {
    avatarUrl = null;
  }
  return {
    id: String(user?.id ?? userId),
    username: user?.username ?? null,
    globalName: user?.globalName ?? user?.global_name ?? null,
    avatar: user?.avatar ?? null,
    avatarUrl,
  };
}

function getCached(userId) {
  const entry = cache.get(userId);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > CACHE_TTL_MS) {
    cache.delete(userId);
    return null;
  }
  return entry.profile;
}

function isFailed(userId) {
  const ts = failed.get(userId);
  return ts != null && Date.now() - ts < NEGATIVE_TTL_MS;
}

function queueKey(userId, guildId) {
  return `${guildId ?? ''}:${userId}`;
}

function ensureSweeper() {
  if (sweepStarted) return;
  sweepStarted = true;
  const interval = setInterval(() => {
    const now = Date.now();
    for (const [id, entry] of cache) {
      if (now - entry.fetchedAt > CACHE_TTL_MS) cache.delete(id);
    }
    for (const [id, ts] of failed) {
      if (now - ts > NEGATIVE_TTL_MS) failed.delete(id);
    }
  }, SWEEP_INTERVAL_MS);
  if (typeof interval.unref === 'function') interval.unref();
}

async function fetchSpaceUser(client, guildId, userId) {
  if (!guildId) return null;
  let guild = client.spaces.cache.get(String(guildId));
  if (!guild && typeof client.spaces.fetch === 'function') {
    guild = await client.spaces.fetch(String(guildId)).catch(() => null);
  }
  if (!guild) return null;

  let member = guild.members.cache?.get?.(userId) ?? null;
  if (!member && typeof guild.members.fetch === 'function') {
    member = await guild.members.fetch(userId).catch(() => null);
  }
  return member?.user ?? member ?? null;
}

async function processQueue(client) {
  if (processing) return;
  processing = true;
  try {
    while (queue.length > 0) {
      const entry = queue.shift();
      const userId = typeof entry === 'string' ? entry : entry.userId;
      const guildId = typeof entry === 'string' ? null : entry.guildId;
      queued.delete(queueKey(userId, guildId));
      if (getCached(userId) || isFailed(userId)) continue;

      try {
        let user = await fetchSpaceUser(client, guildId, userId);
        if (!user && typeof client.users.resolve === 'function') {
          user = await client.users.resolve(userId).catch(() => null);
        }
        if (!user && typeof client.users.fetch === 'function') {
          user = await client.users.fetch(userId).catch(() => null);
        }

        if (user) {
          cache.set(userId, { profile: snapshotUser(user, userId), fetchedAt: Date.now() });
          failed.delete(userId);
        } else {
          failed.set(userId, Date.now());
        }
      } catch (err) {
        console.error('[userProfiles] fetch failed for', userId, ':', err?.message ?? err);
        if (err?.retryAfter != null) {
          await sleep(Number(err.retryAfter) * 1000);
        } else {
          failed.set(userId, Date.now());
        }
      }

      if (queue.length > 0 && FETCH_DELAY_MS > 0) await sleep(FETCH_DELAY_MS);
    }
  } finally {
    processing = false;
  }
}

function enqueue(client, userId, guildId = null) {
  const key = queueKey(userId, guildId);
  if (getCached(userId) || queued.has(key) || isFailed(userId)) return;
  if (queue.length >= QUEUE_MAX) return;
  queue.push({ userId, guildId });
  queued.add(key);
  ensureSweeper();
  void processQueue(client);
}

function getUserProfile(client, userId, guildId = null) {
  const cached = getCached(userId);
  if (cached) return cached;
  enqueue(client, userId, guildId);
  return { id: String(userId), pending: true };
}

async function getUserProfiles(client, ids, guildId = null) {
  const profiles = {};
  for (const id of ids) {
    const cached = getCached(id);
    if (cached) {
      profiles[id] = cached;
    } else {
      enqueue(client, id, guildId);
      profiles[id] = { id: String(id), pending: true };
    }
  }
  return profiles;
}

export default { getUserProfile, getUserProfiles };
