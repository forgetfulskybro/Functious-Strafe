const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const timedRoles = require('../functions/checkTimedRoles.js').default;

export default async (client, member) => {
  if (!member || member.user?.bot) return;

  const spaceId = member.space?.id;
  if (!spaceId) return;

  const db = await client.database.getGuild(spaceId).catch(() => null);
  if (!db) return;

  
  if (db.timedRoles?.length > 0) {
    const now = Date.now();
    const roleIds = [];

    for (const role of db.timedRoles) {
      const roleWithTime = { id: role.id, time: now + role.time };
      roleIds.push(roleWithTime);
      timedRoles.handleNew(spaceId, member.user.id, roleWithTime);
    }

    const usersJoined = db.usersJoined ?? [];
    const existing = usersJoined.find((entry) => entry.userId === member.user.id);
    if (existing) existing.roleIds = existing.roleIds.concat(roleIds);
    else usersJoined.push({ userId: member.user.id, roleIds });

    await client.database.updateGuild(spaceId, { usersJoined });
  }

  
  if (db.joinRoles?.length > 0) {
    await Promise.all(db.joinRoles.map((roleId) => member.roles.add(roleId).catch(() => null)));
  }

  
  if (db.stickyRolesEnabled) {
    const saved = db.stickyRoles.find((entry) => entry.user === member.user.id);
    if (saved?.roles?.length > 0) {
      await Promise.all(saved.roles.map((roleId) => member.roles.add(roleId).catch(() => null)));
      const stickyRoles = db.stickyRoles.filter((entry) => entry.user !== member.user.id);
      await client.database.updateGuild(spaceId, { stickyRoles });
    }
  }
};
