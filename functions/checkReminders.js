const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { setTimeout: delay } = require('node:timers/promises');
const { beginSelfSend, endSelfSend } = require('./checkReactionReminders.js');

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
const TWELVE_HOURS_SECONDS = 12 * 60 * 60;

let refreshTimer = null;
let clientRef = null;

const reminderQueue = new Map();
let windowEndTime = 0;

function formatTimeWithTimezone(timestamp) {
  return `<t:${timestamp}:f>`;
}

export async function sendGuildReminderWithRetry(
  client,
  roomId,
  userId,
  message,
  createdAt,
  maxRetries = 3,
) {
  const timestampText = formatTimeWithTimezone(createdAt);

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const room = await client.rooms.fetch(roomId);
      if (room) {
        beginSelfSend();
        let sent;
        try {
          sent = await room.send(`<@${userId}>, reminder from ${timestampText}: ${message}`);
        } finally {
          endSelfSend(sent?.id);
        }
        return { success: true };
      }
    } catch (err) {
      if (attempt === maxRetries) return { success: false, error: err };
      await delay(1000 * attempt);
    }
  }

  return { success: false };
}


export async function sendDMReminderWithRetry() {
  return { success: false, error: new Error('Strafe does not support direct messages') };
}

async function deleteReminderFromDB(userId, reminderId) {
  try {
    if (!clientRef?.database) return;
    await clientRef.database.deleteUserReminder(userId, reminderId);
  } catch {
    
  }
}

async function processReminder(client, userId, reminder) {
  const queueKey = `${userId}:${reminder.id}`;
  reminderQueue.delete(queueKey);

  if (reminder.type === 'guild') {
    await sendGuildReminderWithRetry(
      client,
      reminder.channelId,
      userId,
      reminder.message,
      reminder.createdAt,
    );
  } else {
    await sendDMReminderWithRetry(client, userId, reminder.message, reminder.createdAt);
  }

  await deleteReminderFromDB(userId, reminder.id);
}

function addReminderToQueue(userId, reminder) {
  const now = Date.now();
  const reminderTime = Number(reminder.timestamp) * 1000;
  const queueKey = `${userId}:${reminder.id}`;

  const existing = reminderQueue.get(queueKey);
  if (existing?.timeout) clearTimeout(existing.timeout);

  const wait = reminderTime - now;

  if (wait <= 0) {
    void processReminder(clientRef, userId, reminder);
    return;
  }

  const timeout = setTimeout(() => {
    void processReminder(clientRef, userId, reminder);
  }, wait);
  timeout.unref?.();

  reminderQueue.set(queueKey, {
    timeout,
    userId,
    reminderId: reminder.id,
    timestamp: reminder.timestamp,
  });
}

function removeReminderFromQueue(userId, reminderId) {
  const queueKey = `${userId}:${reminderId}`;
  const queued = reminderQueue.get(queueKey);
  if (queued?.timeout) clearTimeout(queued.timeout);
  reminderQueue.delete(queueKey);
}

async function loadRemindersIntoQueue() {
  if (!clientRef?.database) return;

  const now = Math.floor(Date.now() / 1000);
  windowEndTime = now + TWELVE_HOURS_SECONDS;

  for (const value of reminderQueue.values()) {
    if (value.timeout) clearTimeout(value.timeout);
  }
  reminderQueue.clear();

  try {
    const users = await clientRef.database.userModel
      .find({
        'reminders.0': { $exists: true },
        'reminders.timestamp': { $lte: windowEndTime },
      })
      .lean();

    for (const userData of users) {
      const upcoming = (userData.reminders || []).filter(
        (reminder) => Number(reminder.timestamp) <= windowEndTime,
      );
      for (const reminder of upcoming) {
        addReminderToQueue(userData.userId, reminder);
      }
    }
  } catch {
    
  }
}

export async function handleNewReminder(userId, reminder) {
  if (Number(reminder.timestamp) <= windowEndTime) {
    addReminderToQueue(userId, reminder);
  }
}

export function handleDeletedReminder(userId, reminderId) {
  removeReminderFromQueue(userId, reminderId);
}

export function getRemainingWindowMs() {
  return Math.max(0, windowEndTime * 1000 - Date.now());
}

export function getQueueStatus() {
  return {
    queueSize: reminderQueue.size,
    windowEndTime,
    remainingWindowMs: getRemainingWindowMs(),
  };
}

export function startReminders(client) {
  clientRef = client;
  void loadRemindersIntoQueue();

  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(() => {
    void loadRemindersIntoQueue();
  }, TWELVE_HOURS_MS);
  refreshTimer.unref?.();
}

export function stopReminders() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }

  for (const value of reminderQueue.values()) {
    if (value.timeout) clearTimeout(value.timeout);
  }
  reminderQueue.clear();
  clientRef = null;
}
