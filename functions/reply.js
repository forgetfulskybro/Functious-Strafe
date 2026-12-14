function extractRoomId(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') {
    const id = value.id ?? value.roomId ?? value.channelId;
    return id === null || id === undefined ? null : String(id);
  }

  const text = String(value).trim();
  if (!text) return null;

  const link = /\/rooms\/(\d+)/.exec(text);
  if (link) return link[1];

  const mention = /^<#(\d+)>$/.exec(text);
  if (mention) return mention[1];

  const raw = /^(\d+)$/.exec(text);
  if (raw) return raw[1];

  return null;
}

export async function resolveRoom(client, roomId) {
  const id = extractRoomId(roomId);
  if (!id) return null;
  return client.rooms.cache.get(id) ?? client.rooms.fetch(id).catch(() => null);
}

export function sendTo(client, roomId, options) {
  return resolveRoom(client, roomId).then((room) => (room ? room.send(options) : null));
}

export default function reply(client, message, content, options = {}) {
  return message.reply({ content, ...options }).catch(() => {});
}
