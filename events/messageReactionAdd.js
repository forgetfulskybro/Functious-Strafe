const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const collectorHandler = require('../reactionHandlers/collector.js').default;
const editCollectorHandler = require('../reactionHandlers/editCollector.js').default;
const roleReaction = require('../reactionHandlers/roleReaction.js').default;
const pagination = require('../reactionHandlers/pagination.js').default;
const pollHandler = require('../reactionHandlers/poll.js').default;
const reminderReaction = require('../reactionHandlers/reminderReaction.js').default;
const eventHandler = require('../reactionHandlers/event.js').default;
const formHandler = require('../reactionHandlers/form.js').default;
const giveawayHandler = require('../reactionHandlers/giveaway.js').default;
const mediaRating = require('../reactionHandlers/mediaRating.js').default;
const timezoneHandler = require('../reactionHandlers/timezone.js').default;
const scheduleCollectorHandler = require('../reactionHandlers/scheduleCollector.js').default;
const customCollectorHandler = require('../reactionHandlers/customCollector.js').default;
const manageVCHandler = require('../reactionHandlers/manageVC.js').default;
const Giveaways = require('../models/giveaways.js').default;
const { WATCH_EMOJI } = require('../functions/checkReactionReminders.js');
const parseTime = require('../functions/parseTime.js').default;
const { manageReactionAction } = require('../functions/managePanel.js');

export default async (client, reaction, user) => {
  if (!reaction || !user) return;
  if (user.bot || user.id === client.user?.id) return;

  const message = reaction.message;
  if (!message) return;

  const messageId = message.id;
  const emojiName = reaction.emoji?.name;
  const emote = reaction.emoji?.id ? `<:${emojiName}:${reaction.emoji.id}>` : emojiName;

  if (await eventHandler(client, reaction, user.id, message, 'add').catch(() => false)) return;
  if (await formHandler(client, reaction, user.id, message, 'add').catch(() => false)) return;

  const session = client.messageCollector.get(user.id);
  if (session?.custom && (session.controlMessageId === messageId || session.reactionMessageId === messageId)) {
    return customCollectorHandler(
      client, reaction, user.id, session, message.room, message, emojiName, 'add',
    ).catch(() => {});
  }

  if (client.messageCollector.has(user.id) && !session?.custom) {
    const handled = await collectorHandler(client, reaction, user, 'add').catch(() => false);
    if (handled) return;
  }

  if (client.messageEdit.has(user.id)) {
    const handled = await editCollectorHandler(client, reaction, user, 'add').catch(() => false);
    if (handled) return;
  }

  const scheduleSession = client.scheduleCollector.get(user.id);
  if (scheduleSession?.botMessage === messageId) {
    return scheduleCollectorHandler(
      client, reaction, user.id, scheduleSession, message.room, message, emojiName, 'add',
    ).catch(() => {});
  }

  if (reaction.emoji?.name === WATCH_EMOJI) {
    const handled = await reminderReaction(client, reaction, user.id, message).catch(() => false);
    if (handled) return;
  }

  if (emojiName === '⌚' && message.author?.id === user.id) {
    const userData = await client.database.getUser(user.id, false).catch(() => null);
    if (userData?.timezone && parseTime(message.content, userData.timezone)) {
      return timezoneHandler(client, message, user.id).catch(() => {});
    }
  }

  const manageAction = manageReactionAction(reaction);
  if (manageAction) {
    return manageVCHandler(client, reaction, user.id, manageAction).catch(() => {});
  }

  if (await pagination(client, reaction, user).catch(() => false)) return;

  const pollCheck = client.polls.get(String(messageId));
  if (pollCheck) {
    await pollHandler(client, reaction, user, pollCheck, 'add').catch(() => {});
    return;
  }

  const giveaway = await Giveaways.findOne({ messageId }).catch(() => null);
  if (giveaway) {
    return giveawayHandler(client, reaction, user.id, giveaway, emojiName, 'add').catch(() => {});
  }

  const guildDb = await client.database
    .getGuild(message.spaceId, false)
    .catch(() => null);
  const mediaChannel = guildDb?.mediaChannels?.find((entry) => entry.channelId === message.roomId);
  if (mediaChannel) {
    return mediaRating(
      client, reaction, user.id, mediaChannel, message, emojiName, 'add',
    ).catch(() => {});
  }

  await roleReaction(client, reaction, user, 'add').catch(() => {});

  const collectors = client.reactionCollectors.get(String(messageId));
  if (collectors) {
    for (const collector of [...collectors]) collector.handle('MESSAGE_REACTION_ADD', reaction, user);
  }
};
