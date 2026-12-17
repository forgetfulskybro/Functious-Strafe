const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const { EmbedBuilder } = require('@strafechat/strafe.js');

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const TYPES = {
  command: { dir: 'commands', collection: 'commands' },
  event: { dir: 'events', collection: 'event' },
  function: { dir: 'functions', collection: 'functions' },
  reactionHandler: { dir: 'reactionHandlers', collection: 'reactionHandlers' },
};

const COLORS = { SUCCESS: '#A52F05', ERROR: '#FF0000' };

function embed(description, color = COLORS.SUCCESS) {
  return new EmbedBuilder().setColor(color).setDescription(description);
}

function filesOf(type) {
  const dir = path.join(ROOT, TYPES[type].dir);
  try {
    return fs.readdirSync(dir).filter((file) => file.endsWith('.js'));
  } catch {
    return [];
  }
}

function importFresh(file) {
  try {
    delete require.cache[require.resolve(file)];
  } catch {}
  return require(file);
}

async function reloadOne(client, type, name) {
  const definition = TYPES[type];
  if (!definition) throw new Error(`Unknown reload type: ${type}`);

  const file = path.join(ROOT, definition.dir, `${name}.js`);
  if (!fs.existsSync(file)) throw new Error(`File **${name}.js** not found in ${definition.dir}`);

  const module = await importFresh(file);
  const loaded = module.default ?? module;

  if (type === 'command') {
    const existing = client.commands.get(name);
    existing?.config?.aliases?.forEach((alias) => client.aliases.delete(alias));
    client.commands.set(loaded.config?.name ?? name, loaded);
    if (loaded.config?.name && loaded.config.name !== name) client.commands.delete(name);
    loaded.config?.aliases?.forEach((alias) =>
      client.aliases.set(alias, loaded.config.name ?? name),
    );
  } else if (type === 'event') {
    const previous = client.event.get(name);
    if (previous && typeof client.off === 'function') client.off(name, previous);
    const bound = loaded.bind(null, client);
    client.event.set(name, bound);
    if (typeof client.on === 'function') client.on(name, bound);
  } else {
    client[definition.collection].set(name, loaded);
  }

  return `Reloaded ${type}: **${name}**.js`;
}

export default async function Reload(client, _message, type, names = []) {
  const targets = type ? [type] : ['command', 'event', 'function', 'reactionHandler'];

  const results = [];

  for (const name of names.length ? names : []) {
    let reloaded = false;

    for (const candidate of type ? [type] : targets) {
      if (!filesOf(candidate).includes(`${name}.js`)) continue;
      try {
        results.push(`✅ ${await reloadOne(client, candidate, name)}`);
      } catch (error) {
        results.push(`❌ ${candidate}: **${name}** - ${error.message}`);
      }
      reloaded = true;
      break;
    }

    if (!reloaded) results.push(`❌ Could not find **${name}.js**`);
  }

  if (!results.length) {
    return embed('Please provide at least one file name to reload.', COLORS.ERROR);
  }

  const failed = results.some((line) => line.startsWith('❌'));
  return embed(results.join('\n'), failed ? COLORS.ERROR : COLORS.SUCCESS);
}
