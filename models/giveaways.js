const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { Schema, model } = require('mongoose');

const giveaways = new Schema({
  owner: { type: String, required: true },
  serverId: { type: String, required: true },
  channelId: { type: String, required: true },
  messageId: { type: String, required: true },
  users: [{ type: Object }],
  time: { type: String, required: true },
  now: { type: String, required: true },
  prize: { type: String, required: true },
  winners: { type: Number, required: true },
  pickedWinners: [{ type: Object }],
  picking: [{ type: Object }],
  ended: { type: Boolean, default: false },
  requirement: { type: String },
  endDate: { type: String },
  dmWinners: { type: Boolean, default: false },
  pingWinners: { type: Boolean, default: true },
  allowMultipleWins: { type: Boolean, default: false },
  imageUrl: { type: String, default: null },
  bonusEntries: [
    {
      roleId: { type: String, required: true },
      entries: { type: Number, required: true, min: 1, max: 100 },
    },
  ],
});

export default model('giveaways', giveaways);
