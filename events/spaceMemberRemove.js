export default async (client, member) => {
  if (!member || member.user?.bot) return;

  const spaceId = member.space?.id;
  if (!spaceId) return;

  const db = await client.database.getGuild(spaceId).catch(() => null);
  if (!db) return;

  if (db.stickyRolesEnabled) {
    const roleIds = [...(member.roles?.cache?.keys?.() ?? [])];
    if (roleIds.length > 0) {
      const stickyRoles = [
        ...(db.stickyRoles ?? []).filter((entry) => entry.user !== member.user.id),
        { user: member.user.id, roles: roleIds },
      ];
      const usersJoined = (db.usersJoined ?? []).filter((entry) => entry.userId !== member.user.id);
      await client.database.updateGuild(spaceId, { stickyRoles, usersJoined });
    }
  }

  const userData = await client.database.getUser(member.user.id, true).catch(() => null);
  if (userData?.birthday?.enabledGuilds?.includes(spaceId)) {
    const enabledGuilds = userData.birthday.enabledGuilds.filter((id) => id !== spaceId);
    await client.database.updateUser(
      member.user.id,
      { birthday: { ...userData.birthday, enabledGuilds } },
      true,
    );
  }
};
