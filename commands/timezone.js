import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder, PermissionFlagsBits } from '@strafechat/strafe.js';
import * as __req2 from '../functions/getMember.js';
const getMember = __req2.default ?? __req2;
import * as __req1 from '../api/trackSettings.js';

import { applyVars } from '../functions/text.js';
const {trackGuildUpdates} = { ...(__req1.default ?? {}), ...__req1 };

function isValid(tz) {
  if (!Intl || !Intl.DateTimeFormat().resolvedOptions().timeZone) {
    return false;
  }

  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch (err) {
    return false;
  }
}

function dateType(tz) {
  if (!tz.includes("/")) return false;
  const text = tz.split("/");

  if (text.length === 2) return true;
  return false;
}

function getGMTOffset(timezone) {
  const now = new Date();
  const tzDate = new Date(now.toLocaleString("en-US", { timeZone: timezone }));
  const utcDate = new Date(now.toLocaleString("en-US", { timeZone: "UTC" }));
  const offset = (tzDate - utcDate) / (1000 * 60 * 60);
  const sign = offset >= 0 ? "+" : "";
  return `GMT${sign}${offset}`;
}

function getCurrentTimeInTimezone(timezone) {
  return new Date().toLocaleString("en-US", {
    timeZone: timezone,
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
}

export default {
    config: {
        name: "timezone",
        usage: "help",
        cooldown: 2000,
        available: true,
        permissions: {},
        aliases: ["tz"]
    },
  run: async (client, message, args, db) => {
    const time = client.functions.get("parseTime")(applyVars("Let's do this again at {time}", { "time": "19:00" })).message;
    switch (args[0]) {
      default: "help";
      case "help":
        message.reply({ embeds: [new EmbedBuilder().setColor(db.theme).setTitle("Viewing Timezone Converter Help").setDescription(`**Explanation**
This command toggles timezone conversion on or off. When enabled, the bot scans messages for times. Once it detects one, it adds a reaction. If the message author reacts to that reaction, the bot deletes the original message and re-sends it via a webhook, using the author's name and avatar, but with any detected times converted into timestamps.\n\n**Example Message**: ${applyVars("Let's do this again at {time}", { "time": "19:00" })}\n**Timestamp Message**: ${time}\n\n**Toggle**
This sub-command is locked to users with [Manage Guild] permission\n\`${db.prefix}timezone toggle\`\n\n${applyVars("**User Timezone Setting**\nThis sub-command lets any user sets their own timezone so that timezones convert correctly. Use this {link}", { link: `[Time Zone Picker](https://zones.arilyn.cc/)` })}\n\`${db.prefix}timezone set [Timezone, e.g. America/New_York]\`\n\n**User Timezone Removing**
This sub-command removes your user timezone so the bot won't react with an emoji if you post a time\n\`${db.prefix}timezone remove\`\n\n**View**
View your or another user's timezone info\n\`${db.prefix}timezone view [User's name, id, mention or timezone, e.g. America/New_York]\``)] })
        break;

      case "view":
        {
          const query = args[1];
          let isTimezoneQuery = false;
          let timezone = null;
          
          if (query) {
            if (isValid(query) && dateType(query)) {
              isTimezoneQuery = true;
              timezone = query;
            }
          }
          
          if (isTimezoneQuery) {
            const gmtOffset = getGMTOffset(timezone);
            const currentTime = getCurrentTimeInTimezone(timezone);
            
            const usersWithTimezone = [];
            for (const tzData of db.userTimezones) {
              if (tzData.timezone.toLowerCase() === timezone.toLowerCase()) {
                const member = message.space.members.resolve(tzData.userId);
                if (member) {
                  usersWithTimezone.push(member);
                } 
              }
            }
            
            let usersList = "";
            if (usersWithTimezone.length > 0) {
              usersList = usersWithTimezone.map(m => `<@${m.id}> ${m.displayName ?? m.user?.username ? `(${m.displayName || m.user?.username})` : ``}`).join("\n");
            } else {
              usersList = "No users in this space have this timezone set.";
            }
            
            const embed = new EmbedBuilder()
              .setColor(db.theme)
              .setTitle(`Timezone Info: ${timezone}`)
              .addFields(
                { name: "Timezone", value: `\`${timezone}\``, inline: true },
                { name: "GMT Offset", value: `\`${gmtOffset}\``, inline: true },
                { name: "Current Time", value: `\`${currentTime}\``, inline: false },
                { name: `Users in Timezone (${usersWithTimezone.length})`, value: usersList.substring(0, 1024) || "None", inline: false }
              );
            
            message.reply({ embeds: [embed] });
            break;
          }
          
          let targetMember;
          let targetUserId = message.author.id;
          
          if (query) {
            targetMember = await getMember(message.space, query);
            if (!targetMember) {
              return message.reply({
                embeds: [
                  new EmbedBuilder()
                    .setColor("#FF0000")
                    .setDescription("Provide a user's username, mention, id, or a timezone to view information.")
                ]
              });
            }
            targetUserId = targetMember.id;
          } else {
            targetMember = await getMember(message.space, message.author.id);
          }
          
          const userTzData = await client.database.getUser(targetUserId, false)
          
          if (!userTzData?.timezone) {
            const isSelf = targetUserId === message.author.id;
            return message.reply({
              embeds: [
                new EmbedBuilder()
                  .setColor("#FF0000")
                  .setDescription(isSelf 
                    ? `${applyVars("You don't have a timezone set.\nYou can set a timezone by going to this {timezonepicker}, copying a timezone, and using this example", { "timezonepicker": `[Time Zone Picker](https://zones.arilyn.cc/)` })}:\n\`${db.prefix}timezone set [Timezone, e.g. America/New_York]\``
                    : applyVars("{user} doesn't have a timezone set.", { "user": targetMember?.displayName || targetMember?.user?.username || targetUserId })
                  )
              ]
            });
          }
          
          timezone = userTzData.timezone;
          const gmtOffset = getGMTOffset(timezone);
          const currentTime = getCurrentTimeInTimezone(timezone);
          
          const embed = new EmbedBuilder()
            .setColor(db.theme)
            .setTitle(applyVars("{user}'s Timezone Info", { "user": targetMember?.displayName || targetMember?.user?.username || "User" }))
            .addFields(
              { name: "Timezone", value: `\`${timezone}\``, inline: true },
              { name: "GMT Offset", value: `\`${gmtOffset}\``, inline: true },
              { name: "Current Time", value: `\`${currentTime}\``, inline: false }
            );
          
          message.reply({ embeds: [embed] });
        }
        break;

      case "toggle":
      let member = message.space.members.resolve(message.author.id);
      if (!member)
        member = await message.space
          .members.fetch(message.author.id)
          .catch(() => null);
        
        let bypass = false;
        const bypasses = [];
        for (let i = 0; db.bypassRoles.length > i; i++) {
          if (member.roles.cache.has(db.bypassRoles[i].role)) bypasses.push(...db.bypassRoles[i].commands);
        }
    
        if (bypasses.includes("all")) bypass = true;
        else if (bypasses.includes("timezone")) bypass = true;
        
        if (!member?.permissions.has(PermissionFlagsBits.ManageSpace) && !client.config.owners.includes(message.author.id) && !bypass) return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor("#FF0000")
              .setDescription(`You don't have the required permissions to use this command.\n${applyVars("Permission needed: {permission}", { permission: "Manage Guild" })}\n\nIf you know you have the correct permission, give any of your roles a random permission. This lets the bot see the updated permissions as sometimes bots can forget what permissions users have.`)]
        });
        
        const toggle = db.timezoneConvert;
        await client.database.updateGuild(message.spaceId, { timezoneConvert: !toggle });

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { timezoneConvert: !toggle },
        });
        
        message.reply({ embeds: [new EmbedBuilder().setDescription(`Successfully toggled timezone converting **${toggle ? "Off" : "On"}**`).setColor(db.theme)] });
        break;
      
      case "set":
        if (!args[1] || !isValid(args[1]) || !dateType(args[1])) return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor("#FF0000")
              .setDescription(`${applyVars("Provide a valid timezone such as {timezone}, you can pick a valid timezone from this", { "timezone": "`America/New_York`" })} [Time Zone Picker](https://zones.arilyn.cc/).\n\nHead to the website, click on the area your country resides, and it will show you your timezone. Paste that timezone in the command.
Example: \`${db.prefix}timezone set America/New_York\``)]
        });
      
        const userTimezone = db.userTimezones.find((u) => u.userId === message.author.id);
        if (userTimezone?.timezone.toLowerCase() === args[1]?.toLowerCase()) return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor("#FF0000")
              .setDescription(applyVars("Provided timezone is the same timezone set for your current user. If you'd like to change it, head to this {link}", { link: `[Time Zone Picker](https://zones.arilyn.cc/)` }))]
        });
        
        let timezones;
        if (userTimezone) timezones = db.userTimezones.filter((u) => u.userId !== message.author.id);
        else timezones = db.userTimezones;
        
        await client.database.updateGuild(message.space.id, { userTimezones: [...timezones, { userId: message.author.id, timezone: args[1] }] });
        
        await client.database.updateUser(
          message.author.id,
          { timezone: args[1] },
          true
        );
        
        message.reply({ embeds: [new EmbedBuilder().setDescription(applyVars("Successfully setup your personal timezone to be {timezone}", { "timezone": `\`${args[1]}\`` })).setColor(db.theme)] });
        break;
      
      case "remove":
        const userDataRemove = await client.database.getUser(message.author.id, true);
        if (!userDataRemove?.timezone) return message.reply({
          embeds: [
          new EmbedBuilder()
            .setColor("#FF0000")
            .setDescription(`${applyVars("You don't have a timezone set.\nYou can set a timezone by going to this {timezonepicker}, copying a timezone, and using this example", { "timezonepicker": `[Time Zone Picker](https://zones.arilyn.cc/)` })}:\n\`${db.prefix}timezone set [Timezone, e.g. America/New_York]\``)]
        });
        
        await client.database.updateUser(
          message.author.id,
          { timezone: null },
          true
        );
        
        message.reply({ embeds: [new EmbedBuilder().setDescription("Successfully removed your personal timzone.").setColor(db.theme)] });
        break;
    }
    },
};
