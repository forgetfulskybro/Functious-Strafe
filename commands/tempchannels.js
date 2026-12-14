import getRoom from '../functions/getRoom.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder, PermissionFlagsBits } from '@strafechat/strafe.js';
import * as __req1 from '../api/trackSettings.js';
const {trackGuildUpdates} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from '../functions/managePanel.js';
const {sendManagePanel} = { ...(__req2.default ?? {}), ...__req2 };
import * as __req3 from '../functions/dashboardHelp.js';

import { applyVars } from '../functions/text.js';
const {dashboardHelpField} = { ...(__req3.default ?? {}), ...__req3 };
const emoji = require('../functions/emoji.js');

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const EMBED_COLORS = {
  ERROR: '#FF0000',
};

const VALID_FIELDS = ['name', 'limit', 'counting', 'category', 'manage', 'managevc'];

export default {
  config: {
    name: "tempchannels",
    usage: "help",
    cooldown: 3000,
    available: true,
    permissions: {
      name: "Manage Guild",
      bitField: PermissionFlagsBits.ManageSpace,
    },
    aliases: ["tc", "tempchannel"],
  },
  run: async (client, message, args, db) => {
    function createEmbed(color = db.theme, title = null, description = null) {
      const embed = new EmbedBuilder().setColor(color);
      if (title) embed.setTitle(title);
      if (description) embed.setDescription(description);
      return embed;
    }

    function parseArguments(argsString) {
      const matches = [...argsString.matchAll(/\{\s*([a-zA-Z]+)(?:\s*:\s*((?:[^{}]|\{[^{}]*\})*))?\}/g)];
      const parsed = Object.create(null);
      for (const m of matches) parsed[m[1].toLowerCase()] = (m[2] ?? "").trim();
      return parsed;
    }

    function validateChannelName(name, command, client, db) {
      const n = emoji.emojify(String(name).trim());
      if (n.length === 0) {
        return {
          valid: false,
          embed: createEmbed(EMBED_COLORS.ERROR, null, 
            `Please provide a channel name that will be used when creating temporary channels.\n**Example**:\n\`${db.prefix}tc ${command} {name:My Channel}\`\n- This example will only change the name of temporary channel names to whatever text you put.`
          )
        };
      }
      
      if (n.length > 26) {
        return {
          valid: false,
          embed: createEmbed(EMBED_COLORS.ERROR, null,
            `Channel names cannot be longer than 26 characters.\n**Example**:\n\`${db.prefix}tc ${command} {name:My Channel}\`\n- This example will only change the name of temporary channel names to whatever text you put.`
          )
        };
      }
      
      return { valid: true, value: n };
    }

    function validateChannelLimit(limit, command, client, db) {
      const n = Number(String(limit).trim());
      if (!Number.isFinite(n) || n < 0 || n > 99) {
        return {
          valid: false,
          embed: createEmbed(EMBED_COLORS.ERROR, null,
            `Please provide a channel user limit that is equal to or below 99.\n**Example**:\n\`${db.prefix}tc ${command} {limit:5}\`\n- This example will only change the user limit for voice channels to only allow 5 users to join.`
          )
        };
      }
      
      return { valid: true, value: n };
    }

    async function resolveCategory(guild, categoryInput, client, db, command) {
      if (!categoryInput) return null;
      categoryInput = emoji.emojify(categoryInput);
      
      if (categoryInput === "") {
        return {
          valid: false,
          embed: createEmbed(EMBED_COLORS.ERROR, null,
            `Please provide a valid category name or ID.\n**Example**:\n\`${db.prefix}tc ${command} {category:Temp Channels}\``
          )
        };
      }

      const channels = await guild.rooms.fetch();
      const byId = channels?.find((c) => c.id === categoryInput) ?? null;
      const byName = channels?.find?.(
        (c) => c?.name?.toLowerCase?.() === categoryInput.toLowerCase(),
      ) ?? null;
      const resolved = byId ?? byName;

      if (!resolved || resolved.type !== 5) {
        return {
          valid: false,
          embed: createEmbed(EMBED_COLORS.ERROR, null,
            `Please provide a valid category name or ID.\n**Example**:\n\`${db.prefix}tc ${command} {category:Temp Channels}\``
          )
        };
      }

      return { valid: true, value: resolved };
    }

    function checkSetupExists(db, client, message) {
      if (!db.parentChannel || !db.childChannel) {
        message.reply({
          embeds: [
            createEmbed(EMBED_COLORS.ERROR, null,
              `Temporary channels are not set up for this space. Use \`f!tc help\` to get started.`
            ),
          ],
        });
        return false;
      }
      return true;
    }

    function checkNotSetupForSet(db, client, message, baseCommand, reset = false) {
      if ((db.parentChannel || db.childChannel) && !reset) {
        const base = String(message.content ?? `${db.prefix}tc ${baseCommand}`).trim();
        const suggestion = base.includes("{reset:") ? base : `${base} {reset}`;
        message.reply({
          embeds: [
            createEmbed(EMBED_COLORS.ERROR, null,
              `${applyVars("This space already has temporary channels set up. If you want to continue, you need to reset the existing setup first by adding `{option}` to your command.", { "option": "{reset}" })}\n\n\`\`\`\n${suggestion}\n\`\`\``
            ),
          ],
        });
        return false;
      }
      return true;
    }
  
    async function updateLoadingMessage(msg, embed, steps, currentStep, manageEnabled = false, isDeleting = false, willCreate = true, usingCustomCategory = false) {
      const stepEmojis = {
        pending: '⏳',
        active: '⏳',
        done: '✅',
        skip: '⏭️'
      };
      
      let description = '';
      
      if (isDeleting) {
        const deleteSteps = [
          ...(steps.delTemps ? [{ key: 'delTemps', label: "Deleting temporary channels", emoji: '🗑️' }] : []),
          ...(steps.delMain ? [{ key: 'delMain', label: "Deleting main voice channel", emoji: '🔊' }] : []),
          ...(steps.delCategory ? [{ key: 'delCategory', label: "Deleting category", emoji: '📁' }] : []),
          ...(steps.delManage ? [{ key: 'delManage', label: "Deleting menu channel", emoji: '📋' }] : [])
        ];
        
        for (const step of deleteSteps) {
          let status = stepEmojis.pending;
          if (steps[step.key] === 'active') status = stepEmojis.active;
          if (steps[step.key] === 'done') status = stepEmojis.done;
          description += `${status} ${step.emoji} ${step.label}\n`;
        }
        
        if (deleteSteps.length === 0) {
          description = "✅ Nothing to delete";
        }
        
        if (willCreate) {
          description += '\n' + ("**Creating new setup..**") + '\n\n';
        }
      }
      
      if (willCreate) {
        const categoryLabel = usingCustomCategory 
          ? "Using existing category" || 'Using existing category'
          : "Creating parent category";
        
        const allSteps = [
          { key: 'category', label: categoryLabel, emoji: '📁' },
          { key: 'voice', label: "Creating main voice channel", emoji: '🔊' },
          ...(manageEnabled ? [
            { key: 'manageChannel', label: "Creating menu channel", emoji: '📋' },
            { key: 'manageMessage', label: "Creating menu message", emoji: '📝' }
          ] : [])
        ];
        
        for (const step of allSteps) {
          let status = stepEmojis.pending;
          if (steps[step.key] === 'active') status = stepEmojis.active;
          if (steps[step.key] === 'done') status = stepEmojis.done;
          if (steps[step.key] === 'skip') status = stepEmojis.skip;
          description += `${status} ${step.emoji} ${step.label}\n`;
        }
      } else if (manageEnabled && !isDeleting) {
        const manageOnlySteps = [
          { key: 'manageChannel', label: "Creating menu channel", emoji: '📋' },
          { key: 'manageMessage', label: "Creating menu message", emoji: '📝' }
        ];
        
        for (const step of manageOnlySteps) {
          let status = stepEmojis.pending;
          if (steps[step.key] === 'active') status = stepEmojis.active;
          if (steps[step.key] === 'done') status = stepEmojis.done;
          if (steps[step.key] === 'skip') status = stepEmojis.skip;
          description += `${status} ${step.emoji} ${step.label}\n`;
        }
      }
      
      embed.setDescription(description || "Processing setup...");
      return await msg.edit({ embeds: [embed] });
    }

    async function configManage(type, msg, category = null, loadingMsg = null, loadingEmbed = null, steps = null, skipBaseSteps = false) {
      if (type === "create") {
        if (loadingMsg && loadingEmbed && steps) {
          steps.manageChannel = 'active';
          await updateLoadingMessage(loadingMsg, loadingEmbed, steps, 'manageChannel', true, false, !skipBaseSteps, false);
          await delay(500);
        }
        
        const channel = await msg.space.rooms.create({
          type: 3,
          name: "Manage Voice Chat",
          parent: category ? category.id : db.config?.customParent ? db.config?.customParent : db.parentChannel,
        });
        
        const everyoneRole = msg.space.roles.everyone ?? msg.space.roles.cache.find((r) => r.name === "@everyone");
        if (everyoneRole) {
          await channel.permissionOverwrites.edit(everyoneRole.id, {
            SendMessages: false,
            AddReactions: false,
          });
        }
        
        if (loadingMsg && loadingEmbed && steps) {
          steps.manageChannel = 'done';
          steps.manageMessage = 'active';
          await updateLoadingMessage(loadingMsg, loadingEmbed, steps, 'manageMessage', true, false, !skipBaseSteps, false);
          await delay(500);
        }

        const message = await sendManagePanel(client, channel, db);
        
        if (loadingMsg && loadingEmbed && steps) {
          steps.manageMessage = 'done';
          await updateLoadingMessage(loadingMsg, loadingEmbed, steps, 'complete', true, false, !skipBaseSteps, false);
        }
        
        return { channel, message };
      } else if (type === "delete") {
        if (typeof db.config?.manage == 'string') {
          try {
            const channel = await getRoom(client, db.config.manage);
            if (channel) await channel.delete();
          } catch { }
          return null;
        } else {
          return db.config?.manage ?? null;
        }
      }
    }
    
    async function disableTemps(deleteOptions = { temps: true, main: true, category: true, manage: true }, loadingMsg = null, loadingEmbed = null, manageEnabled = false, willCreate = true, usingCustomCategory = false) {
      if (!db.parentChannel && !db.childChannel && db.tempChannels?.length === 0) return false;
      
      const hasTemps = db.tempChannels?.length > 0;
      const hasMain = !!db.childChannel;
      const hasCategory = !!db.parentChannel && !db.config?.customParent;
      const hasManage = !!db.config?.manage;
      
      const steps = {
        delTemps: deleteOptions.temps && hasTemps ? 'pending' : null,
        delMain: deleteOptions.main && hasMain ? 'pending' : null,
        delCategory: deleteOptions.category && hasCategory ? 'pending' : null,
        delManage: deleteOptions.manage && hasManage ? 'pending' : null,
        category: usingCustomCategory ? 'done' : 'pending',
        voice: 'pending',
        manageChannel: manageEnabled ? 'pending' : 'skip',
        manageMessage: manageEnabled ? 'pending' : 'skip'
      };
      
      if (loadingMsg && loadingEmbed) {
        await updateLoadingMessage(loadingMsg, loadingEmbed, steps, null, manageEnabled, true, willCreate, usingCustomCategory);
      }
      
      const disableUpdates = {
        parentChannel: deleteOptions.category ? null : db.parentChannel,
        childChannel: deleteOptions.main ? null : db.childChannel,
        tempChannels: deleteOptions.temps ? [] : db.tempChannels,
        config: (deleteOptions.manage && db.config?.manage) ? { ...db.config, manage: null, manageMessage: null } : db.config,
      };

      await client.database.updateGuild(message.spaceId, disableUpdates);

      await trackGuildUpdates(client, {
        guildId: message.spaceId,
        userId: message.author.id,
        existing: db,
        updates: disableUpdates,
      });
      
      try {
        if (deleteOptions.temps && hasTemps) {
          steps.delTemps = 'active';
          if (loadingMsg && loadingEmbed) await updateLoadingMessage(loadingMsg, loadingEmbed, steps, null, manageEnabled, true, willCreate, usingCustomCategory);
          
          for (const entry of db.tempChannels) {
            const channelId = typeof entry === "string" ? entry : (entry?.channelId ?? entry?.id);
            if (!channelId) continue;
            const channel = await getRoom(client, channelId);
            if (channel) await channel.delete();
            await delay(250);
          }
          steps.delTemps = 'done';
          if (loadingMsg && loadingEmbed) await updateLoadingMessage(loadingMsg, loadingEmbed, steps, null, manageEnabled, true, willCreate, usingCustomCategory);
          await delay(300);
        }
        
        if (deleteOptions.manage && hasManage) {
          steps.delManage = 'active';
          if (loadingMsg && loadingEmbed) await updateLoadingMessage(loadingMsg, loadingEmbed, steps, null, manageEnabled, true, willCreate, usingCustomCategory);
          await configManage("delete");
          steps.delManage = 'done';
          if (loadingMsg && loadingEmbed) await updateLoadingMessage(loadingMsg, loadingEmbed, steps, null, manageEnabled, true, willCreate, usingCustomCategory);
          await delay(300);
        }
        
        if (deleteOptions.main && hasMain) {
          steps.delMain = 'active';
          if (loadingMsg && loadingEmbed) await updateLoadingMessage(loadingMsg, loadingEmbed, steps, null, manageEnabled, true, willCreate, usingCustomCategory);
          const childChannel = await getRoom(client, db.childChannel);
          if (childChannel) await childChannel.delete();
          steps.delMain = 'done';
          if (loadingMsg && loadingEmbed) await updateLoadingMessage(loadingMsg, loadingEmbed, steps, null, manageEnabled, true, willCreate, usingCustomCategory);
          await delay(300);
        }
        
        if (deleteOptions.category && hasCategory) {
          steps.delCategory = 'active';
          if (loadingMsg && loadingEmbed) await updateLoadingMessage(loadingMsg, loadingEmbed, steps, null, manageEnabled, true, willCreate, usingCustomCategory);
          const parentChannel = await getRoom(client, db.parentChannel);
          if (parentChannel) await parentChannel.delete();
          steps.delCategory = 'done';
          if (loadingMsg && loadingEmbed) await updateLoadingMessage(loadingMsg, loadingEmbed, steps, null, manageEnabled, true, willCreate, usingCustomCategory);
          await delay(300);
        }
      } catch  { };
      
      return steps;
    }
    
    async function enableTemps(customCat = null, manage = null, loadingMsg = null, loadingEmbed = null) {
      try {
        const usingCustomCategory = !!customCat || !!db.config?.customParent;
        
        const steps = {
          category: usingCustomCategory ? 'done' : 'pending',
          voice: 'pending',
          manageChannel: manage ? 'pending' : 'skip',
          manageMessage: manage ? 'pending' : 'skip'
        };
        
        if (loadingMsg && loadingEmbed) {
          loadingEmbed.setTitle("**Creating new setup..**");
          await updateLoadingMessage(loadingMsg, loadingEmbed, steps, 'category', manage, false, true, usingCustomCategory);
        }
        
        let category;
        if (customCat) {
          category = await getRoom(client, customCat.id);
          if (!category || category.type !== 5) return null;
          steps.category = 'done';
        } else {
          if (db.config?.customParent) {
            category = await getRoom(client, db.config.customParent);
            if (!category || category.type !== 5) return null;
            steps.category = 'done';
          } else {
            steps.category = 'active';
            if (loadingMsg && loadingEmbed) {
              await updateLoadingMessage(loadingMsg, loadingEmbed, steps, 'category', manage, false, true, usingCustomCategory);
            }
            await delay(500);
            
            category = await message.space.rooms.create({
              type: 5,
              name: "Temp Channels",
            });
            steps.category = 'done';
          }
        }
        
        if (loadingMsg && loadingEmbed) {
          await updateLoadingMessage(loadingMsg, loadingEmbed, steps, 'category', manage, false, true, usingCustomCategory);
          await delay(300);
        }
        
        steps.voice = 'active';
        if (loadingMsg && loadingEmbed) {
          await updateLoadingMessage(loadingMsg, loadingEmbed, steps, 'voice', manage);
        }
        await delay(500);

        const voiceChannel = await message.space.rooms.create({
          type: 4,
          name: "Join To Create",
          parent: category.id,
          bitrate: 64000,
        });
        steps.voice = 'done';
        
        if (loadingMsg && loadingEmbed) {
          await updateLoadingMessage(loadingMsg, loadingEmbed, steps, 'voice', manage);
          await delay(300);
        }
        
        let manageChannel = null;
        let manageMessage = null;
        if (manage ? manage : db.config?.manage) {
          const opts = await configManage("create", message, category, loadingMsg, loadingEmbed, steps);
          manageChannel = opts.channel;
          manageMessage = opts.message;
        }

        return { category, voiceChannel, manageChannel, manageMessage };
      } catch (error) {
        return null;
      }
    }
    
    const embed = createEmbed(
      db.theme,
      "Temporary Channels Usage",
      `**Setup**
Creates a default category and “Join To Create” voice channel.\n\`${db.prefix}tc set default\`\n\n${applyVars("**Reset Setup**\nDeletes the temporary channels setup (category, “Join To Create”, all temporary channels, and config options). Use `{default}` to delete and create new default temporary channels. Use `{config}` to outright delete everything.", { "default": "default", "config": "config" })}\n\`${db.prefix}tc set [Option, e.g. default | config] {reset}\`\n\n**Configuration**
Configure channel name, user limit, counting, and optional category\n\`${db.prefix}tc set config {name:My Channel} {limit:5} {counting} {category:Temp Channels} {manage} {managevc}\`\n\n**Edit Configuration**
Modify existing temporary channel settings without resetting them\n\`${db.prefix}tc edit {name:New Name} {limit:10} {counting}\`\n\n**Delete Configuration**
Remove specific settings from your temporary channel configuration\n\`${db.prefix}tc delete {counting} {limit} {name} {category} {manage} {managevc}\`\n\n**View Configuration**
Shows the current temporary channels settings.\n\`${db.prefix}tc view\`\n\n**Option Explanation**\n- \`{name:...}\`: Base name for new temporary channels.\n- \`{user}\` / \`{username}\`: Channel-name variables: \`{user}\` = member display name, \`{username}\` = account username.\n- \`{limit:...}\`: Max users per temporary voice channel (0 = no limit).\n- \`{counting}\`: Enables numbering on the channel name [e.g., My Channel (1)]\n- \`{category:...}\`: Sets a custom category for the Join To Create channel. Format: \`{category:<category name or id>}\`\n- \`{reset}\`: Required if temporary channels are already set up; deletes everything.\n- \`{manage}\`: Allows the owner of the voice channel to edit it.\n- \`{managevc}\`: Posts the management panel inside every new temporary voice channel's text chat instead of a separate manage channel, and asks for input right there instead of by DM.\n\n**Examples**\n\`${db.prefix}tc set default\`\n\`${db.prefix}tc set config {name:Private Room} {limit:2} {counting} {manage} {managevc}\`\n\`${db.prefix}tc edit {name:Updated Room} {limit:3} {manage}\`\n\`${db.prefix}tc delete {counting} {limit}\`\n\`${db.prefix}tc set config {reset}\`\n\`${db.prefix}tc view\``
    );

    embed.addFields(dashboardHelpField(client, db, message.spaceId, "tempchannels"));

    if (!args[0]) return message.reply({ embeds: [embed] });
    switch (args[0]?.toLowerCase()) {
      default: "help;"
      case "help":
        message.reply({ embeds: [embed] });
        break;
      
      case "view":
        const manageStatus = db.config?.manage ? `On (<#${db.config.manage}>)` : "Off";
        message.reply({ embeds: [createEmbed(
          db.theme,
          "Temporary Channels Configuration",
          `**Category**: ${db.config?.customParent ? `<#${db.config.customParent}>` : (db.parentChannel ? `<#${db.parentChannel}>` : "Not Set")}\n**Main Voice Channel**: ${db.childChannel ? `<#${db.childChannel}>` : "Not Set"}\n\n**Channel Name**: ${db.config?.channelName ?? "Not Set"}\n**Channel User Limit**: ${db.config?.channelLimit ?? "Not Set"}\n**Counting Toggle**: ${db.config?.counting ? "On" : "Off"}\n**Channel Management**: ${manageStatus}\n**In-VC Management**: ${db.config?.managevc ? "On" : "Off"}`
        )] });
        break;

      case "set":
        switch (args[1]) {
          default: 
            message.reply({ embeds: [createEmbed(EMBED_COLORS.ERROR, null, `Please provide a valid option for setting up temporary channels (\`default\` | \`config\`).\n**Example**:\n\`${db.prefix}tc set default\``)] });
            break
          case "default":
            {
              const parsed = parseArguments(args.join(" ").replace(/\bset\b|\bdefault\b/gi, " "));
              const resetRaw = parsed.reset;
              let reset = false;
              if (resetRaw === "") reset = true;

              if (!checkNotSetupForSet(db, client, message, "set default", reset)) return;

              const loadingEmbed = createEmbed(db.theme, "Temporary channels", "");
              const loadingMsg = await message.reply({ embeds: [loadingEmbed] });

              if (reset) await disableTemps({ temps: true, main: true, category: true, manage: true }, loadingMsg, loadingEmbed, false, true, false);
              const vc = await enableTemps(null, null, loadingMsg, loadingEmbed);
              if (!vc) {
                const errorEmbed = createEmbed(EMBED_COLORS.ERROR, null, "Failed to set up temporary channels. This usually means the bot is missing permissions such as [Manage Channels] & [Move Members]");
                return await loadingMsg.edit({ embeds: [errorEmbed] });
              }
              const { category, voiceChannel } = vc;
              
              const defaultUpdates = {
                parentChannel: category.id,
                childChannel: voiceChannel.id,
                config: {
                  ...(db.config ?? {}),
                  customParent: null,
                },
              };

              await client.database.updateGuild(message.spaceId, defaultUpdates);

              await trackGuildUpdates(client, {
                guildId: message.spaceId,
                userId: message.author.id,
                existing: db,
                updates: defaultUpdates,
              });
              
              const successEmbed = createEmbed(db.theme, null, applyVars("Temporary channels have been set up successfully in {voiceChannel}. You can do anything to the category and main voice channel to your liking.", { voiceChannel: `<#${voiceChannel.id}>` }));
              await loadingMsg.edit({ embeds: [successEmbed] });
            }
            break;

          case "config":
            {
              const argsString = args.join(" ").replace(/\bset\b|\bconfig\b/gi, " ");
              const parsed = parseArguments(argsString);

              const channelNameRaw = parsed.name;
              const limitRaw = parsed.limit;
              const countingRaw = parsed.counting;
              const resetRaw = parsed.reset;
              const categoryRaw = parsed.category;
              const manageRaw = parsed.manage;
              const managevcRaw = parsed.managevc;
              
              let channelName;
              if (channelNameRaw) {
                const validation = validateChannelName(channelNameRaw, "set config", client, db);
                if (!validation.valid) {
                  return message.reply({ embeds: [validation.embed] });
                }
                channelName = validation.value;
              }

              let channelLimit;
              if (limitRaw) {
                const validation = validateChannelLimit(limitRaw, "set config", client, db);
                if (!validation.valid) {
                  return message.reply({ embeds: [validation.embed] });
                }
                channelLimit = validation.value;
              }

              let counting = false;
              if (countingRaw === "") counting = true;

              let reset = false;
              if (resetRaw === "") reset = true;
              
              let manage = false;
              if (manageRaw === "") manage = true;

              let managevc = false;
              if (managevcRaw === "") managevc = true;

              let targetCategoryId;
              const categoryValidation = await resolveCategory(message.space, categoryRaw, client, db, "set config");
              if (categoryValidation) {
                if (!categoryValidation.valid) {
                  return message.reply({ embeds: [categoryValidation.embed] });
                }
                targetCategoryId = categoryValidation.value;
              }

              if (!channelName && !channelLimit && !counting && !targetCategoryId && !reset && !manage && !managevc) {
                return message.reply(
                  { embeds: [createEmbed(EMBED_COLORS.ERROR, null, `You must provide at least one option when using this command (\`name\`, \`limit\`, \`counting\`, \`category\`, \`manage\`, \`managevc\`).\n**Example**:\n\`${db.prefix}tc set config {name:My Channel} {limit:5} {counting} {category:1484784325810897153} {manage} {managevc}\`\n- This example will make new temporary channels only allow 5 users, be named "My Channel (Number)", custom category, and have channel management enabled.`)] }
                );
              }

              if (!checkNotSetupForSet(db, client, message, "set config", reset)) return;

              const loadingEmbed = createEmbed(db.theme, "Temporary channels", "");
              const loadingMsg = await message.reply({ embeds: [loadingEmbed] });

              const willCreate = !!(channelName || channelLimit || counting || targetCategoryId || manage || managevc);
              const usingCustomCategory = !!targetCategoryId;
              
              if (reset) {
                const didReset = await disableTemps({ temps: true, main: true, category: true, manage: true }, loadingMsg, loadingEmbed, manage, willCreate, usingCustomCategory);
                if (!channelName && !channelLimit && !counting && !targetCategoryId && !manage && !managevc) {
                  if (!didReset) {
                    const errorEmbed = createEmbed(EMBED_COLORS.ERROR, null, "There is nothing to reset. Temporary channels are already disabled for this space.");
                    return await loadingMsg.edit({ embeds: [errorEmbed] });
                  }
                  const successEmbed = createEmbed(db.theme, null, "Temporary channels have been reset. Parent/child channels and all temporary channels were removed.");
                  return await loadingMsg.edit({ embeds: [successEmbed] });
                }
              }
              
              const vc = await enableTemps(targetCategoryId, manage, loadingMsg, loadingEmbed);
              if (!vc) {
                const errorEmbed = createEmbed(EMBED_COLORS.ERROR, null, "Failed to set up temporary channels. This usually means the bot is missing permissions such as [Manage Channels] & [Move Members]");
                return await loadingMsg.edit({ embeds: [errorEmbed] });
              }
              ({ category, voiceChannel, manageChannel, manageMessage } = vc);

              const configUpdates = {
                config: {
                  ...(channelName ? { channelName } : {}),
                  ...(channelLimit ? { channelLimit } : {}),
                  ...(counting ? { counting } : {}),
                  ...(targetCategoryId?.id ? { customParent: targetCategoryId.id } : { customParent: null }),
                  ...(manage ? { manage: manageChannel.id } : { manage: null }),
                  ...(manage ? { manageMessage: manageMessage.id } : { manageMessage: null }),
                  managevc: !!managevc,
                },
                parentChannel: category.id,
                childChannel: voiceChannel.id,
              };

              await client.database.updateGuild(message.spaceId, configUpdates);

              await trackGuildUpdates(client, {
                guildId: message.spaceId,
                userId: message.author.id,
                existing: db,
                updates: configUpdates,
              });
              
              const successEmbed = createEmbed(db.theme, null, applyVars("Temporary channels have been set up successfully in {voiceChannel}. You can do anything to the category and main voice channel to your liking.", { "voiceChannel": `<#${voiceChannel.id}>` }));
              await loadingMsg.edit({ embeds: [successEmbed] });
            }
            break;
        }
        break;

      case "edit":
        {
          if (!checkSetupExists(db, client, message)) return;

          const parsed = parseArguments(args.join(" ").replace(/\bedit\b/gi, " "));

          const channelNameRaw = parsed.name;
          const limitRaw = parsed.limit;
          const countingRaw = parsed.counting;
          const categoryRaw = parsed.category;
          const manageRaw = parsed.manage;
          const managevcRaw = parsed.managevc;
          
          const currentConfig = db.config || {};
          const updates = {};

          if (channelNameRaw) {
            const validation = validateChannelName(channelNameRaw, "edit", client, db);
            if (!validation.valid) {
              return message.reply({ embeds: [validation.embed] });
            }
            updates.channelName = validation.value;
          }

          if (limitRaw) {
            const validation = validateChannelLimit(limitRaw, "edit", client, db);
            if (!validation.valid) {
              return message.reply({ embeds: [validation.embed] });
            }
            updates.channelLimit = validation.value;
          }

          if (countingRaw === "") {
            updates.counting = !currentConfig.counting;
          }

          if (managevcRaw === "") {
            updates.managevc = !currentConfig.managevc;
          }
          
          let loadingMsg = null;
          let loadingEmbed = null;
          if (manageRaw === "") {
            const isRemovingManage = typeof currentConfig.manage == 'string';

            if (isRemovingManage) {
              await configManage("delete", message);
              updates.manage = null;
              updates.manageMessage = null;
            } else {
              loadingEmbed = createEmbed(db.theme, "Temporary channels", "Creating menu channel");
              loadingMsg = await message.reply({ embeds: [loadingEmbed] });

              const category = await getRoom(client, db.parentChannel);
              const result = await configManage("create", message, category, loadingMsg, loadingEmbed, {
                manageChannel: 'pending',
                manageMessage: 'pending'
              }, true);
              updates.manage = result?.room?.id;
              updates.manageMessage = result?.message?.id;
            }
          }

          let targetCategoryId;
          if (categoryRaw) {
            const categoryValidation = await resolveCategory(message.space, categoryRaw, client, db, "edit");
            if (categoryValidation && !categoryValidation.valid) {
              return message.reply({ embeds: [categoryValidation.embed] });
            }
            if (categoryValidation) {
              targetCategoryId = categoryValidation.value.id;
              updates.customParent = targetCategoryId;
            }
          }

          if (Object.keys(updates).length === 0) {
            return message.reply({
              embeds: [
                createEmbed(EMBED_COLORS.ERROR, null,
                  `You must provide at least one option when using this command (\`name\`, \`limit\`, \`counting\`, \`category\`, \`manage\`, \`managevc\`).\n**Example**:\n\`${db.prefix}tc edit {name:My Channel} {limit:5} {counting} {managevc}\`\n- This example will make new temporary channels only allow 5 users, be named "My Channel (Number)", custom category, and have channel management enabled.`
                ),
              ],
            });
          }

          const editUpdates = {
            config: {
              ...currentConfig,
              ...updates,
            },
          };

          await client.database.updateGuild(message.spaceId, editUpdates);

          await trackGuildUpdates(client, {
            guildId: message.spaceId,
            userId: message.author.id,
            existing: db,
            updates: editUpdates,
          });

          const changedFields = Object.keys(updates).map(key => {
            if (key === 'customParent') return `Category: <#${updates[key]}>`;
            if (key === 'counting') return `Counting: ${updates[key] ? "On" : "Off"}`;
            if (key === 'channelLimit') return `Channel User Limit: ${updates[key]}`;
            if (key === 'channelName') return `Channel Name: ${updates[key]}`;
            if (key === 'manage') return `Channel Management: ${updates[key] ? "On" : "Off"}`;
            if (key === 'managevc') return `In-VC Management: ${updates[key] ? "On" : "Off"}`;
            if (key === "manageMessage") return;
            return `${key}: ${updates[key]}`;
          }).join('\n');

          const successEmbed = createEmbed(db.theme, null,
            `Successfully updated configuration:\n\n${changedFields}`
          );

          if (loadingMsg) {
            await loadingMsg.edit({ embeds: [successEmbed] });
          } else {
            await message.reply({ embeds: [successEmbed] });
          }
        }
        break;

      case "delete":
        {
          if (!checkSetupExists(db, client, message)) return;

          const parsed = parseArguments(args.join(" ").replace(/\bdelete\b/gi, " "));
          const fieldsToDelete = Object.keys(parsed);
          
          if (fieldsToDelete.length === 0) {
            return message.reply({
              embeds: [
                createEmbed(EMBED_COLORS.ERROR, null,
                  `Please specify which settings to delete.\n**Example**:\n\`${db.prefix}tc delete {counting} {limit} {name} {category} {manage} {managevc}\``
                ),
              ],
            });
          }

          const invalidFields = fieldsToDelete.filter(field => !VALID_FIELDS.includes(field));
          
          if (invalidFields.length > 0) {
            return message.reply({
              embeds: [
                createEmbed(EMBED_COLORS.ERROR, null,
                  `Invalid fields: ${invalidFields.join(', ')}\nValid fields: ${VALID_FIELDS.join(', ')}`
                ),
              ],
            });
          }

          const currentConfig = db.config || {};
          const updates = {};

          fieldsToDelete.forEach(field => {
            if (field === 'name') {
              updates.channelName = null;
            } else if (field === 'limit') {
              updates.channelLimit = null;
            } else if (field === 'counting') {
              updates.counting = false;
            } else if (field === 'category') {
              updates.customParent = null;
            } else if (field === 'manage') {
              updates.manage = null;
            } else if (field === 'managevc') {
              updates.managevc = false;
            }
          });

          const deleteUpdates = {
            config: {
              ...currentConfig,
              ...updates,
            },
          };

          await client.database.updateGuild(message.spaceId, deleteUpdates);

          await trackGuildUpdates(client, {
            guildId: message.spaceId,
            userId: message.author.id,
            existing: db,
            updates: deleteUpdates,
          });

          const deletedFields = fieldsToDelete.map(field => {
            if (field === 'name') return "Channel Name";
            if (field === 'limit') return "Channel User Limit";
            if (field === 'counting') return "Counting";
            if (field === 'category') return "Category";
            if (field === 'manage') return "Channel Management";
            if (field === 'managevc') return "In-VC Management";
            return field;
          }).join(', ');

          message.reply({
            embeds: [
              createEmbed(db.theme, null,
                `Successfully deleted: ${deletedFields}`
              ),
            ],
          });
        }
        break;
    }
  },
};