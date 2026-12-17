const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { PermissionFlagsBits } = require('@strafechat/strafe.js');
const { extractRolesAndReplace } = require('../functions/messageEdit.js');
const Paginator = require('../functions/pagination.js').default;
const syncReactions = require('../functions/syncReactions.js').default;
const { panelsForSpace, getPanel, removePanel, updatePanel } = require('../functions/panels.js');
const { baseEmbed, replyError, successEmbed, replyEmbed } = require('../functions/embeds.js');
const { resolveRoom, sendTo } = require('../functions/reply.js');
const { prefixFor } = require('../functions/prefix.js');
const { recreateReactionRoles } = require('../functions/recreateReactionRoles.js');

const ROOM_MENTION = /<#(\d+)>/;
const SETUP_TIMEOUT = 600_000;
const MAX_RECREATE_TARGETS = 10;
const MANAGE_SUBCOMMANDS = [
  'create',
  'edit',
  'delete',
  'fix',
  'reactionfix',
  'reactionsfix',
  'exclusive',
  'recreate',
];

const SETUP_EXAMPLE =
  '```\n**This is an example message**\n\n{mention}\nColor Roles:\n{role:Blue}\n{role:Red}\n{role:Purple}\n```';

function helpEmbed(client, prefix = client.config.prefix) {
  const p = prefix;

  return baseEmbed(client).setTitle('Reaction Roles').setDescription(
    `**Explanation**\nWhen you create a reaction message (\`${p}roles create\`), you will need to provide it with roles (format: \`{role:Blue}\`) and I will copy your message. React to my message to automatically update the roles and once you are finished, react with ${client.config.emojis.check} to complete it.\n\n` +
      `**Creating**\n\`${p}roles create [content | embed] [#room]\`\n\n` +
      `**Editing**\n\`${p}roles edit <messageId>\`\n\n` +
      `**Viewing**\n\`${p}roles view\`\n\n` +
      `**Deleting**\n\`${p}roles delete <messageId>\`\n\n` +
      `**Reactions Fix**\nThis sub-command fixes the reactions on a reaction role message.\n\`${p}roles fix <messageId>\`\n\n` +
      `**Recreate**\nReads one of my old reaction role messages, matches every reaction to a role, then saves it again. Use this after a database reset.\n\`${p}roles recreate <message link>\`\n\`${p}roles recreate <link 1>, <link 2>\`\n\n` +
      `**Exclusive Mode Toggle**\nExclusive mode limits the reaction message to only give the user one role.\n\`${p}roles exclusive <messageId>\`\n\n` +
      `**Role Mentions**\nAdd \`{mention}\` to your message to use role mentions (<@&ID>) instead of role names when emojis are added. The \`{mention}\` text will be removed from the final message.`,
  );
}

function setupEmbed(client, preview) {
  const text =
    `Send a message you would like to be as your reaction role message. Make sure to put roles following this format: \`{role:Blue}\` in your message wherever you would like them to be at. To cancel this reaction role collector, react with ${client.config.emojis.cross} to stop it!\n\n` +
    `**Example**:\n${SETUP_EXAMPLE}\nOnce the bot replaces your message, react to that new message with emojis in order of the first roles in your message. So if you reacted with :blue_circle:, it will replace \`{role:blue}\` with ":blue_circle: Blue"\n\n` +
    `After you reacted with all of your emojis, react with ${client.config.emojis.check} to complete the reaction collector.\n\n` +
    `**Role Mentions:** include \`{mention}\` anywhere in your message and the bot will mention roles instead of only putting the role's name.`;

  return baseEmbed(client).setDescription(
    preview ? `${text}\n\n\`\`\`txt\n${preview}\n\`\`\`` : text,
  );
}

function recreateErrorText(prefix, result) {
  switch (result.error) {
    case 'usage':
      return `Provide a message link or message ID.\n**Usage**: \`${prefix}roles recreate <message link>\``;
    case 'notFound':
      return 'I could not find that message. Check the link, and make sure I can read that room.';
    case 'guild':
      return 'That message is in a different space. Run the command in the space that holds the message.';
    case 'notBot':
      return 'That message is not mine. I can only rebuild my own reaction role messages.';
    case 'noReactions':
      return 'That message has no reactions from me.';
    case 'noRoles':
      return 'I found no roles on that message. Each line must start with the reaction, then the role name.\n**Example**: `🎉 Blue`';
    case 'tooMany':
      return `That message has too many reactions. The maximum is ${result.max}.`;
    case 'unresolved':
      return `I could not match these lines to roles:\n${(result.items ?? []).join('\n')}`;
    case 'missingReactions':
      return `These lines name a role, but the message has no reaction for them:\n${(result.items ?? []).join('\n')}`;
    case 'missingRoles':
      return `These reactions have no role on their line:\n${(result.items ?? []).join(' ')}`;
    case 'tooHigh':
      return `My highest role is below these roles, so I cannot hand them out: ${(result.roles ?? []).join(', ')}. Move my role above them.`;
    case 'botMember':
      return 'I could not read my own member in this space.';
    default:
      return 'I could not save the panel. Try again in a moment.';
  }
}

async function deleteMessage(client, roomId, messageId) {
  if (!messageId) return;
  const room = await resolveRoom(client, roomId).catch(() => null);
  await room?.messages.delete(messageId).catch(() => {});
}

async function requirePermissions(client, message) {
  if (!message.inSpace?.()) {
    await replyError(client, message, 'Reaction roles only work inside a space room.');
    return false;
  }

  const space = message.space;
  const member = message.member ?? (await space.members.fetch(message.author.id).catch(() => null));

  if (!member?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await replyError(client, message, 'You need the **Manage Roles** permission to manage reaction role panels.');
    return false;
  }

  const me = space.members.me ?? (await space.members.fetchMe().catch(() => null));
  if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
    await replyError(
      client,
      message,
      'I need the **Manage Roles** permission, and my highest role must be above the roles I hand out.',
    );
    return false;
  }

  const missing = [
    ['SendMessages', 'Send Messages'],
    ['EmbedLinks', 'Embed Links'],
    ['AddReactions', 'Add Reactions'],
  ]
    .filter(([flag]) => !me.permissions.has(PermissionFlagsBits[flag]))
    .map(([, name]) => name);

  if (missing.length) {
    await replyError(
      client,
      message,
      `I need the following permissions to build role panels: ${missing.join(', ')}.`,
    );
    return false;
  }

  return true;
}

export default {
  config: {
    name: 'roles',
    description: 'Create and manage reaction role panels.',
    usage: 'help',
    cooldown: 7000,
    available: true,
    aliases: ['reactionroles', 'reactions', 'reactroles', 'reactionrole', 'rr'],
  },
  run: async (client, message, args, db) => {
    const userId = message.author.id;
    const roomId = message.roomId;
    const prefix = prefixFor(client, db);
    const sub = (args[0] ?? 'help').toLowerCase();

    if (MANAGE_SUBCOMMANDS.includes(sub) && !(await requirePermissions(client, message))) return;

    let roomCache;
    const currentRoom = async () => {
      if (roomCache === undefined) roomCache = await resolveRoom(client, roomId).catch(() => null);
      return roomCache;
    };

    switch (sub) {
      case 'help':
        return replyEmbed(client, message, helpEmbed(client, prefix));

      case 'stop': {
        const collector = client.messageCollector.get(userId);
        const editor = client.messageEdit.get(userId);
        if (!collector && !editor) {
          return replyError(client, message, 'You have not started a reaction role collector yet!');
        }
        if (collector) {
          clearTimeout(collector.timer);
          client.messageCollector.delete(userId);
        }
        if (editor) {
          clearTimeout(editor.timer);
          client.messageEdit.delete(userId);
          await deleteMessage(client, editor.roomId, editor.setupMessageId);
          await deleteMessage(client, editor.panelRoomId, editor.panelMessageId);
        }
        return replyEmbed(
          client,
          message,
          successEmbed(client, 'Successfully stopped your current reaction role collector!'),
        );
      }

      case 'create': {
        if (client.messageCollector.has(userId)) {
          return replyError(
            client,
            message,
            `You already have an active message collector going on! Finish that first before starting a new one. If you would like to turn that collector off, run \`${prefix}roles stop\``,
          );
        }

        let targetRoomId = roomId;
        let type = 'content';
        const createArgs = args.slice(1);
        const mention = createArgs.join(' ').match(ROOM_MENTION);
        if (mention) targetRoomId = mention[1];
        const typeArg = createArgs.find((arg) =>
          ['content', 'embed'].includes(arg.toLowerCase()),
        );
        if (typeArg) type = typeArg.toLowerCase();

        const room = await resolveRoom(client, targetRoomId).catch(() => null);
        if (!room) return replyError(client, message, 'I cannot access that room.');

        await message.delete().catch(() => {});
        const setup = await sendTo(client, roomId, { embeds: [setupEmbed(client)] });
        await setup.react(client.config.emojis.check).catch(() => {});
        await setup.react(client.config.emojis.cross).catch(() => {});

        const timer = setTimeout(() => client.messageCollector.delete(userId), SETUP_TIMEOUT);
        timer.unref?.();

        client.messageCollector.set(userId, {
          userId,
          roomId,
          spaceId: room.spaceId,
          targetRoomId,
          setupMessageId: setup.id,
          panelMessageId: null,
          panelRoomId: null,
          panelText: null,
          roles: [],
          regex: [],
          rolesDone: [],
          useMention: false,
          type,
          prefix,
          rolePosition: 0,
          timer,
        });
        return;
      }

      case 'view': {
        const room = await currentRoom();
        if (!room) return replyError(client, message, 'I cannot read this room.');

        const panels = await panelsForSpace(client, room.spaceId);
        if (panels.length === 0) {
          return replyError(
            client,
            message,
            `There are no reaction role messages setup currently. To add some, type \`${prefix}roles\`.`,
          );
        }

        const paginator = new Paginator({ user: userId, client, timeout: 100_000 });
        for (let i = 0; i < panels.length; i += 3) {
          const entries = await Promise.all(
            panels.slice(i, i + 3).map(async (panel) => {
              const panelRoom = await resolveRoom(client, panel.chanId).catch(() => null);
              const jump = panelRoom?.url ? `[Jump](${panelRoom.url})` : `<#${panel.chanId}>`;
              const exclusive = panel.exclusive ? ' | **Exclusive**: On' : '';

              return `**ID**: ${panel.msgId}\n**Roles**: ${panel.roles?.length ?? 0}${exclusive}\n${jump}`;
            }),
          );

          paginator.add(baseEmbed(client).setDescription(`Reaction Roles\n\n${entries.join('\n\n')}`));
        }
        return paginator.start(roomId);
      }

      case 'edit': {
        if (client.messageCollector.has(userId) || client.messageEdit.has(userId)) {
          return replyError(
            client,
            message,
            `You already have an active message collector going on! Finish that first before starting a new one. If you would like to turn that collector off, run \`${prefix}roles stop\``,
          );
        }
        if (!args[1]) {
          return replyError(client, message, 'Provide an ID for the reaction role message to edit it');
        }

        const room = await currentRoom();
        if (!room) return replyError(client, message, 'I cannot read this room.');

        const panel = await getPanel(client, room.spaceId, args[1]);
        if (!panel) return replyError(client, message, 'I could not find that panel.');

        const fetched = await resolveRoom(client, panel.chanId)
          .then((panelRoom) => panelRoom.messages.fetch(String(panel.msgId)))
          .catch(() => null);
        if (!fetched) return replyError(client, message, 'I could not find that panel message.');

        const type = fetched.content?.trim() ? 'content' : 'embed';
        const preview = extractRolesAndReplace(
          type === 'content' ? fetched.content : fetched.embeds[0]?.description ?? fetched.content ?? '',
          panel.roles,
          panel.useMention,
        );

        const setup = await sendTo(client, panel.chanId, { embeds: [setupEmbed(client, preview)] });
        await setup.react(client.config.emojis.check).catch(() => {});
        await setup.react(client.config.emojis.cross).catch(() => {});

        const timer = setTimeout(() => client.messageEdit.delete(userId), SETUP_TIMEOUT);
        timer.unref?.();

        client.messageEdit.set(userId, {
          userId,
          roomId: panel.chanId,
          spaceId: room.spaceId,
          targetRoomId: panel.chanId,
          oldMessageId: panel.msgId,
          setupMessageId: setup.id,
          panelMessageId: null,
          panelRoomId: null,
          panelText: null,
          roles: [],
          regex: [],
          rolesDone: [],
          useMention: panel.useMention,
          exclusive: panel.exclusive ?? false,
          type,
          prefix,
          timer,
        });
        return;
      }

      case 'delete': {
        if (!args[1]) {
          return replyError(client, message, 'Provide an ID for the reaction role message to delete it');
        }
        const room = await currentRoom();
        if (!room) return replyError(client, message, 'I cannot read this room.');

        const panel = await getPanel(client, room.spaceId, args[1]);
        if (!panel) return replyError(client, message, 'I could not find that panel.');

        await deleteMessage(client, panel.chanId, panel.msgId);
        await removePanel(client, room.spaceId, panel.msgId);
        return replyEmbed(client, message, successEmbed(client, 'Successfully deleted that reaction role message.'));
      }

      case 'fix':
      case 'reactionfix':
      case 'reactionsfix': {
        if (!args[1]) {
          return replyError(
            client,
            message,
            'Provide an ID for a reaction role message to fix the reactions on it',
          );
        }
        const room = await currentRoom();
        if (!room) return replyError(client, message, 'I cannot read this room.');

        const panel = await getPanel(client, room.spaceId, args[1]);
        if (!panel) return replyError(client, message, 'I could not find that panel.');

        const fetched = await resolveRoom(client, panel.chanId)
          .then((panelRoom) => panelRoom.messages.fetch(String(panel.msgId)))
          .catch(() => null);
        if (!fetched) return replyError(client, message, 'I could not find that panel message.');

        const { failed } = await syncReactions(
          client,
          panel.chanId,
          panel.msgId,
          fetched,
          panel.roles.map((role) => role.emoji),
          { removeExtra: true },
        );
        if (failed.length) {
          return replyError(client, message, `Failed to add: ${failed.join(', ')}`);
        }

        return replyEmbed(
          client,
          message,
          successEmbed(client, `Successfully fixed reactions on \`${panel.msgId}\`.`),
        );
      }

      case 'exclusive': {
        if (!args[1]) {
          return replyError(
            client,
            message,
            'Provide a message ID to toggle exclusive mode.',
          );
        }
        const room = await currentRoom();
        if (!room) return replyError(client, message, 'I cannot read this room.');

        const panel = await getPanel(client, room.spaceId, args[1]);
        if (!panel) return replyError(client, message, 'I could not find that panel.');

        const exclusive = !panel.exclusive;
        await updatePanel(client, room.spaceId, panel.msgId, { exclusive });
        return replyEmbed(
          client,
          message,
          successEmbed(
            client,
            `Successfully turned exclusive mode **${exclusive ? 'On' : 'Off'}** for \`${panel.msgId}\`.`,
          ),
        );
      }

      case 'recreate': {
        const targets = args
          .slice(1)
          .join(' ')
          .split(',')
          .map((target) => target.trim())
          .filter(Boolean);

        if (targets.length === 0) {
          return replyError(
            client,
            message,
            `Provide a message link or message ID.\n**Usage**: \`${prefix}roles recreate <message link>\``,
          );
        }

        if (targets.length > MAX_RECREATE_TARGETS) {
          return replyError(
            client,
            message,
            `Give me at most ${MAX_RECREATE_TARGETS} messages at once. You gave ${targets.length}.`,
          );
        }

        if (targets.length === 1) {
          const result = await recreateReactionRoles(client, message, db, targets[0]);
          if (!result.ok) {
            return replyError(client, message, recreateErrorText(prefix, result));
          }

          return replyEmbed(
            client,
            message,
            successEmbed(
              client,
              `${result.updated ? 'Updated' : 'Rebuilt'} the panel [${result.entry.msgId}](${result.link}) with **${result.count}** role${result.count === 1 ? '' : 's'}.`,
            ),
          );
        }

        const lines = [];
        let done = 0;

        for (const target of targets) {
          const result = await recreateReactionRoles(client, message, db, target);

          if (result.ok) {
            done++;
            lines.push(`✅ [${result.entry.msgId}](${result.link}) - ${result.count} roles`);
            continue;
          }

          const reason = recreateErrorText(prefix, result).split('\n')[0].slice(0, 120);
          lines.push(`❌ \`${String(target).slice(0, 60)}\` - ${reason}`);
        }

        return replyEmbed(
          client,
          message,
          baseEmbed(client).setDescription(
            `Rebuilt **${done}** of **${targets.length}** panels.\n\n${lines.join('\n')}`,
          ),
        );
      }

      default:
        return replyEmbed(client, message, helpEmbed(client, prefix));
    }
  },
};
