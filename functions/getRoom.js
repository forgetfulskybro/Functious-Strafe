export default async function getRoom(client, id) {
  if (!id) return null;
  const key = String(id);
  const cached = client.rooms.cache.get(key);
  if (cached) return cached;
  return client.rooms.fetch(key).catch(() => null);
}
