const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { Routes, resolveFile } = require('@strafechat/strafe.js');






export async function uploadPollImage(client, roomId, buffer, name = 'Poll.png') {
  const resolved = await resolveFile(buffer, name, client.rest.options.makeRequest);
  const file = { name: resolved.name, data: resolved.data, key: 'file' };
  if (resolved.contentType !== undefined) file.contentType = resolved.contentType;

  return client.rest.post(Routes.roomAttachments(roomId), { files: [file] });
}
