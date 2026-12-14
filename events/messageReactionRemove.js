import collectorHandler from '../reactionHandlers/collector.js';
import editCollectorHandler from '../reactionHandlers/editCollector.js';
import roleReaction from '../reactionHandlers/roleReaction.js';
import pollHandler from '../reactionHandlers/poll.js';
import eventHandler from '../reactionHandlers/event.js';
import formHandler from '../reactionHandlers/form.js';
import giveawayHandler from '../reactionHandlers/giveaway.js';
import mediaRating from '../reactionHandlers/mediaRating.js';
import scheduleCollectorHandler from '../reactionHandlers/scheduleCollector.js';
import customCollectorHandler from '../reactionHandlers/customCollector.js';
import Giveaways from '../models/giveaways.js';

export default async (client, reaction, user) => {
  if (!reaction || !user) return;
  if (user.bot || user.id === client.user?.id) return;

  const message = reaction.message;
  if (!message) return;

  const messageId = message.id;
  const emojiName = reaction.emoji?.name;

  if (await eventHandler(client, reaction, user.id, message, 'remove').catch(() => false)) return;
  if (await formHandler(client, reaction, user.id, message, 'remove').catch(() => false)) return;

  const session = client.messageCollector.get(user.id);
  if (session?.custom) {
    return customCollectorHandler(
      client, reaction, user.id, session, message.room, message, emojiName, 'remove',
    ).catch(() => {});
  }

  if (client.messageCollector.has(user.id)) {
    const handled = await collectorHandler(client, reaction, user, 'remove').catch(() => false);
    if (handled) return;
  }

  if (client.messageEdit.has(user.id)) {
    const handled = await editCollectorHandler(client, reaction, user, 'remove').catch(() => false);
    if (handled) return;
  }

  const scheduleSession = client.scheduleCollector.get(user.id);
  if (scheduleSession?.botMessage === messageId) {
    return scheduleCollectorHandler(
      client, reaction, user.id, scheduleSession, message.room, message, emojiName, 'remove',
    ).catch(() => {});
  }

  const pollCheck = client.polls.get(String(messageId));
  if (pollCheck) {
    await pollHandler(client, reaction, user, pollCheck, 'remove').catch(() => {});
    return;
  }

  const giveaway = await Giveaways.findOne({ messageId }).catch(() => null);
  if (giveaway && !giveaway.ended) {
    return giveawayHandler(client, reaction, user.id, giveaway, emojiName, 'remove').catch(() => {});
  }

  const guildDb = await client.database
    .getGuild(message.spaceId, false)
    .catch(() => null);
  const mediaChannel = guildDb?.mediaChannels?.find((entry) => entry.channelId === message.roomId);
  if (mediaChannel) {
    return mediaRating(
      client, reaction, user.id, mediaChannel, message, emojiName, 'remove',
    ).catch(() => {});
  }

  await roleReaction(client, reaction, user, 'remove').catch(() => {});

  const collectors = client.reactionCollectors.get(String(messageId));
  if (collectors) {
    for (const collector of [...collectors]) collector.handle('MESSAGE_REACTION_REMOVE', reaction, user);
  }
};
