

export default async function getVoiceStates(client) {
  client.observedVoiceUsers ??= new Map();
  client.observedVoiceBots ??= new Map();
  return { users: client.observedVoiceUsers, bots: client.observedVoiceBots };
}
