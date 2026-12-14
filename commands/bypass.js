import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder, PermissionFlagsBits } from '@strafechat/strafe.js';
import * as __req3 from '../functions/getRoles.js';
const getRoles = __req3.default ?? __req3;
import * as __req1 from '../api/trackSettings.js';
const {trackGuildUpdates} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from '../functions/dashboardHelp.js';

import { applyVars } from '../functions/text.js';
const {dashboardHelpField} = { ...(__req2.default ?? {}), ...__req2 };

export default {
  config: {
    name: "bypass",
    usage: "help",
    cooldown: 2000,
    available: true,
    permissions: {
      name: "Administrator",
      bitField: PermissionFlagsBits.Administrator,
    },
    aliases: ["bp"],
  },
  run: async (client, message, args, db) => {
    const permCmds = client.commands
      .filter((c) => c.config.permissions?.bitField)
      .map((c) => c.config.name);
    permCmds.push("timezone");
    permCmds.push("all");
    permCmds.push("polls");    

    const arg = args.join(" ").replace(/add|remove|edit/gi, '').split("|").map(x => x.trim()).filter(x => x);
    const role = arg[0];
    const cmds = arg[1]?.split(",").map(x => x.trim()).filter(x => x);

    if (args[0]) {
      if (!role && args[0].toLowerCase() !== "view") return message.reply({
        embeds: [
          new EmbedBuilder()
            .setDescription(`You must provide a role's name. Example:\n\`${db.prefix}bypass ${args[0].toLowerCase()} Moderator ${args[0].toLowerCase() !== "remove" ? `| roles, giveaway` : ``}\``)
            .setColor(`#FF0000`),
        ]
      });
      
      if (!cmds && args[0]?.toLowerCase() !== "view" && args[0]?.toLowerCase() !== "remove") return message.reply({
        embeds: [
          new EmbedBuilder()
            .setDescription(`${applyVars("You must provide commands to bypass for **{role}**. Example", { "role": role })}:\n\`${db.prefix}bypass add ${role} | roles, giveaway\`\n\n**Locked Commands**\n\`${permCmds.join(", ")}\``)
            .setColor(`#FF0000`),
        ]
      });
    }
    
    let type;
    const invalidCmds = [];
    let roleIds = true;
    if (args[0] && args[0]?.toLowerCase() !== "view") roleIds = await getRoles([role], message, client, db, false, false, false);
    if (!roleIds) return;
    
    switch (args[0]?.toLowerCase()) {
      default:
        "help";
      case "help":
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle("Viewing Bypass Help")
              .setDescription(
                `**Explanation**
This is a help menu for bypassing roles. Users with bypassed roles can be given access to commands normally permission locked. You can pick specific commands or **all** which bypasses all commands.\n**Locked Commands**:\n\`${permCmds.join(", ")}\`\n\n**Adding**\n\`${db.prefix}bypass add [Role name] | [Locked Commands, e.g. roles, giveaway]\`\n\n**Editing**\n\`${db.prefix}bypass edit [Role name] | [Locked Commands, e.g. roles, giveaway]\`\n\n**Removing**\n\`${db.prefix}bypass remove [Role name]\`\n\n**Viewing**\n\`${db.prefix}bypass view\`\n\n**Example**: \`${db.prefix}bypass add Moderator | giveaway, autoroles\``,
              )
              .setColor(db.theme)
              .addFields(dashboardHelpField(client, db, message.spaceId, "roles-permissions")),
          ],
        });
        break;

      case "add":
        if (db.bypassRoles.length > 15) return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription("You've reached the maximum amount of bypassed roles per space (15 roles)")
              .setColor(`#FF0000`),
          ]
        });
      
        if (db.bypassRoles.length > 0 && db.bypassRoles.find((r) => r.role === roleIds[0].id)) return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(`You provided a role that already has a bypass
**Bypass Commands**: \`${db.bypassRoles.find((r) => r.role === roleIds[0].id)?.commands.join(", ")}\`\n\nUse this to edit the role\n\`${db.prefix}bypass edit ${role} | [Locked Commands, e.g. giveaway, roles]\``)
              .setColor(`#FF0000`),
          ]
        });
        
        for (let i = 0; cmds.length > i; i++) {
          if (!permCmds.includes(cmds[i].toLowerCase())) invalidCmds.push(cmds[i].toLowerCase())
        }
        
        if (invalidCmds.length > 0) return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(`You provided invalid commands to be added to the bypass. Remove them and try again.\n**Commands**: \`${invalidCmds.join(", ")}\``)
              .setColor(`#FF0000`),
          ]
        });
        
        if (cmds.includes("all")) {
          message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(applyVars("Successfully gave bypass to ALL permission locked commands to {role}", { role: `<@&${roleIds[0].id}>` }))
                .setColor(db.theme),
            ]
          });
          
          type = ["all"];
        } else {
          message.reply({
            embeds: [
              new EmbedBuilder()
                .setDescription(`${applyVars("Successfully gave {role} bypass to these commands", { "role": `<@&${roleIds[0].id}>` })}:\n\`${cmds.join(", ")}\``)
                .setColor(db.theme),
            ]
          });
          
          type = cmds;
        }
        
        await client.database.updateGuild(message.space.id, { bypassRoles: [...db.bypassRoles, { role: roleIds[0].id, commands: type }] });

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { bypassRoles: [...db.bypassRoles, { role: roleIds[0].id, commands: type }] },
        });

        break;

      case "remove":        
        if (!db.bypassRoles.find((r) => r.role === roleIds[0].id)) return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription("Provided role isn't bypassed so I can't remove it.")
              .setColor(`#FF0000`),
          ]
        });
        
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(applyVars("Successfully removed bypass for {role}", { "role": `<@&${roleIds[0].id}>`}))
              .setColor(db.theme),
          ]
        });
        
        const roles = db.bypassRoles.filter(() => !roleIds[0].id);
        await client.database.updateGuild(message.space.id, { bypassRoles: roles });

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { bypassRoles: roles },
        });

        break;
      
      case "edit":        
        const bypassedRole = db.bypassRoles.find((r) => r.role === roleIds[0].id);
        if (!bypassedRole) return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription("Provided role isn't bypassed so I can't edit it.")
              .setColor(`#FF0000`),
          ]
        });
        
        for (let i = 0; cmds.length > i; i++) {
          if (!permCmds.includes(cmds[i].toLowerCase())) invalidCmds.push(cmds[i].toLowerCase())
        }
        
        if (invalidCmds.length > 0) return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(`You provided invalid commands to be added to the bypass. Remove them and try again.\n**Commands**: \`${invalidCmds.join(", ")}\``)
              .setColor(`#FF0000`),
          ]
        });
        
        if (cmds.includes("all")) type = ["all"];
        else type = cmds;
      
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription(`${applyVars("Successfully edited bypassed commands for {role}", { "role": `<@&${roleIds[0].id}>` })}:\n\n**Old**\n\`${bypassedRole.commands.join(", ")}\`\n\n**New**\n\`${type.join(", ")}\``)
              .setColor(db.theme),
          ]
        });
        
        const editCmds = db.bypassRoles.filter(() => !roleIds[0].id);

        await trackGuildUpdates(client, {
          guildId: message.spaceId,
          userId: message.author.id,
          existing: db,
          updates: { bypassRoles: [...editCmds, { role: roleIds[0].id, commands: type }] },
        });

        await client.database.updateGuild(message.space.id, { bypassRoles: [...editCmds, { role: roleIds[0].id, commands: type }] });
        break;
      
      case "view": 
        if (db.bypassRoles.length === 0) return message.reply({
          embeds: [
            new EmbedBuilder()
              .setDescription("There's no bypassed roles to view.")
              .setColor(`#FF0000`),
          ]
        });
        
        message.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle("Bypassed Roles")
              .setDescription(
                db.bypassRoles.map((r, i) => {
                  const cmdsDisplay = r.commands.includes("all")
                    ? "All commands"
                    : `\`${r.commands.join("`, `")}\``;
                  return `**${i + 1}.** <@&${r.role}>\n┗ ${cmdsDisplay}`;
                }).join("\n\n")
              )
              .setFooter({ text: `${db.bypassRoles.length} bypass role${db.bypassRoles.length !== 1 ? "s" : ""}` })
              .setColor(db.theme),
          ]
        });
        break;
    }
  },
};
