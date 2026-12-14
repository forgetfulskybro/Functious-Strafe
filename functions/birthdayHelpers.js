import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder } from '@strafechat/strafe.js';

import { applyVars } from './text.js';
const MESSAGES = {
  "Commands.birthday.announceDesc": "Happy {age}birthday from the **{guild}** space!",
  "Commands.birthday.announceTitle": "Member Birthday",
  "Commands.birthday.member": "Member",
  "Commands.birthday.months.0": "January",
  "Commands.birthday.months.1": "February",
  "Commands.birthday.months.10": "November",
  "Commands.birthday.months.11": "December",
  "Commands.birthday.months.2": "March",
  "Commands.birthday.months.3": "April",
  "Commands.birthday.months.4": "May",
  "Commands.birthday.months.5": "June",
  "Commands.birthday.months.6": "July",
  "Commands.birthday.months.7": "August",
  "Commands.birthday.months.8": "September",
  "Commands.birthday.months.9": "October",
  "Commands.birthday.ordinals.nd": "nd",
  "Commands.birthday.ordinals.rd": "rd",
  "Commands.birthday.ordinals.st": "st",
  "Commands.birthday.ordinals.th": "th",
  "Commands.birthday.server": "space",
};
function __text(key, vars = {}) {
  return applyVars(MESSAGES[key] ?? key, vars);
}

const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function getMonthName(index, client) {
  return __text(`Commands.birthday.months.${index}`);
}

function ordinal(n, client) {
  const s = ["th", "st", "nd", "rd"].map((k) => __text(`Commands.birthday.ordinals.${k}`));
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function validDay(month, day) {
  return day >= 1 && day <= MONTH_DAYS[month - 1];
}

function nextBirthdayTimestamp(month, day, timezone) {
  const tz = timezone || "UTC";
  const now = new Date();

  for (let yearOffset = 0; yearOffset <= 1; yearOffset++) {
    const year = now.getFullYear() + yearOffset;
    try {
      const localNow = new Date(now.toLocaleString("en-US", { timeZone: tz }));
      const birthdayLocal = new Date(year, month - 1, day, 0, 0, 0, 0);
      const tzOffsetMs = now.getTime() - localNow.getTime();
      const birthdayUTC = new Date(birthdayLocal.getTime() + tzOffsetMs);
      if (birthdayUTC.getTime() > now.getTime()) {
        return Math.floor(birthdayUTC.getTime() / 1000);
      }
    } catch {
      const bd = new Date(now.getFullYear() + yearOffset, month - 1, day, 0, 0, 0);
      if (bd.getTime() > now.getTime()) return Math.floor(bd.getTime() / 1000);
    }
  }

  const bd = new Date(now.getFullYear() + 1, month - 1, day, 0, 0, 0);
  return Math.floor(bd.getTime() / 1000);
}

function resolveBirthdayText(client, db, member, userData) {
  const bday = userData.birthday ?? {};
  const hasAge = bday.age != null;
  const template = (hasAge ? db.birthdayMessageWithAge : db.birthdayMessageNoAge) || "";
  const trimmed = template.trim();

  const userName = member?.displayName || member?.user?.username || "Member";
  const ageText = hasAge ? ordinal(bday.age + 1, client) : "";

  if (!trimmed) return { custom: false, userName, ageText };

  return {
    custom: true,
    userName,
    ageText,
    text: trimmed
      .replace(/\{user\}/gi, userName)
      .replace(/\{age\}/gi, ageText),
  };
}

function buildBirthdayAnnouncement(client, db, member, userData, guildName) {
  const { custom, text, userName, ageText } = resolveBirthdayText(client, db, member, userData);

  const embed = new EmbedBuilder()
    .setColor(db.theme)
    .setTitle("Member Birthday")
    .setAuthor({
      name: userName,
      iconURL: member?.user?.displayAvatarURL?.({ size: 128 }) || undefined,
    });

  if (custom) {
    embed.setDescription(text);
  } else {
    embed.setDescription(
      applyVars("Happy {age}birthday from the **{guild}** space!", {
        age: ageText ? `**${ageText}** ` : "",
        guild: guildName ?? "space",
      })
    );
  }

  return { custom, embed };
}

function buildBirthdayAnnouncementPayload(
  client,
  db,
  member,
  userData,
  guildName
) {
  const result = buildBirthdayAnnouncement(
    client,
    db,
    member,
    userData,
    guildName
  );
  return {
    ...result,
    payload: { embeds: [result.embed] },
  };
}

export default {
  EmbedBuilder,
  MONTH_DAYS,
  getMonthName,
  ordinal,
  validDay,
  nextBirthdayTimestamp,
  buildBirthdayAnnouncement,
  buildBirthdayAnnouncementPayload,
};