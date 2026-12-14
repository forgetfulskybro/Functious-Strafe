export default async (client, space) => {
  if (!space?.id) return;

  await client.database.getGuild(space.id, true).catch(() => {});
};
