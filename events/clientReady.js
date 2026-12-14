import checkRoles from '../functions/checkRoles.js';
import { startPolls } from '../functions/checkPolls.js';
import { startReminders } from '../functions/checkReminders.js';
import { loadIndex as loadReminderIndex } from '../functions/checkReactionReminders.js';
import { loadIndex as loadTagIndex } from '../functions/tagIndex.js';
import giveaways from '../functions/checkGiveaways.js';
import scheduledMessages from '../functions/checkScheduledMessages.js';
import timedRoles from '../functions/checkTimedRoles.js';
import birthdays from '../functions/checkBirthdays.js';
import spaceBirthdays from '../functions/checkSpaceBirthdays.js';
import events from '../functions/checkEvents.js';
import checkVoiceStates from '../functions/checkVoiceStates.js';
import checkManage from '../functions/checkManage.js';
import color from '../functions/colorCodes.js';
import createApiServer from '../api/index.js';

export default async (client) => {
  console.log(color('%', `%2[Bot_Ready]%7 :: ${client.user.username} is ready`));

  if (!client.apiServer) {
    client.apiServer = createApiServer(client);
  }

  client.observedVoiceUsers ??= new Map();
  client.observedVoiceBots ??= new Map();

  await checkRoles(client).catch(() => {});
  await startPolls(client).catch(() => {});

  startReminders(client);
  await loadReminderIndex(client).catch(() => {});
  await loadTagIndex(client).catch(() => {});

  
  try { await giveaways.startCron(client); } catch {}
  try { scheduledMessages.startCron(client); } catch {}
  try { timedRoles.startCron(client); } catch {}
  try { birthdays.startBirthdayCheck(client); } catch {}
  try { spaceBirthdays.startSpaceBirthdayCheck(client); } catch {}
  try { events.startEventCron(client); } catch {}
  try { await checkManage(client); } catch {}

  setTimeout(() => void checkVoiceStates(client).catch(() => {}), 4500).unref?.();
};
