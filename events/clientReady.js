const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const checkRoles = require('../functions/checkRoles.js').default;
const { startPolls } = require('../functions/checkPolls.js');
const { startReminders } = require('../functions/checkReminders.js');
const { loadIndex: loadReminderIndex } = require('../functions/checkReactionReminders.js');
const { loadIndex: loadTagIndex } = require('../functions/tagIndex.js');
const giveaways = require('../functions/checkGiveaways.js').default;
const scheduledMessages = require('../functions/checkScheduledMessages.js').default;
const timedRoles = require('../functions/checkTimedRoles.js').default;
const birthdays = require('../functions/checkBirthdays.js').default;
const spaceBirthdays = require('../functions/checkSpaceBirthdays.js').default;
const events = require('../functions/checkEvents.js').default;
const checkVoiceStates = require('../functions/checkVoiceStates.js').default;
const checkManage = require('../functions/checkManage.js').default;
const color = require('../functions/colorCodes.js').default;
const createApiServer = require('../api/index.js').default;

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

  const runVoiceCheck = () => void checkVoiceStates(client).catch(() => {});
  setTimeout(runVoiceCheck, 4500).unref?.();
  setInterval(runVoiceCheck, 15000).unref?.();
};
