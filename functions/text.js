export function applyVars(text, vars = {}) {
  return String(text ?? '')
    .replace(/\{(\w+)\}/g, (match, key) => (vars[key] ?? match))
    .replace(/<([@#&!]*)(\w+)>/g, (match, prefix, key) => (vars[key] ?? match));
}
