import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { UPVOTE, DOWNVOTE, URL_REGEX, IMAGE_EXTS, VIDEO_EXTS } from './mediaShared.js';
import { ensureMediaSticky } from './mediaSticky.js';
import * as __req1 from './createThread.js';

const createThread = __req1.default ?? __req1;

function extOf(value) {
  const name = String(value ?? "").split(/[?#]/)[0];
  const dot = name.lastIndexOf(".");
  return dot !== -1 ? name.slice(dot + 1).toLowerCase() : "";
}

function extFromUrl(url) {
  try {
    return extOf(new URL(String(url)).pathname);
  } catch {
    return "";
  }
}

function attachmentKind(attachment) {
  const contentType = String(attachment?.contentType ?? "").toLowerCase();
  if (contentType.startsWith("image/")) return "image";
  if (contentType.startsWith("video/")) return "video";

  const ext =
    extOf(attachment?.name) ||
    extOf(attachment?.filename) ||
    extFromUrl(attachment?.url);

  if (IMAGE_EXTS.has(ext)) return "image";
  if (VIDEO_EXTS.has(ext)) return "video";

  return "file";
}

function attachmentAllowed(attachment, mc) {
  if (mc.allowAttachments) return true;

  const kind = attachmentKind(attachment);
  if (kind === "image") return mc.allowImages === true;
  if (kind === "video") return mc.allowVideos === true;
  return mc.allowFiles === true;
}

const checkMediaChannel = async function checkMediaChannel(client, message, db) {
  const mediaChannels = db.mediaChannels ?? [];
  if (mediaChannels.length === 0) return false;

  const mc = mediaChannels.find((m) => m.channelId === message.roomId);
  if (!mc) return false;

  if (message.author?.id === client.user?.id) return false;

  const attachments = [...(message.attachments?.values?.() ?? message.attachments ?? [])];
  const hasLink = Boolean(mc.allowLinks) && URL_REGEX.test(message.content ?? "");

  const attachmentsOk = attachments.length > 0 && attachments.every((a) => attachmentAllowed(a, mc));
  const isAllowed = attachmentsOk || hasLink;

  if (!isAllowed) {
    const types = attachments
      .map((a) => `${a?.name ?? a?.filename ?? "?"} (${a?.contentType ?? "no type"})`)
      .join(", ") || "none";

    console.log(
      `[MediaChannels] Deleting ${message.id} in ${message.roomId}: ` +
        `content=${JSON.stringify(message.content ?? "")} attachments=${types} ` +
        `embeds=${message.embeds?.length ?? 0}`
    );

    try {
      await message.delete();
    } catch (error) {
      console.error(
        '[MediaChannels] Could not delete a message:',
        error?.message ?? error
      );
    }
    return true;
  }

  if (mc.rating) {
    message.react(UPVOTE).catch(() => {});
    setTimeout(() => message.react(DOWNVOTE).catch(() => {}), 300);
  }

  if (mc.threads) {
    const caption = mc.desc ? (message.content ?? "").trim() : "";
    createThread(message, {
      name: caption,
      description: caption,
      fallbackName: "Discussion",
    }).catch(() => {});
  }

  if (mc.sticky) {
    ensureMediaSticky(client, message.spaceId, mc, message.author.id).catch(() => {});
  }

  return false;
};

export default checkMediaChannel;
