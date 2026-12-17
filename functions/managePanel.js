const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { EmbedBuilder } = require('@strafechat/strafe.js');

const { applyVars } = require('./text.js');
const MESSAGES = {
  "Commands.tempchannels.alreadySetup": "This space already has temporary channels set up. If you want to continue, you need to reset the existing setup first by adding `{option}` to your command.",
  "Commands.tempchannels.category": "Category",
  "Commands.tempchannels.categoryDefine": "Sets a custom category for the Join To Create channel. Format: `{category:<category name or id>}`",
  "Commands.tempchannels.channelLimit": "Please provide a channel user limit that is equal to or below 99.",
  "Commands.tempchannels.channelLimitDesc": "This example will only change the user limit for voice channels to only allow 5 users to join.",
  "Commands.tempchannels.channelName": "Channel Name",
  "Commands.tempchannels.channelNameDesc": "This example will only change the name of temporary channel names to whatever text you put.",
  "Commands.tempchannels.channelNameLength": "Channel names cannot be longer than 26 characters.",
  "Commands.tempchannels.channelNameRaw": "Please provide a channel name that will be used when creating temporary channels.",
  "Commands.tempchannels.configuration": "**Configuration**\nConfigure channel name, user limit, counting, and optional category",
  "Commands.tempchannels.counting": "Counting",
  "Commands.tempchannels.countingDefine": "Enables numbering on the channel name [e.g., My Channel (1)]",
  "Commands.tempchannels.countingToggle": "Counting Toggle",
  "Commands.tempchannels.creatingNew": "**Creating new setup..**",
  "Commands.tempchannels.customCat": "Please provide a valid category name or ID.",
  "Commands.tempchannels.delete": "Please specify which settings to delete",
  "Commands.tempchannels.deleteConfig": "**Delete Configuration**\nRemove specific settings from your temporary channel configuration",
  "Commands.tempchannels.deletingCategory": "Deleting category",
  "Commands.tempchannels.deletingMain": "Deleting main voice channel",
  "Commands.tempchannels.deletingManage": "Deleting menu channel",
  "Commands.tempchannels.deletingTemps": "Deleting temporary channels",
  "Commands.tempchannels.description": "Setup temporary channels for your space.",
  "Commands.tempchannels.editConfig": "**Edit Configuration**\nModify existing temporary channel settings without resetting them",
  "Commands.tempchannels.example": "Example",
  "Commands.tempchannels.examples": "Examples",
  "Commands.tempchannels.failedSetup": "Failed to set up temporary channels. This usually means the bot is missing permissions such as [Manage Channels] & [Move Members]",
  "Commands.tempchannels.helpUsage": "Temporary Channels Usage",
  "Commands.tempchannels.invalid": "Invalid fields",
  "Commands.tempchannels.joinCreate": "Join To Create",
  "Commands.tempchannels.limitDefine": "Max users per temporary voice channel (0 = no limit).",
  "Commands.tempchannels.loadingCategory": "Creating parent category",
  "Commands.tempchannels.loadingManageChannel": "Creating menu channel",
  "Commands.tempchannels.loadingManageMessage": "Creating menu message",
  "Commands.tempchannels.loadingVoice": "Creating main voice channel",
  "Commands.tempchannels.mainChannel": "Main Voice Channel",
  "Commands.tempchannels.manage": "Channel Management",
  "Commands.tempchannels.manageCreate": "Manage Voice Chat",
  "Commands.tempchannels.manageDefine": "Allows the owner of the voice channel to edit it.",
  "Commands.tempchannels.manageFooter": "When you select an emoji the bot will DM you asking for your input on editing your settings.",
  "Commands.tempchannels.manageFooterVc": "When you select an emoji the bot will ask you right here - reply in this channel to edit your settings.",
  "Commands.tempchannels.manageMessage": "Manage Message:",
  "Commands.tempchannels.manageTitle": "Manage Your Voice Chat",
  "Commands.tempchannels.managevc": "In-VC Management",
  "Commands.tempchannels.managevcDefine": "Posts the management panel inside every new temporary voice channel's text chat instead of a separate manage channel, and asks for input right there instead of by DM.",
  "Commands.tempchannels.myChannel": "My Channel",
  "Commands.tempchannels.nameDefine": "Base name for new temporary channels.",
  "Commands.tempchannels.nameVariables": "Channel-name variables: `{user}` = member display name, `{username}` = account username.",
  "Commands.tempchannels.noArgs": "You must provide at least one option when using this command",
  "Commands.tempchannels.noArgsDesc": "This example will make new temporary channels only allow 5 users, be named \"My Channel (Number)\", custom category, and have channel management enabled.",
  "Commands.tempchannels.noDeleteNeeded": "✅ Nothing to delete",
  "Commands.tempchannels.noReset": "There is nothing to reset. Temporary channels are already disabled for this space.",
  "Commands.tempchannels.notSet": "Not Set",
  "Commands.tempchannels.notSetup": "Temporary channels are not set up for this space. Use `f!tc help` to get started.",
  "Commands.tempchannels.off": "Off",
  "Commands.tempchannels.on": "On",
  "Commands.tempchannels.option": "Option",
  "Commands.tempchannels.optional": "Option Explanation",
  "Commands.tempchannels.processing": "Processing setup...",
  "Commands.tempchannels.provideArg": "Please provide a valid option for setting up temporary channels",
  "Commands.tempchannels.reset": "Please provide a valid reset option",
  "Commands.tempchannels.resetDefine": "Required if temporary channels are already set up; deletes everything.",
  "Commands.tempchannels.resetSetup": "**Reset Setup**\nDeletes the temporary channels setup (category, “Join To Create”, all temporary channels, and config options). Use `{default}` to delete and create new default temporary channels. Use `{config}` to outright delete everything.",
  "Commands.tempchannels.resetting": "Temporary channels",
  "Commands.tempchannels.setup": "**Setup**\nCreates a default category and “Join To Create” voice channel.",
  "Commands.tempchannels.successDelete": "Successfully deleted",
  "Commands.tempchannels.successEdit": "Successfully updated configuration",
  "Commands.tempchannels.successReset": "Temporary channels have been reset. Parent/child channels and all temporary channels were removed.",
  "Commands.tempchannels.successSetup": "Temporary channels have been set up successfully in {voiceChannel}. You can do anything to the category and main voice channel to your liking.",
  "Commands.tempchannels.tempChannels": "Temp Channels",
  "Commands.tempchannels.tempConfig": "Temporary Channels Configuration",
  "Commands.tempchannels.userLimit": "Channel User Limit",
  "Commands.tempchannels.usingCategory": "Using existing category",
  "Commands.tempchannels.valid": "Valid fields",
  "Commands.tempchannels.validReset": "Please provide a valid reset option",
  "Commands.tempchannels.viewConfig": "**View Configuration**\nShows the current temporary channels settings.",
};
function __text(key, vars = {}) {
  return applyVars(MESSAGES[key] ?? key, vars);
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const MANAGE_EMOJIS = {
  rename: { id: '2133349309939654656', name: 'pencil', legacy: '✏️' },
  limit: { id: '2133349310006763520', name: 'people', legacy: '👥' },
  region: { id: '2133349309738328064', name: 'globe', legacy: '🌍' },
  private: { id: '2133349309805436928', name: 'lock', legacy: '🔒' },
  unblock: { id: '2133349310145175552', name: 'unblock', legacy: '✅' },
  block: { id: '2133349309872545792', name: 'minus', legacy: '⛔' },
  transfer: { id: '2133349310073872384', name: 'transfer', legacy: '👑' },
  close: { id: '2133349309650247680', name: 'close', legacy: '❌' },
};

const MANAGE_REACTIONS = Object.values(MANAGE_EMOJIS).map(
  ({ id }) => `custom:${id}`,
);

function manageReactionAction(reaction) {
  const emoji = reaction?.emoji ?? null;
  const identifier = typeof reaction?.identifier === 'string' ? reaction.identifier : '';
  const idMatch = /^custom:(\d+)$/.exec(identifier);
  const customId = emoji?.id != null ? String(emoji.id) : (idMatch?.[1] ?? null);
  const name = emoji?.name ?? '';

  for (const [action, entry] of Object.entries(MANAGE_EMOJIS)) {
    if (customId && entry.id === customId) return action;
    if (entry.legacy === name) return action;
  }
  return null;
}

async function sendManagePanel(client, channel, db, inVc = channel?.type === 4) {
  const embed = new EmbedBuilder()
    .setColor(db.theme)
    .setTitle("Manage Your Voice Chat")
    .setImage("https://functious-cdn.vercel.app/api/images/ef27463013d7f69f67a0f3eb38129717.png")
    .setFooter({ text: __text(inVc ? "Commands.tempchannels.manageFooterVc" : "Commands.tempchannels.manageFooter") });

  const message = await channel.send({ embeds: [embed] });

  for (const reaction of MANAGE_REACTIONS) {
    await message.react(reaction).catch(() => {});
    await delay(250);
  }

  return message;
}

export { sendManagePanel, MANAGE_REACTIONS, MANAGE_EMOJIS, manageReactionAction };
export default { sendManagePanel, MANAGE_REACTIONS, MANAGE_EMOJIS, manageReactionAction };
