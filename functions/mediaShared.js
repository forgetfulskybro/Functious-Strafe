const UPVOTE = "⬆️";
const DOWNVOTE = "⬇️";
const URL_REGEX = /https?:\/\/\S+/i;

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "tiff", "tif", "avif"]);
const VIDEO_EXTS = new Set(["mp4", "mov", "webm", "mkv", "avi", "wmv", "flv", "m4v"]);

export { UPVOTE, DOWNVOTE, URL_REGEX, IMAGE_EXTS, VIDEO_EXTS };
