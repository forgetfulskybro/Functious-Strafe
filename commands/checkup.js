import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder, PermissionFlagsBits } from '@strafechat/strafe.js';
import * as __req1 from '../functions/launchpad.js';

import { applyVars } from '../functions/text.js';
const {runChecks} = { ...(__req1.default ?? {}), ...__req1 };

const running = new Set();
const CHECK_IDS = ["access", "roles", "reactionRoles", "channels", "forms", "active"];
const STATUS_ICON = {
  ok: "✅",
  warn: "⚠️",
  fail: "❌",
  skip: "➖",
};

function checkLabel(client, db, id) {
  switch (id) {
    case "access": return "Basic permissions";
    case "active": return "Active features";
    case "channels": return "Channel access";
    case "forms": return "Forms";
    case "reactionRoles": return "Reaction roles";
    case "roles": return "Role assignments";
    default: return id;
  }
}

function buildEmbed(client, db, state, final = false) {
  const results = state.results ?? [];
  const byId = new Map(results.map((result) => [result.id, result]));
  const lines = [];
  let ok = 0;
  let warn = 0;
  let fail = 0;
  let skip = 0;

  for (const id of CHECK_IDS) {
    const result = byId.get(id);
    if (result) {
      if (result.status === "ok") ok++;
      else if (result.status === "warn") warn++;
      else if (result.status === "fail") fail++;
      else skip++;
      lines.push(
        `${STATUS_ICON[result.status] || "•"} **${checkLabel(client, db, id)}**\n${result.detail || ""}`
      );
    } else if (!final && state.id === id) {
      lines.push(`⏳ **${checkLabel(client, db, id)}**\nChecking…`);
    } else {
      lines.push(`▫️ **${checkLabel(client, db, id)}**\nPending`);
    }
  }

  const summary = final
    ? `\n\n${applyVars("**{ok} passed · {warn} warning(s) · {fail} failed · {skip} skipped**", { ok, warn, fail, skip })}`
    : "";

  return new EmbedBuilder()
    .setColor(fail ? "#FF0000" : warn ? "#F0B232" : db.theme)
    .setTitle("Health Check")
    .setDescription(`${lines.join("\n\n")}${summary}`.slice(0, 4096))
}

export default {
  config: {
    name: "checkup",
    usage: "help",
    cooldown: 15000,
    category: "configuration",
    descriptionKey: "launchpad",
    available: true,
    permissions: {
      name: "Manage Guild",
      bitField: PermissionFlagsBits.ManageSpace,
    },
    aliases: ["launchpad", "health"],
  },

  run: async (client, message, args, db) => {
    if (!message.space) return;

    if (running.has(message.spaceId)) {
      return message.reply({
        embeds: [new EmbedBuilder().setColor(db.theme).setDescription("A launchpad check is already running for this space.")],
      });
    }

    running.add(message.spaceId);
    let progressMessage = null;

    try {
      progressMessage = await message.room.send({
        embeds: [buildEmbed(client, db, { id: null, results: [] }, false)],
      });

      await runChecks(client, message.space, db, async (state) => {
        if (!progressMessage) throw Object.assign(new Error("Progress message unavailable"), { code: "PROGRESS_GONE" });
        const edited = await progressMessage.edit({ embeds: [buildEmbed(client, db, state, state.id == null)] }).catch(() => null);
        if (!edited) {
          progressMessage = null;
          throw Object.assign(new Error("Progress message unavailable"), { code: "PROGRESS_GONE" });
        }
      });
    } catch (err) {
      if (err?.code === "PROGRESS_GONE") return;
      console.error("[Launchpad] Check run failed:", err);
      if (progressMessage) {
        await progressMessage.edit({
          embeds: [
            new EmbedBuilder()
              .setColor("#FF0000")
              .setDescription(applyVars("The launchpad check could not finish: {error}", { error: err?.message ?? "Unknown error" })),
          ],
        }).catch(() => {});
      }
    } finally {
      running.delete(message.spaceId);
    }
  },
};
