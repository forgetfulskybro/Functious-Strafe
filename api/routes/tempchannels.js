const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { Router } = require('express');
const { RoomType } = require('@strafechat/strafe.js');
const { makeRequireApiKey } = require('../middleware.js');
const { trackResource, actorFromReq } = require('../trackSettings.js');
const { sendManagePanel } = require('../../functions/managePanel.js');

function tempChannelsRouter(client, apiKey) {
  const router = Router({ mergeParams: true });
  const requireApiKey = makeRequireApiKey(apiKey);

  router.post('/setup', requireApiKey, async (req, res) => {
    try {
      const { guildId } = req.params;
      const {
        customCategoryId = null,
        manage = false,
        managevc = false,
        channelName = null,
        channelLimit = null,
        counting = false,
        reset = false,
      } = req.body || {};

      const liveGuild = client.spaces.cache.get(guildId);
      if (!liveGuild) return res.status(404).json({ error: 'Guild not found on bot' });

      const db = await client.database.getGuild(guildId, false);
      if (!db) return res.status(404).json({ error: 'Guild not found' });

      const previous = {
        parentChannel: db.parentChannel ?? null,
        childChannel: db.childChannel ?? null,
        config: db.config ?? null,
      };

      if (reset || db.parentChannel || db.childChannel) {
        await disableTempChannels(client, guildId, db);
      }

      let category = null;
      if (customCategoryId) {
        category = client.rooms.resolve(customCategoryId);
        if (!category || !category.isSection()) {
          return res.status(400).json({ error: 'Invalid category channel' });
        }
      } else {
        category = await liveGuild.rooms.create({
          type: RoomType.SpaceSection,
          name: 'Temp Channels',
        });
      }

      const voiceChannel = await liveGuild.rooms.create({
        type: RoomType.SpaceVoice,
        name: 'Join to Create',
        parent: category.id,
        bitrate: 64000,
      });

      let manageChannelId = null;
      let manageMessageId = null;

      if (manage) {
        const manageChannel = await liveGuild.rooms.create({
          type: RoomType.SpaceText,
          name: 'Manage Temp Channels',
          parent: category.id,
        });

        await liveGuild.rooms.setPosition(manageChannel, 0).catch(() => {});

        try {
          const everyone = liveGuild.roles.cache.find((r) => r.name === '@everyone');
          if (everyone) {
            await manageChannel.permissionOverwrites.edit(everyone, {
              SendMessages: false,
              AddReactions: false,
            });
          }
        } catch {}

        const manageMsg = await sendManagePanel(client, manageChannel, db);

        manageChannelId = manageChannel.id;
        manageMessageId = manageMsg.id;
      }

      const newConfig = {
        ...(db.config ?? {}),
        ...(channelName ? { channelName: String(channelName).slice(0, 26) } : {}),
        ...(channelLimit != null
          ? { channelLimit: Math.min(99, Math.max(0, Number(channelLimit) || 0)) }
          : {}),
        counting: !!counting,
        customParent: customCategoryId || null,
        manage: manageChannelId,
        manageMessage: manageMessageId,
        managevc: !!managevc,
      };

      await client.database.updateGuild(
        guildId,
        {
          parentChannel: category.id,
          childChannel: voiceChannel.id,
          tempChannels: [],
          config: newConfig,
        },
        false
      );

      await trackResource(client, {
        userId: actorFromReq(req),
        groupId: guildId,
        category: 'tempchannels',
        key: 'tempchannels',
        action: previous.parentChannel ? 'update' : 'create',
        label: previous.parentChannel ? 'Temp Channels Reconfigured' : 'Temp Channels Setup',
        value: {
          parentChannel: category.id,
          childChannel: voiceChannel.id,
          config: newConfig,
        },
        previous,
      });

      return res.json({
        ok: true,
        parentChannel: category.id,
        childChannel: voiceChannel.id,
        config: newConfig,
      });
    } catch (err) {
      console.error('[API] POST tempchannels/setup:', err);
      return res.status(500).json({
        error: 'Failed to setup temp channels',
        detail: String(err?.message || err),
      });
    }
  });

  router.post('/reset', requireApiKey, async (req, res) => {
    try {
      const { guildId } = req.params;
      const db = await client.database.getGuild(guildId, false);
      if (!db) return res.status(404).json({ error: 'Guild not found' });

      const previous = {
        parentChannel: db.parentChannel ?? null,
        childChannel: db.childChannel ?? null,
        config: db.config ?? null,
      };

      await disableTempChannels(client, guildId, db);

      await trackResource(client, {
        userId: actorFromReq(req),
        groupId: guildId,
        category: 'tempchannels',
        key: 'tempchannels',
        action: 'delete',
        label: 'Temp Channels Reset',
        value: null,
        previous,
      });

      return res.json({ ok: true });
    } catch (err) {
      console.error('[API] POST tempchannels/reset:', err);
      return res.status(500).json({
        error: 'Failed to reset temp channels',
        detail: String(err?.message || err),
      });
    }
  });

  return router;
}

async function disableTempChannels(client, guildId, db) {
  if (Array.isArray(db.tempChannels)) {
    for (const entry of db.tempChannels) {
      const channelId = typeof entry === 'string' ? entry : entry?.channelId ?? entry?.id;
      if (!channelId) continue;
      try {
        const ch = client.rooms.resolve(channelId);
        if (ch) await ch.delete();
      } catch {}
    }
  }

  if (db.config?.manage) {
    try {
      const ch = client.rooms.resolve(db.config.manage);
      if (ch) await ch.delete();
    } catch {}
  }

  if (db.childChannel) {
    try {
      const ch = client.rooms.resolve(db.childChannel);
      if (ch) await ch.delete();
    } catch {}
  }

  if (db.parentChannel && !db.config?.customParent) {
    try {
      const ch = client.rooms.resolve(db.parentChannel);
      if (ch) await ch.delete();
    } catch {}
  }

  await client.database.updateGuild(
    guildId,
    {
      parentChannel: null,
      childChannel: null,
      tempChannels: [],
      config: {
        ...(db.config ?? {}),
        customParent: null,
        manage: null,
        manageMessage: null,
        managevc: false,
      },
    },
    false
  );
}

export default tempChannelsRouter;