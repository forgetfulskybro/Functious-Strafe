import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import * as __req0 from '../functions/checkReactionReminders.js';
const {removeGuild} = { ...(__req0.default ?? {}), ...__req0 };
import * as __req1 from '../models/forms.js';
const Forms = __req1.default ?? __req1;
import * as __req2 from '../models/formSubmissions.js';
const FormSubmissions = __req2.default ?? __req2;

export default async (client, guild) => {
  if (!guild?.id) return;

  for (const [userId, data] of client.observedVoiceUsers || []) {
    if (data?.spaceId === guild.id) client.observedVoiceUsers.delete(userId);
  }
  for (const [userId, data] of client.observedVoiceBots || []) {
    if (data?.spaceId === guild.id) client.observedVoiceBots.delete(userId);
  }

  removeGuild(client, guild.id, guild.name).catch(() => {});
  await Promise.all([
    Forms.deleteMany({ guildId: guild.id }).catch(() => {}),
    FormSubmissions.deleteMany({ guildId: guild.id }).catch(() => {}),
  ]);
};
