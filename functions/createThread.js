import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);


const AUTO_ARCHIVE = 10080;

function threadName(value, fallback = "Thread") {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  return text.length > 100 ? `${text.slice(0, 97)}...` : text;
}

async function createThread(source, options = {}) {
  const name = threadName(options.name, options.fallbackName || "Thread");
  const payload = {
    name,
    autoArchiveDuration: options.autoArchiveDuration || AUTO_ARCHIVE,
  };
  
  if (options.reason) payload.reason = options.reason;

  let thread;
  if (source && typeof source.startThread === "function") {
    thread = await source.startThread(payload);
  } else if (source && source.threads && typeof source.threads.create === "function") {
    thread = await source.threads.create(payload);
  } else {
    throw new TypeError("createThread requires a message or a thread-capable channel");
  }

  
  
  
  

  return thread;
}

export default createThread;
export { AUTO_ARCHIVE as AUTO_ARCHIVE };
export { threadName as threadName };
