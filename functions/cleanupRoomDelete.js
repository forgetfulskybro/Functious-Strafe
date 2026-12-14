import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import * as __req4 from '../models/giveaways.js';
const Giveaways = __req4.default ?? __req4;
import * as __req5 from '../models/polls.js';
const Polls = __req5.default ?? __req5;
import * as __req1 from '../api/trackSettings.js';
const {trackGuildUpdates, trackResource} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from '../functions/checkReactionReminders.js';
const {removeChannel} = { ...(__req2.default ?? {}), ...__req2 };
import * as __req3 from '../functions/stickyMessages.js';
const {removeChannelStickies} = { ...(__req3.default ?? {}), ...__req3 };

const UNKNOWN = "Unknown (Deleted manually)";

export default async (client, channel) => {
  const guildId = channel.spaceId;

  removeChannel(client, guildId, channel.id, channel.name).catch(() => {});

  const db = await client.database.getGuild(guildId);
  if (!db) return;

  const parentChannelId = db.config?.customParent || db.parentChannel;
  if (channel.id === parentChannelId || channel.id === db.childChannel) {
    const updates = {
      parentChannel: null,
      childChannel: null,
      tempChannels: [],
      config: null,
    };
    await client.database.updateGuild(guildId, updates);
    await trackGuildUpdates(client, {
      guildId,
      userId: UNKNOWN,
      existing: db,
      updates,
    });
  }

  const rolesInChannel = db.roles.filter(r => r.chanId === channel.id);
  await client.database.updateGuildAtomic(guildId, {
    $pull: { roles: { chanId: channel.id } },
  });
  if (rolesInChannel.length > 0) {
    for (const panel of rolesInChannel) {
      await trackResource(client, {
        userId: UNKNOWN,
        groupId: guildId,
        category: 'reactionroles',
        key: 'roles',
        action: 'delete',
        label: 'Reaction Role Panel',
        value: null,
        previous: {
          msgId: panel.msgId,
          chanId: panel.chanId,
          exclusive: panel.exclusive ?? null,
          roles: panel.roles,
          custom: panel.custom === true,
        },
      });
    }
  }

  const mediaChannels = db.mediaChannels ?? [];
  const removedMc = mediaChannels.find((mc) => mc.channelId === channel.id);
  if (removedMc) {
    const updatedMedia = mediaChannels.filter((mc) => mc.channelId !== channel.id);
    await client.database.updateGuild(guildId, { mediaChannels: updatedMedia });
    await trackGuildUpdates(client, {
      guildId,
      userId: UNKNOWN,
      existing: db,
      updates: { mediaChannels: updatedMedia },
    });
  }

  try {
    const stickies = await removeChannelStickies(client, guildId, channel.id);
    if (stickies) {
      await trackGuildUpdates(client, {
        guildId,
        userId: UNKNOWN,
        existing: db,
        updates: { stickies },
      });
    }
  } catch {}

  
  
  
  
  
  
  
  

  const channelGiveaways = await Giveaways.find({ serverId: guildId, channelId: channel.id }).catch(() => []);
  if (channelGiveaways.length > 0) {
    await Giveaways.deleteMany({ serverId: guildId, channelId: channel.id });
    await Promise.allSettled(channelGiveaways.map((g) =>
      trackResource(client, {
        userId: UNKNOWN,
        groupId: guildId,
        category: 'giveaways',
        key: 'giveaway',
        action: 'delete',
        label: 'Giveaway',
        value: null,
        previous: {
          messageId: g.messageId,
          channelId: g.channelId,
          prize: g.prize ?? null,
          winners: g.winners ?? null,
          owner: g.owner ?? null,
        },
      })
    ));
  }

  const channelPolls = await Polls.find({ serverId: guildId, channelId: channel.id }).catch(() => []);
  if (channelPolls.length > 0) {
    await Polls.deleteMany({ serverId: guildId, channelId: channel.id });

    for (const p of channelPolls) {
      if (p?.messageId && client.polls?.has(p.messageId)) {
        const entry = client.polls.get(p.messageId);
        try {
          if (entry?.poll?.debounceTimer) clearTimeout(entry.poll.debounceTimer);
          if (entry?.poll) {
            entry.poll.voteQueue = [];
            entry.poll.canvas = null;
            entry.poll.ctx = null;
          }
        } catch {}
        client.polls.delete(p.messageId);
      }
    }
    await Promise.allSettled(channelPolls.map((p) =>
      trackResource(client, {
        userId: UNKNOWN,
        groupId: guildId,
        category: 'polls',
        key: 'poll',
        action: 'delete',
        label: 'Poll',
        value: null,
        previous: {
          messageId: p.messageId,
          channelId: p.channelId,
          question: p.desc ?? null,
          owner: p.owner ?? null,
        },
      })
    ));
  }
};