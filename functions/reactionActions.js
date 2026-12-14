function findReaction(message, emoji) {
  const cache = message?.reactions?.cache;
  if (!cache) return null;
  const key = typeof emoji === 'string' ? emoji : emoji?.id ?? emoji?.name ?? null;
  if (!key) return null;
  return (
    cache.get(key) ??
    cache.find(
      (reaction) =>
        reaction.id === key ||
        reaction.emoji?.id === key ||
        reaction.emoji?.name === key,
    ) ??
    null
  );
}

export async function clearReactions(message) {
  const cache = message?.reactions?.cache;
  if (!cache) return;
  for (const reaction of [...cache.values()]) {
    await reaction.remove().catch(() => {});
  }
}

export async function removeReaction(message, emoji, userId) {
  const reaction = findReaction(message, emoji);
  if (!reaction) return;
  await reaction.users.remove(userId).catch(() => {});
}

export async function removeReactionEmoji(message, emoji) {
  const reaction = findReaction(message, emoji);
  if (!reaction) return;
  await reaction.remove().catch(() => {});
}
