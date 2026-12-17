const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const UserModel = require('../models/users.js').default;
const color = require('./colorCodes.js').default;
const { trackResource } = require('../api/trackSettings.js');
const { SIMILARITY_THRESHOLD, createProfile, sharesSignal, scoreProfiles, buildFingerprint, attachNames } = require('./messageSimilarity.js');

const WATCH_EMOJI = '⏰';
const MAX_CANDIDATES = 200;
const MAX_WATCHERS = 5;
const SUPPRESS_TTL_MS = 10 * 60 * 1000;
const channelIndex = new Map();
const userIndex = new Map();
const userLocks = new Map();
const suppressedMessages = new Set();
let pendingSelfSends = 0;
const selfSendWaiters = [];

function suppressMessage(messageId) {
  if (!messageId) return;
  const key = String(messageId);
  suppressedMessages.add(key);
  const timer = setTimeout(() => suppressedMessages.delete(key), SUPPRESS_TTL_MS);
  timer.unref?.();
}

function isSuppressed(messageId) {
  return Boolean(messageId) && suppressedMessages.has(String(messageId));
}

export function beginSelfSend() {
  pendingSelfSends += 1;
}

export function endSelfSend(messageId) {
  if (messageId) suppressMessage(messageId);
  pendingSelfSends = Math.max(0, pendingSelfSends - 1);
  if (pendingSelfSends === 0 && selfSendWaiters.length > 0) {
    for (const resolve of selfSendWaiters.splice(0)) resolve();
  }
}

function waitForSelfSends() {
  if (pendingSelfSends === 0) return Promise.resolve();
  return new Promise((resolve) => selfSendWaiters.push(resolve));
}

function channelKey(guildId, channelId) {
  return `${guildId}:${channelId}`;
}

function channelDisplay(channelId, channelName) {
  const id = channelId ? String(channelId) : '';
  if (channelName) return `#${channelName} (${id})`;
  return id ? `#${id}` : 'unknown room';
}

function shorten(text, max = 120) {
  const flat = String(text || '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function normalizeWatcher(watcher) {
  if (!watcher) return null;
  const value = watcher.toObject ? watcher.toObject() : watcher;
  if (!value || !value.id || !value.guildId || !value.channelId) return null;
  return {
    ...value,
    guildName: value.guildName || '',
    channelName: value.channelName || '',
    attachmentNames: Array.isArray(value.attachmentNames) ? value.attachmentNames : [],
  };
}

function insertEntry(index, key, entry) {
  const list = index.get(key);
  if (list) {
    list.push(entry);
    return;
  }
  index.set(key, [entry]);
}

function dropEntry(index, key, entry) {
  const list = index.get(key);
  if (!list) return;
  const next = list.filter((item) => item.watcher.id !== entry.watcher.id);
  if (next.length === 0) index.delete(key);
  else index.set(key, next);
}

function makeEntry(userId, watcher) {
  return {
    userId,
    watcher,
    profile: createProfile(watcher.fingerprint, watcher.attachmentNames),
  };
}

function withLock(key, task) {
  const previous = userLocks.get(key) || Promise.resolve();
  const current = previous.then(task, task);

  userLocks.set(key, current);

  const release = () => {
    if (userLocks.get(key) === current) userLocks.delete(key);
  };

  return current.then(
    (value) => {
      release();
      return value;
    },
    (err) => {
      release();
      throw err;
    },
  );
}

export async function addWatcher(client, userId, watcher) {
  const entry = makeEntry(userId, watcher);
  insertEntry(channelIndex, channelKey(watcher.guildId, watcher.channelId), entry);
  insertEntry(userIndex, userId, entry);
  return entry;
}

export async function findBestWatcher(profile, guildId, channelId) {
  if (!guildId || !channelId) return null;

  const list = channelIndex.get(channelKey(guildId, channelId));
  if (!list || list.length === 0) return null;
  if (!profile.fingerprint && profile.attachmentNames.length === 0) return null;

  let best = null;
  let bestScore = 0;
  const limit = Math.min(list.length, MAX_CANDIDATES);

  for (let i = 0; i < limit; i++) {
    const entry = list[i];
    if (!sharesSignal(entry.profile, profile)) continue;
    const score = scoreProfiles(entry.profile, profile);
    if (score < SIMILARITY_THRESHOLD || score <= bestScore) continue;
    best = entry;
    bestScore = score;
  }

  if (!best) return null;
  return { userId: best.userId, watcher: best.watcher, score: bestScore };
}

export async function findUserWatcher(userId, profile, guildId, channelId) {
  const list = userIndex.get(userId);
  if (!list || list.length === 0) return null;
  if (!profile.fingerprint && profile.attachmentNames.length === 0) return null;

  let best = null;
  let bestScore = 0;

  for (const entry of list) {
    if (entry.watcher.guildId !== guildId) continue;
    if (entry.watcher.channelId !== channelId) continue;
    if (!sharesSignal(entry.profile, profile)) continue;
    const score = scoreProfiles(entry.profile, profile);
    if (score < SIMILARITY_THRESHOLD || score <= bestScore) continue;
    best = entry;
    bestScore = score;
  }

  if (!best) return null;
  return { userId, watcher: best.watcher, score: bestScore };
}

async function collectEntries(filter) {
  const results = [];
  const docs = await UserModel.find(filter).limit(MAX_CANDIDATES).lean();

  for (const doc of docs) {
    for (const watcher of doc.reactionReminders || []) {
      const value = normalizeWatcher(watcher);
      if (value) results.push({ userId: doc.userId, watcher: value });
    }
  }

  return results;
}

export async function removeWatchers(client, userId, predicate, options = {}) {
  return withLock(userId, async () => {
    let userData = await client.database.getUser(userId, false);
    if (!userData) userData = await client.database.getUser(userId, true);

    const watchers = (userData?.reactionReminders || [])
      .map(normalizeWatcher)
      .filter(Boolean);
    const removed = watchers.filter(predicate);
    if (removed.length === 0) return [];

    const removedIds = new Set(removed.map((watcher) => watcher.id));
    const kept = watchers.filter((watcher) => !removedIds.has(watcher.id));

    await client.database.updateUser(userId, { reactionReminders: kept }, true);

    for (const watcher of removed) {
      dropEntry(channelIndex, channelKey(watcher.guildId, watcher.channelId), { watcher });
      dropEntry(userIndex, userId, { watcher });

      await trackResource(client, {
        userId,
        groupId: watcher.guildId,
        category: 'reminders',
        key: 'reactionReminder',
        action: 'delete',
        label: 'Reminder Watcher',
        value: null,
        previous: {
          id: watcher.id,
          guildId: watcher.guildId,
          channelId: watcher.channelId,
          sourceMessageId: watcher.sourceMessageId,
          durationSeconds: watcher.durationSeconds,
          createdAt: watcher.createdAt,
        },
      }).catch(() => {});
    }

    
    if (options.notify !== false && options.reasonKey && removed.length > 0) {
      console.log(
        color(
          '%',
          `%e[Reminders]%7 :: Removed ${removed.length} watcher(s) for ${userId} (${options.reasonKey})`,
        ),
      );
    }

    return removed;
  });
}

export async function updateWatcher(client, userId, watcherId, updates) {
  return withLock(userId, async () => {
    let userData = await client.database.getUser(userId, false);
    if (!userData) userData = await client.database.getUser(userId, true);

    const watchers = (userData?.reactionReminders || [])
      .map(normalizeWatcher)
      .filter(Boolean);
    const existing = watchers.find((watcher) => watcher.id === watcherId);
    if (!existing) return null;

    const updated = normalizeWatcher({ ...existing, ...updates });
    if (!updated) return null;

    const next = watchers.map((watcher) => (watcher.id === watcherId ? updated : watcher));
    await client.database.updateUser(userId, { reactionReminders: next }, false);

    dropEntry(channelIndex, channelKey(existing.guildId, existing.channelId), { watcher: existing });
    dropEntry(userIndex, userId, { watcher: existing });
    insertEntry(channelIndex, channelKey(updated.guildId, updated.channelId), makeEntry(userId, updated));
    insertEntry(userIndex, userId, makeEntry(userId, updated));

    return updated;
  });
}

export async function removeChannel(client, guildId, channelId, channelName) {
  const affected = await collectEntries({ 'reactionReminders.channelId': channelId });
  if (affected.length === 0) return 0;

  let removed = 0;
  for (const entry of affected) {
    const result = await removeWatchers(
      client,
      entry.userId,
      (watcher) => watcher.guildId === guildId && watcher.channelId === channelId,
      { reasonKey: 'Commands.remind.reasonChannelDeleted', channelName },
    );
    removed += result.length;
  }
  return removed;
}

export async function removeGuild(client, guildId, guildName) {
  const affected = await collectEntries({ 'reactionReminders.guildId': guildId });
  if (affected.length === 0) return 0;

  let removed = 0;
  for (const entry of affected) {
    const result = await removeWatchers(
      client,
      entry.userId,
      (watcher) => watcher.guildId === guildId,
      { reasonKey: 'Commands.remind.reasonGuildDeleted', target: guildName || guildId },
    );
    removed += result.length;
  }
  return removed;
}

export async function checkMessage(client, message) {
  if (!message) return false;
  if (isSuppressed(message.id)) return false;
  if (!message.spaceId || !message.roomId) return false;

  if (client?.user?.id && message.author?.id === client.user.id && pendingSelfSends > 0) {
    await waitForSelfSends();
    if (isSuppressed(message.id)) return false;
  }

  const profile = createProfile(buildFingerprint(message), attachNames(message));
  if (!profile.fingerprint && profile.attachmentNames.length === 0) return false;

  const match = await findBestWatcher(profile, message.spaceId, message.roomId);
  if (!match) return null;

  await message.react?.(WATCH_EMOJI).catch(() => {});

  try {
    const user = await client.database.getUser(match.userId, true);
    const watchers = user?.reactionReminders || [];
    const watcher = watchers.find((item) => item.id === match.watcher.id);
    if (watcher) {
      await client.database.updateUser(
        match.userId,
        {
          reactionReminders: watchers.map((item) =>
            item.id === watcher.id ? { ...item, matches: (item.matches || 0) + 1 } : item,
          ),
        },
        true,
      );
    }
  } catch {
    
  }

  return true;
}

export async function loadIndex(client) {
  channelIndex.clear();
  userIndex.clear();

  try {
    const users = await UserModel.find({ 'reactionReminders.0': { $exists: true } });
    let count = 0;

    for (const user of users) {
      const userId = user.userId;
      for (const raw of user.reactionReminders || []) {
        const watcher = normalizeWatcher(raw);
        if (!watcher) continue;
        insertEntry(channelIndex, channelKey(watcher.guildId, watcher.channelId), makeEntry(userId, watcher));
        insertEntry(userIndex, userId, makeEntry(userId, watcher));
        count += 1;
      }
    }

    console.log(color('%', `%2[Reminders]%7 :: Loaded ${count} reaction watcher(s)`));
    return count;
  } catch (err) {
    console.log(color('%', `%4[Reminders]%7 :: Failed to load reaction watchers :: ${err}`));
    return 0;
  }
}

export function watcherCount() {
  return userIndex.size === 0
    ? 0
    : [...userIndex.values()].reduce((total, list) => total + list.length, 0);
}

export { WATCH_EMOJI, MAX_WATCHERS, channelDisplay, shorten };
