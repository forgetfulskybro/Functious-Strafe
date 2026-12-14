const SNOWFLAKE_REGEX = /^\d{17,20}$/;
// https://app.strafe.chat/spaces/<space>/rooms/<room>/<message>
const SPACE_LINK_REGEX = /\/spaces\/(\d{17,20})\/rooms\/(\d{17,20})\/(\d{17,20})/;
const LINK_REGEX = /(\d{17,20})\/(\d{17,20})\/(\d{17,20})/;

export function parseMessageLink(input) {
  const text = String(input || '');

  // Check the full Strafe link first: the ids are not one after another.
  const space = SPACE_LINK_REGEX.exec(text);
  if (space) return { spaceId: space[1], roomId: space[2], messageId: space[3] };

  const match = LINK_REGEX.exec(text);
  if (!match) return null;
  return { spaceId: match[1], roomId: match[2], messageId: match[3] };
}

export function isSourceToken(input) {
  if (!input) return false;
  return Boolean(parseMessageLink(input)) || SNOWFLAKE_REGEX.test(String(input).trim());
}

export async function fetchMessage(client, roomId, messageId) {
  const room = await client.rooms.fetch(roomId).catch(() => null);
  if (!room?.messages?.fetch) return null;
  const fetched = await room.messages.fetch(messageId).catch(() => null);
  if (!fetched) return null;
  return { message: fetched, channel: room };
}

export async function resolveSource(client, message, args = []) {
  const reference = message?.reference;
  if (reference?.messageId) {
    const replied = await fetchMessage(
      client,
      reference.roomId ?? message.roomId,
      reference.messageId,
    );
    if (replied) return replied;
  }

  const token = args[0];
  if (!isSourceToken(token)) return null;

  const link = parseMessageLink(token);
  if (link) return fetchMessage(client, link.roomId, link.messageId);

  const localRoom = message?.room ?? (await client.rooms.fetch(message.roomId).catch(() => null));
  if (localRoom?.messages?.fetch) {
    const local = await localRoom.messages.fetch(String(token).trim()).catch(() => null);
    if (local) return { message: local, channel: localRoom };
  }

  return null;
}

export { SNOWFLAKE_REGEX, LINK_REGEX };
