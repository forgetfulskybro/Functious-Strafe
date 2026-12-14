

const timers = new Set();

function normalizeDelay(expression) {
  const fields = String(expression ?? '').trim().split(/\s+/);
  if (fields.length >= 6) return 1000;
  return 60_000;
}

function schedule(expression, task) {
  const delay = normalizeDelay(expression);
  let running = false;

  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await task();
    } catch (error) {
      console.error('[Cron] Scheduled task failed:', error);
    } finally {
      running = false;
    }
  }, delay);

  timer.unref?.();
  timers.add(timer);

  return {
    stop() {
      clearInterval(timer);
      timers.delete(timer);
    },
    destroy() {
      clearInterval(timer);
      timers.delete(timer);
    },
  };
}

function getTasks() {
  return new Set(timers);
}

export default { schedule, getTasks };
export { schedule, getTasks };
