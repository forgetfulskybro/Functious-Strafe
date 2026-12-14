import getRoom from './getRoom.js';
import { clearReactions } from './reactionActions.js';
import { createRequire } from 'node:module';
import { fileURLToPath as __fileURLToPath } from 'node:url';
import __nodePath from 'node:path';

const require = createRequire(import.meta.url);
const __filename = __fileURLToPath(import.meta.url);
const __dirname = __nodePath.dirname(__filename);
import { EmbedBuilder, PermissionFlagsBits } from '@strafechat/strafe.js';
import * as __req3 from '../models/forms.js';
const Forms = __req3.default ?? __req3;
import * as __req4 from '../models/formSubmissions.js';
const FormSubmissions = __req4.default ?? __req4;
import * as __req1 from './syncReactions.js';
const {reactionKey} = { ...(__req1.default ?? {}), ...__req1 };
import * as __req2 from './eventHelpers.js';

import { applyVars } from './text.js';
const MESSAGES = {
  "Commands.forms.acceptedDM": "Your submission for **{form}** was accepted.",
  "Commands.forms.acceptedStatus": "Accepted",
  "Commands.forms.adminOnly": "You need the **Manage Guild** permission to configure forms.",
  "Commands.forms.alreadyExists": "A form named **{name}** already exists.",
  "Commands.forms.anonymousApplicant": "Anonymous applicant",
  "Commands.forms.anonymousSet": "Anonymous review display is now {value}.",
  "Commands.forms.applicant": "Applicant",
  "Commands.forms.backError": "You are already on the first question.",
  "Commands.forms.booleanError": "Please use `yes` or `no`.",
  "Commands.forms.cancelled": "Form cancelled. Your draft was withdrawn.",
  "Commands.forms.changesLabel": "Applicant Response Changes",
  "Commands.forms.changesSet": "Applicant response changes are now {value}.",
  "Commands.forms.choiceError": "Please react to one of the choices or reply with its number.",
  "Commands.forms.choiceHint": "React with an option or reply with its number.",
  "Commands.forms.choiceRequired": "Choice questions need at least two options separated by `|`.",
  "Commands.forms.closed": "Form closed. Existing pending reviews can still be completed.",
  "Commands.forms.closedError": "This form is currently closed.",
  "Commands.forms.closedStatus": "Closed",
  "Commands.forms.collectorUnavailable": "This channel does not support the interactive builder. Use `forms question add <form> <type> | <prompt>`.",
  "Commands.forms.colorSet": "Panel color saved.",
  "Commands.forms.cooldownError": "You can submit this form again {time}.",
  "Commands.forms.cooldownLabel": "Cooldown",
  "Commands.forms.cooldownSet": "Form cooldown set to **{value}**.",
  "Commands.forms.cooldownTooLong": "The cooldown cannot be longer than 30 days.",
  "Commands.forms.cooldownTooShort": "The cooldown must be at least 1 hour.",
  "Commands.forms.cooldownValue": "Current cooldown: **{value}**.",
  "Commands.forms.created": "Form **{name}** created. Use the editor below to add questions, set access, and publish it.",
  "Commands.forms.declined": "Submission declined and the reason was saved.",
  "Commands.forms.declinedDM": "Your submission for **{form}** was declined.\n\nReason: {reason}",
  "Commands.forms.declinedStatus": "Declined",
  "Commands.forms.deleteConfirm": "This permanently deletes **{name}** and its submissions. Run `forms delete {name} confirm` to continue.",
  "Commands.forms.deleted": "Form **{name}** and its submissions were deleted.",
  "Commands.forms.description": "Build applications and review member submissions with persistent reactions.",
  "Commands.forms.descriptionSet": "Form description saved.",
  "Commands.forms.disabled": "Disabled",
  "Commands.forms.dmApplicantSet": "Applicant decision DMs are now {value}.",
  "Commands.forms.dmError": "I couldn't DM you. Please enable direct messages from this space and try again.",
  "Commands.forms.dmHint": "Choice questions show reactions in DMs, but numbered replies always work as a fallback. Use `back` to return one question, `skip` for optional questions, or `cancel` to withdraw a draft.",
  "Commands.forms.editUsage": "Usage: `forms edit <form> <name|description|color|image|emoji|cooldown|multiple|changes|ping|dm|anonymous>:<value>`",
  "Commands.forms.edited": "Form settings saved.",
  "Commands.forms.emojiPicker": "React with the emoji you want to use for this form panel.",
  "Commands.forms.emojiRequired": "Please provide an emoji for the panel.",
  "Commands.forms.emojiSet": "Panel emoji set to {emoji}.",
  "Commands.forms.enabled": "Enabled",
  "Commands.forms.helpTitle": "Form Commands",
  "Commands.forms.imageCleared": "Panel image cleared.",
  "Commands.forms.imageSet": "Panel image saved.",
  "Commands.forms.intro": "Thanks for starting **{form}**. I'll ask {count} question(s) here. Type `cancel` at any time to stop.",
  "Commands.forms.invalidChannel": "Please mention a valid text channel.",
  "Commands.forms.invalidColor": "Please provide a color like `#A52F05`.",
  "Commands.forms.invalidImage": "Please provide a valid http(s) image URL.",
  "Commands.forms.invalidQuestion": "Please provide a valid question number.",
  "Commands.forms.invalidRole": "Please mention a valid role.",
  "Commands.forms.listEmpty": "This space has no forms yet.",
  "Commands.forms.listFooter": "{count} form(s)",
  "Commands.forms.listItem": "Questions: {questions}\nReview channel: {reviews}",
  "Commands.forms.listTitle": "Forms",
  "Commands.forms.maxSubmissionsError": "This form has reached its limit of {max} accepted submissions.",
  "Commands.forms.maxSubmissionsLabel": "Submission limit",
  "Commands.forms.maxSubmissionsSet": "Accepted-submission limit set to {value}.",
  "Commands.forms.maxSubmissionsUsage": "Use `forms max <form> <number>` with a number from 0 to 1000; 0 means unlimited.",
  "Commands.forms.menuAcceptMessage": "Accept message",
  "Commands.forms.menuAccessHint": "Set where the form is published and who can review it.",
  "Commands.forms.menuAccessTitle": "Access · {name}",
  "Commands.forms.menuAddQuestion": "Add a question",
  "Commands.forms.menuAllowChanges": "Applicant response changes",
  "Commands.forms.menuAlreadyFirst": "This is already the first question.",
  "Commands.forms.menuAlreadyLast": "This is already the last question.",
  "Commands.forms.menuAnonymous": "Anonymous review",
  "Commands.forms.menuBehaviorTitle": "Behavior · {name}",
  "Commands.forms.menuCancelled": "Cancelled. No changes were saved.",
  "Commands.forms.menuChannelHint": "Mention a text channel, send its ID, or type `clear`.",
  "Commands.forms.menuChoicePromptDesc": "Send the prompt and at least two choices in the format `Prompt | Option 1 | Option 2`.",
  "Commands.forms.menuChoices": "Choices",
  "Commands.forms.menuChoicesHint": "Send choices separated by `|`; at least two are required.",
  "Commands.forms.menuClearHint": "Type `clear` to remove this value.",
  "Commands.forms.menuCloseAction": "Close form",
  "Commands.forms.menuClosed": "Form Menu closed.",
  "Commands.forms.menuColor": "Panel color",
  "Commands.forms.menuColorHint": "Send a hex color, or type `clear` for the default.",
  "Commands.forms.menuConfirmationMessage": "Confirmation message",
  "Commands.forms.menuCooldown": "Cooldown",
  "Commands.forms.menuCooldownHint": "Send a duration between 1 hour and 30 days, for example `24h`.",
  "Commands.forms.menuCurrent": "Current",
  "Commands.forms.menuDeclineMessage": "Decline message",
  "Commands.forms.menuDefault": "Default",
  "Commands.forms.menuDeleteConfirm": "Delete question",
  "Commands.forms.menuDeleteDesc": "React ✅ to permanently delete **{prompt}**, or ❌ to go back.",
  "Commands.forms.menuDeleteTitle": "Delete question?",
  "Commands.forms.menuDeleted": "Question deleted: **{prompt}**",
  "Commands.forms.menuDescription": "Description",
  "Commands.forms.menuDmApplicant": "Applicant decision DMs",
  "Commands.forms.menuDraftStatus": "Draft",
  "Commands.forms.menuEditColor": "Edit panel color",
  "Commands.forms.menuEditDescription": "Edit description",
  "Commands.forms.menuEditEmoji": "Edit panel emoji",
  "Commands.forms.menuEditImage": "Edit panel image",
  "Commands.forms.menuEditName": "Edit name",
  "Commands.forms.menuEmoji": "Panel emoji",
  "Commands.forms.menuEmojiHint": "Send the emoji to react with on the panel, or type `clear` for the default.",
  "Commands.forms.menuHint": "Tip: `forms setup` and `forms edit <form>` open an interactive editor with reaction pages, so you don't need a separate command for every setting.",
  "Commands.forms.menuImage": "Panel image",
  "Commands.forms.menuInputFooter": "Reply within {seconds}s",
  "Commands.forms.menuInputHint": "Reply with the new value. Type `cancel` to go back without saving.",
  "Commands.forms.menuInputTimeout": "Input timed out. No changes were saved.",
  "Commands.forms.menuInputTitle": "Editing: {field}",
  "Commands.forms.menuIntro": "Edit this form with the numbered reactions. Use the arrows to move between pages.",
  "Commands.forms.menuIntroMessage": "Intro message",
  "Commands.forms.menuInvalidColor": "Send a color like `#A52F05`, or type `clear`.",
  "Commands.forms.menuInvalidImage": "Send a valid http(s) image URL, or type `clear`.",
  "Commands.forms.menuInvalidMax": "Send a number from 0 to 1000; 0 means unlimited.",
  "Commands.forms.menuInvalidRole": "Mention one or more roles, or type `clear`.",
  "Commands.forms.menuInvalidValue": "Please send a value.",
  "Commands.forms.menuMax": "Accepted submission limit",
  "Commands.forms.menuMaxHint": "Send a number from 0 to 1000; 0 means unlimited.",
  "Commands.forms.menuMessageHint": "Use {form}, {user}, and {reason} in message templates.",
  "Commands.forms.menuMessageResetHint": "Type `reset` to use the default message.",
  "Commands.forms.menuMessagesTitle": "Messages · {name}",
  "Commands.forms.menuMultiple": "Multiple submissions",
  "Commands.forms.menuName": "Name",
  "Commands.forms.menuNavHint": "Use ⏪ ⬅️ ➡️ ⏩ to browse pages and ❌ to close the editor.",
  "Commands.forms.menuNoChoices": "No choices set.",
  "Commands.forms.menuNoQuestions": "No questions yet. React with ➕ to add your first question.",
  "Commands.forms.menuNotReady": "Missing: {items}",
  "Commands.forms.menuOpenAction": "Open form",
  "Commands.forms.menuPage": "Page {page}/{total} · {section}",
  "Commands.forms.menuPanelChannel": "Panel channel",
  "Commands.forms.menuPickerFooter": "Page {page}/{total} · use the arrows to browse",
  "Commands.forms.menuPickerHint": "React with a number to open that form in the interactive editor.",
  "Commands.forms.menuPickerTitle": "Form Menu · Choose a form",
  "Commands.forms.menuPosition": "Position",
  "Commands.forms.menuPreview": "Preview panel",
  "Commands.forms.menuPreviewFooter": "React ↩️ to return to the editor.",
  "Commands.forms.menuPrompt": "Prompt",
  "Commands.forms.menuPublishAction": "Publish panel",
  "Commands.forms.menuPublishTitle": "Publish · {name}",
  "Commands.forms.menuQuestionBack": "Back to questions",
  "Commands.forms.menuQuestionChoicesAction": "Edit choices",
  "Commands.forms.menuQuestionDelete": "Delete question",
  "Commands.forms.menuQuestionDetailHint": "Edit this question with the reactions below. Use the arrows to browse questions.",
  "Commands.forms.menuQuestionDetailTitle": "Question {number}/{total}",
  "Commands.forms.menuQuestionFooter": "Question {page}/{total} · use the arrows to browse",
  "Commands.forms.menuQuestionMoveDown": "Move down",
  "Commands.forms.menuQuestionMoveUp": "Move up",
  "Commands.forms.menuQuestionPromptAction": "Edit prompt",
  "Commands.forms.menuQuestionPromptDesc": "Send the question prompt.",
  "Commands.forms.menuQuestionPromptTitle": "Question prompt",
  "Commands.forms.menuQuestionRequiredAction": "Toggle required",
  "Commands.forms.menuQuestionTypeAction": "Change type",
  "Commands.forms.menuQuestionTypeDesc": "Choose the type of question with a reaction.",
  "Commands.forms.menuQuestionTypeTitle": "Add a question",
  "Commands.forms.menuQuestionsHint": "React with a number to edit a question, or add a new one below.",
  "Commands.forms.menuQuestionsTitle": "Questions · {name}",
  "Commands.forms.menuReady": "Ready to publish.",
  "Commands.forms.menuRequiredLabel": "Required",
  "Commands.forms.menuRequiredRoles": "Required roles",
  "Commands.forms.menuReturn": "Back",
  "Commands.forms.menuReviewChannel": "Review channel (optional)",
  "Commands.forms.menuReviewerPing": "Reviewer pings",
  "Commands.forms.menuReviewerRoles": "Reviewer roles",
  "Commands.forms.menuRolesHint": "Mention roles, send role IDs, or type `clear`.",
  "Commands.forms.menuSaveFailed": "I couldn't save that change.",
  "Commands.forms.menuSaved": "Saved.",
  "Commands.forms.menuSectionAccess": "Access",
  "Commands.forms.menuSectionBasics": "Basics",
  "Commands.forms.menuSectionBehavior": "Behavior",
  "Commands.forms.menuSectionMessages": "Messages",
  "Commands.forms.menuSectionPublish": "Publish",
  "Commands.forms.menuSectionQuestions": "Questions ({page}/{total})",
  "Commands.forms.menuStatus": "Status",
  "Commands.forms.menuTimedOut": "Form Menu timed out. Run `{prefix}forms setup` to open it again.",
  "Commands.forms.menuTitle": "Form Menu · {name}",
  "Commands.forms.menuTooLong": "That value is too long.",
  "Commands.forms.menuType": "Type",
  "Commands.forms.menuTypeChoice": "Multiple choice",
  "Commands.forms.menuTypeParagraph": "Paragraph",
  "Commands.forms.menuTypeText": "Short text",
  "Commands.forms.messageReset": "Message template reset to the default.",
  "Commands.forms.messageSet": "Message template saved.",
  "Commands.forms.messageTooLong": "Message templates must be 1000 characters or fewer.",
  "Commands.forms.messageTypeError": "Message type must be `intro`, `confirmation`, `accept`, or `decline`.",
  "Commands.forms.multipleLabel": "Multiple Submissions",
  "Commands.forms.multipleSet": "Multiple submissions are now {value}.",
  "Commands.forms.nameRequired": "Please provide a form name.",
  "Commands.forms.noAnswer": "*No answer*",
  "Commands.forms.noDescription": "No description set.",
  "Commands.forms.noSubmissions": "No submissions found for that status.",
  "Commands.forms.notFound": "I couldn't find that form in this space.",
  "Commands.forms.notReviewerDM": "You are not a reviewer for this form.",
  "Commands.forms.notSet": "Not set",
  "Commands.forms.open": "Open",
  "Commands.forms.openRequired": "Open the form before publishing its panel.",
  "Commands.forms.opened": "Form opened. Use `forms panel` to publish the reaction panel.",
  "Commands.forms.optional": "optional",
  "Commands.forms.panelChannel": "Panel Channel",
  "Commands.forms.panelChannelCleared": "Form panel channel cleared.",
  "Commands.forms.panelChannelRequired": "Set a panel channel before opening the form.",
  "Commands.forms.panelChannelSet": "Form panel channel set to {channel}.",
  "Commands.forms.panelDescription": "React to this message to start the form. I'll ask the questions in DMs.",
  "Commands.forms.panelFooter": "{status} · React to begin",
  "Commands.forms.panelPublished": "Form panel published in {channel}.",
  "Commands.forms.panelSendFailed": "I couldn't publish the panel. Check my channel permissions.",
  "Commands.forms.pendingError": "You already have a pending submission for this form.",
  "Commands.forms.publishTitle": "Publish",
  "Commands.forms.question": "**Question {number}/{total}** · {required}\n{prompt}",
  "Commands.forms.questionAdded": "Question added. This form now has {count} question(s).",
  "Commands.forms.questionMoved": "Moved question {from} to position {to}.",
  "Commands.forms.questionPrompt": "Send the prompt for this {type} question now, or `cancel`.",
  "Commands.forms.questionPromptRequired": "Please provide a question prompt.",
  "Commands.forms.questionRemoved": "Removed question: **{prompt}**",
  "Commands.forms.questionTitle": "Question {number}/{total}",
  "Commands.forms.questionTypeError": "Question type must be `text`, `paragraph`, or `choice`.",
  "Commands.forms.questionTypePicker": "What kind of question should this be? React with a type.",
  "Commands.forms.questionsLabel": "Questions",
  "Commands.forms.questionsRequired": "Add at least one question before opening the form.",
  "Commands.forms.reason": "Reason",
  "Commands.forms.reasonCancelled": "Review reason cancelled.",
  "Commands.forms.reasonPrompt": "Please reply with the reason for declining submission `{id}` for **{form}**. Send `cancel` to abort.",
  "Commands.forms.reasonRequired": "Please provide a decline reason.",
  "Commands.forms.reasonSaved": "Submission declined and reason saved.",
  "Commands.forms.repostNoChannel": "This form has no review channel. Review the submission from the dashboard instead.",
  "Commands.forms.repostPending": "Only pending submissions can be reposted.",
  "Commands.forms.reposted": "Review message reposted in {channel}.",
  "Commands.forms.required": "required",
  "Commands.forms.requiredError": "This question is required. Please reply with an answer.",
  "Commands.forms.requiredRoleError": "You do not have a role required to use this form.",
  "Commands.forms.requiredRolesCleared": "Required roles cleared.",
  "Commands.forms.requiredRolesSet": "Added required role {role}.",
  "Commands.forms.reviewChannel": "Review channel (optional)",
  "Commands.forms.reviewChannelCleared": "Form review channel cleared.",
  "Commands.forms.reviewChannelDashboard": "Not set (review on the dashboard)",
  "Commands.forms.reviewChannelEncrypted": "That room is end-to-end encrypted, so I can't post review messages there. Turn off encryption for the room or choose a different review channel.",
  "Commands.forms.reviewChannelMissing": "I can't access that review channel. Check that it still exists and that I can send messages there.",
  "Commands.forms.reviewChannelSet": "Form review channel set to {channel}.",
  "Commands.forms.reviewChannelUnsupported": "That review channel can't hold messages. Choose a text room.",
  "Commands.forms.reviewPostFailed": "Your response was saved, but I couldn't post it to the review channel. The review team can still see it on the dashboard.",
  "Commands.forms.reviewFooter": "✅ Accept   ❌ Decline",
  "Commands.forms.reviewHint": "Review messages use ✅/❌. Declining asks the reviewer for a reason, and all review state is saved.",
  "Commands.forms.reviewPageFooter": "Page {page}/{total} · use the arrows to browse",
  "Commands.forms.reviewRequired": "Set a review channel before opening the form.",
  "Commands.forms.reviewResolvedFooter": "Review complete",
  "Commands.forms.reviewSection": "Review",
  "Commands.forms.reviewTitle": "Submission - {form}",
  "Commands.forms.reviewedAt": "Reviewed at",
  "Commands.forms.reviewedBy": "Reviewed by",
  "Commands.forms.reviewerOnly": "You need a reviewer role or **Manage Guild** to review submissions.",
  "Commands.forms.reviewerPingSet": "Reviewer pings are now {value}.",
  "Commands.forms.reviewersCleared": "Reviewer roles cleared.",
  "Commands.forms.reviewersLabel": "Reviewer Roles",
  "Commands.forms.reviewersSet": "Added reviewer role {role}.",
  "Commands.forms.setupCancelled": "Setup cancelled.",
  "Commands.forms.setupGuide": "Use `{prefix}forms question add` to add questions, `{prefix}forms channel` for the panel channel, `{prefix}forms open`, then `{prefix}forms panel`. A review channel is optional; you can also review submissions on the dashboard.",
  "Commands.forms.setupPickerTitle": "Choose a form to set up",
  "Commands.forms.setupTitle": "Setup",
  "Commands.forms.statusLabel": "Status",
  "Commands.forms.submissionId": "Submission",
  "Commands.forms.submissionNotFound": "I couldn't find that submission.",
  "Commands.forms.submissionSent": "Your submission has been sent to the review team.",
  "Commands.forms.submissionsTitle": "Submissions - {form}",
  "Commands.forms.submitted": "Submitted",
  "Commands.forms.submittedLabel": "Submitted",
  "Commands.forms.textHint": "Reply with your answer. Type `cancel` to stop.",
  "Commands.forms.textQuestion": "Text response",
  "Commands.forms.tooManyChoices": "A choice question can have at most {max} options.",
  "Commands.forms.tooManyForms": "This space already has the maximum of {max} forms.",
  "Commands.forms.tooManyQuestions": "A form can have at most {max} questions.",
  "Commands.forms.unlimited": "Unlimited",
  "Commands.forms.validationError": "That answer doesn't meet the requirements. Use between {min} and {max} characters.",
  "Commands.forms.webAccessLabel": "Hosted form access",
  "Commands.forms.webAccessSet": "Hosted form access is now **{value}**.",
  "Commands.forms.webAccessUsage": "Usage: `{prefix}forms access <form> members|anyone`",
  "Commands.forms.webAnyoneLabel": "Anyone with the link",
  "Commands.forms.webChangesDisabled": "This response can no longer be edited or deleted.",
  "Commands.forms.webCooldown": "You can respond to this form again {time}.",
  "Commands.forms.webDisabled": "This form is not available on the web right now.",
  "Commands.forms.webFormLabel": "Hosted form page",
  "Commands.forms.webFormSet": "Hosted form page is now **{value}**.\n{url}",
  "Commands.forms.webInProgress": "You already have a submission in progress. Finish it in your DMs from the bot first.",
  "Commands.forms.webLinkLabel": "Form link",
  "Commands.forms.webLoginRequired": "Sign in with Fluxer to respond to this form.",
  "Commands.forms.webMembersLabel": "Members of this space",
  "Commands.forms.webMembersOnly": "Only members of this space can respond to this form.",
  "Commands.forms.webPanelLink": "Respond on the web",
  "Commands.forms.webSubmissionLocked": "This response can no longer be changed.",
  "Commands.forms.webSubmissionMissing": "That response could not be found.",
  "Commands.forms.webUnavailable": "This form cannot accept responses right now.",
  "Commands.forms.webValidation": "Question {number} needs a valid answer. Check the form and try again.",
  "Commands.forms.withdrawClosed": "That submission can no longer be withdrawn.",
  "Commands.forms.withdrawOwn": "You can only withdraw your own submission.",
  "Commands.forms.withdrawn": "Submission withdrawn and its review message removed.",
  "Commands.forms.withdrawnDM": "Your submission for **{form}** was withdrawn.",
};
function __text(key, vars = {}) {
  return applyVars(MESSAGES[key] ?? key, vars);
}
const {getMemberHasAnyRole} = { ...(__req2.default ?? {}), ...__req2 };

const CHOICE_EMOJIS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];
const REVIEW_QUESTIONS_PER_PAGE = 10;
const REVIEW_NAV_EMOJIS = ["⏪", "⬅️", "➡️", "⏩"];
const WEB_FORM_ACCESS = ["members", "anyone"];
const STARTING_FORMS = new Set();

function webFormAccess(form) {
  return WEB_FORM_ACCESS.includes(form?.webFormAccess) ? form.webFormAccess : "members";
}

function webFormUrl(form) {
  const base = (process.env.WEBSITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}/forms/${form.guildId}/${form._id}`;
}

function formT(client, db, key, vars) {
  return __text(`Commands.forms.${key}`, vars);
}

function isAdmin(member, client) {
  return member?.permissions?.has?.(PermissionFlagsBits.ManageSpace) === true ||
    client.config.owners.includes(member?.id);
}

function isReviewer(member, form, client) {
  if (isAdmin(member, client)) return true;
  const roleIds = Array.isArray(form?.reviewerRoleIds) ? form.reviewerRoleIds : [];
  if (!roleIds.length) return false;
  return getMemberHasAnyRole(member, roleIds);
}

async function getGuildDb(client, form) {
  return (await client.database.getGuild(form.guildId, false, true).catch(() => null)) || {
    theme: "#A52F05",
  };
}

async function getReviewChannelState(client, form) {
  if (!form?.reviewChannelId) return { channel: null, problem: null };
  const channel = await getRoom(client, form.reviewChannelId).catch(() => null);
  if (!channel) return { channel: null, problem: "reviewChannelMissing" };
  if (channel.isEncrypted?.()) return { channel, problem: "reviewChannelEncrypted" };
  if (typeof channel.isSendable === "function" && !channel.isSendable()) {
    return { channel, problem: "reviewChannelUnsupported" };
  }
  return { channel, problem: null };
}

async function resolveForm(guildId, input) {
  if (!input) return null;
  const forms = await Forms.find({ guildId }).catch(() => []);
  const value = String(input).toLowerCase();
  return forms.find((form) =>
    String(form._id) === String(input) || String(form.name).toLowerCase() === value
  ) || null;
}

async function getMember(client, guildId, userId) {
  let guild = client.spaces.resolve?.(guildId) ?? null;
  if (!guild && typeof client.spaces?.fetch === "function") {
    guild = await client.spaces.fetch(guildId).catch(() => null);
  }
  if (!guild) return null;
  return guild.members.resolve?.(userId) ??
    await guild.members.fetch(userId).catch(() => null);
}

async function sendDM(client, userId, payload, user = null) {
  try {
    let target = user ?? client.users.resolve?.(userId);
    if (!target && typeof client.users?.fetch === "function") {
      target = await client.users.fetch(userId).catch(() => null);
    }
    const dm = await target?.createPM?.();
    if (!dm) return null;
    return await dm.send(payload);
  } catch {
    return null;
  }
}

function applyFormTemplate(text, data) {
  return String(text).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(data, key) ? String(data[key]) : match
  );
}

function buildPanelEmbed(client, db, form) {
  const baseText = form.description || formT(client, db, "panelDescription");
  const description = form.webFormEnabled
    ? `${baseText}\n\n[${formT(client, db, "webPanelLink")}](${webFormUrl(form)})`.slice(0, 4096)
    : baseText.slice(0, 4096);
  const embed = new EmbedBuilder()
    .setColor(form.color || db.theme)
    .setTitle(form.name)
    .setDescription(description)
    .setFooter({
      text: formT(client, db, "panelFooter", {
        status: form.status === "open"
          ? formT(client, db, "open")
          : form.status === "closed"
            ? formT(client, db, "closedStatus")
            : formT(client, db, "menuDraftStatus"),
      }),
    });

  if (form.questions?.length) {
    embed.addFields({
      name: formT(client, db, "questionsLabel"),
      value: String(form.questions.length),
      inline: true,
    });
  }

  if (isHttpUrl(form.imageUrl)) embed.setImage(form.imageUrl);
  return embed;
}

function isHttpUrl(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function answerFor(submission, questionId) {
  return submission.answers?.find((answer) => answer.questionId === questionId)?.value ?? "";
}

function reviewPageCount(form) {
  return Math.max(1, Math.ceil((form.questions?.length ?? 0) / REVIEW_QUESTIONS_PER_PAGE));
}

function reviewPageIndex(form, submission, requestedPage = null) {
  const totalPages = reviewPageCount(form);
  const value = Number(requestedPage ?? submission?.reviewPage ?? 0);
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(0, Math.trunc(value)), totalPages - 1);
}

function buildReviewEmbed(client, db, form, submission, requestedPage = null) {
  const applicant = form.anonymous
    ? formT(client, db, "anonymousApplicant")
    : `<@${submission.userId}>`;
  const resolved = submission.status === "accepted" || submission.status === "declined";
  const statusText = submission.status === "accepted"
    ? formT(client, db, "acceptedStatus")
    : formT(client, db, "declinedStatus");
  const totalPages = reviewPageCount(form);
  const pageIndex = reviewPageIndex(form, submission, requestedPage);
  const summary = [
    `${formT(client, db, "applicant")}: ${applicant}`,
    `${formT(client, db, "submissionId")}: \`${submission._id}\``,
    `${formT(client, db, "submittedLabel")}: <t:${Math.floor((submission.submittedAt || Date.now()) / 1000)}:f>`,
  ];

  if (resolved) {
    summary.push(`${formT(client, db, "statusLabel")}: **${statusText}**`);
    if (submission.reviewerId) {
      summary.push(`${formT(client, db, "reviewedBy")}: <@${submission.reviewerId}>`);
    }
    if (submission.reviewedAt) {
      summary.push(`${formT(client, db, "reviewedAt")}: <t:${Math.floor(submission.reviewedAt / 1000)}:f>`);
    }
  }

  let footer = resolved
    ? formT(client, db, "reviewResolvedFooter")
    : formT(client, db, "reviewFooter");
  if (totalPages > 1) {
    footer += ` · ${formT(client, db, "reviewPageFooter", {
      page: pageIndex + 1,
      total: totalPages,
    })}`;
  }

  const embed = new EmbedBuilder()
    .setColor(resolved
      ? submission.status === "accepted" ? "#57F287" : "#ED4245"
      : form.color || db.theme)
    .setTitle(formT(client, db, "reviewTitle", { form: form.name }))
    .setDescription(summary.join("\n"))
    .setFooter({ text: footer.slice(0, 2048) });

  const start = pageIndex * REVIEW_QUESTIONS_PER_PAGE;
  for (const question of (form.questions ?? []).slice(start, start + REVIEW_QUESTIONS_PER_PAGE)) {
    const value = answerFor(submission, question.id) || formT(client, db, "noAnswer");
    embed.addFields({
      name: question.prompt.slice(0, 256),
      value: String(value).slice(0, 1024),
      inline: false,
    });
  }

  if (submission.reason) {
    embed.addFields({
      name: formT(client, db, "reason"),
      value: String(submission.reason).slice(0, 1024),
      inline: false,
    });
  }

  return embed;
}

async function addReviewReactions(client, form, message) {
  if (!message) return;
  if (reviewPageCount(form) > 1) {
    for (const emoji of REVIEW_NAV_EMOJIS) {
      await message.react(emoji).catch(() => {});
    }
  }
  await message.react(client.config.emojis.check).catch(() => {});
  await message.react(client.config.emojis.cross).catch(() => {});
}

function questionPrompt(client, db, form, question, index) {
  const number = index + 1;
  const total = form.questions.length;
  const required = question.required === false
    ? formT(client, db, "optional")
    : formT(client, db, "required");
  return formT(client, db, "question", {
    number,
    total,
    prompt: question.prompt,
    required,
  });
}

async function sendQuestion(client, form, submission, dm) {
  if (!dm) return null;
  const index = submission.currentQuestionIndex ?? 0;
  const question = form.questions?.[index];
  if (!question) return finalizeSubmission(client, form, submission, dm);

  const db = await getGuildDb(client, form);
  let sent;

  if (question.type === "choice" && question.choices?.length) {
    const lines = question.choices.slice(0, CHOICE_EMOJIS.length).map((choice, choiceIndex) =>
      `${CHOICE_EMOJIS[choiceIndex]} ${choice.label}`
    );
    sent = await dm.send({
      embeds: [
        new EmbedBuilder()
          .setColor(form.color || db.theme)
          .setTitle(formT(client, db, "questionTitle", { number: index + 1, total: form.questions.length }))
          .setDescription(
            `${questionPrompt(client, db, form, question, index)}\n\n${lines.join("\n")}\n\n${formT(client, db, "choiceHint")}`
          ),
      ],
    }).catch(() => null);

    if (sent) {
      for (let choiceIndex = 0; choiceIndex < Math.min(question.choices.length, CHOICE_EMOJIS.length); choiceIndex++) {
        await sent.react(question.choices[choiceIndex].emoji || CHOICE_EMOJIS[choiceIndex]).catch(() => {});
      }
    }
  } else {
    sent = await dm.send({
      content: `${questionPrompt(client, db, form, question, index)}\n\n${formT(client, db, "textHint")}`,    }).catch(() => null);
  }

  submission.promptMessageId = sent?.id ?? null;
  submission.updatedAt = Date.now();
  await submission.save().catch(() => {});
  return sent;
}

async function finalizeSubmission(client, form, submission, dm) {
  const db = await getGuildDb(client, form);
  submission.status = "pending";
  submission.submittedAt = Date.now();
  submission.updatedAt = Date.now();
  submission.currentQuestionIndex = form.questions?.length ?? 0;
  submission.promptMessageId = null;
  submission.reviewPage = 0;
  await submission.save().catch(() => {});

  const reviewState = await getReviewChannelState(client, form);
  const confirmation = reviewState.problem
    ? formT(client, db, "reviewPostFailed")
    : form.confirmationMessage
      ? applyFormTemplate(form.confirmationMessage, {
          form: form.name,
          user: `<@${submission.userId}>`,
        })
      : formT(client, db, "submissionSent");

  await dm?.send({
    content: confirmation,  }).catch(() => {});

  if (reviewState.problem || !reviewState.channel) return submission;
  const reviewChannel = reviewState.channel;

  const reviewMessage = await reviewChannel.send({
    content: form.reviewerPing && form.reviewerRoleIds?.length
      ? form.reviewerRoleIds.map((id) => `<@&${id}>`).join(" ")
      : undefined,
    embeds: [buildReviewEmbed(client, db, form, submission, 0)],  }).catch(() => null);

  if (!reviewMessage) return submission;

  submission.reviewChannelId = reviewChannel.id;
  submission.reviewMessageId = reviewMessage.id;
  submission.reviewState = "none";
  submission.updatedAt = Date.now();
  await submission.save().catch(() => {});

  await addReviewReactions(client, form, reviewMessage);
  return submission;
}

async function startForm(client, form, user, member) {
  const key = `${form._id}:${user?.id}`;
  if (STARTING_FORMS.has(key)) return { ok: false, message: "" };
  STARTING_FORMS.add(key);
  try {
  const db = await getGuildDb(client, form);
  if (form.status !== "open") {
    return { ok: false, message: formT(client, db, "closedError") };
  }
  if (!getMemberHasAnyRole(member, form.requiredRoleIds)) {
    return { ok: false, message: formT(client, db, "requiredRoleError") };
  }
  const reviewState = await getReviewChannelState(client, form);
  if (reviewState.problem) {
    return { ok: false, message: formT(client, db, reviewState.problem) };
  }

  const existing = await FormSubmissions.findOne({
    formId: String(form._id),
    userId: user.id,
    status: { $in: ["in_progress", "pending"] },
  }).catch(() => null);

  if (existing?.status === "in_progress") {
    const dm = await user.createPM().catch(() => null);
    if (dm) await sendQuestion(client, form, existing, dm);
    return { ok: true, resumed: true, submission: existing };
  }
  if (existing?.status === "pending" && !form.allowMultiple) {
    return { ok: false, message: formT(client, db, "pendingError") };
  }

  if (form.maxSubmissions > 0) {
    const accepted = await FormSubmissions.countDocuments({
      formId: String(form._id),
      userId: user.id,
      status: "accepted",
    }).catch(() => 0);
    if (accepted >= form.maxSubmissions) {
      return { ok: false, message: formT(client, db, "maxSubmissionsError", { max: form.maxSubmissions }) };
    }
  }

  const latest = await FormSubmissions.findOne({
    formId: String(form._id),
    userId: user.id,
    submittedAt: { $ne: null },
  }).sort({ submittedAt: -1 }).catch(() => null);

  if (latest?.submittedAt && Date.now() - latest.submittedAt < (form.cooldownMs ?? 0)) {
    const remaining = Math.ceil((form.cooldownMs - (Date.now() - latest.submittedAt)) / 1000);
    return { ok: false, message: formT(client, db, "cooldownError", { time: `<t:${Math.floor((Date.now() + remaining * 1000) / 1000)}:R>` }) };
  }

  const dm = await user.createPM().catch(() => null);
  if (!dm) return { ok: false, message: formT(client, db, "dmError") };

  const submission = await FormSubmissions.create({
    formId: String(form._id),
    guildId: form.guildId,
    userId: user.id,
    status: "in_progress",
    dmChannelId: dm.id ?? null,
    currentQuestionIndex: 0,
    answers: [],
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });

  await dm.send({
    content: form.introMessage
      ? applyFormTemplate(form.introMessage, { form: form.name, user: `<@${user.id}>` })
      : formT(client, db, "intro", { form: form.name, count: form.questions?.length ?? 0 }),  }).catch(() => {});

  await sendQuestion(client, form, submission, dm);
  return { ok: true, submission };
  } finally {
    STARTING_FORMS.delete(key);
  }
}

function validateAnswer(question, value) {
  const text = String(value ?? "");
  if (!text.trim()) return question.required === false;
  if (text.length < (question.minLength ?? 0)) return false;
  if (text.length > (question.maxLength ?? 1000)) return false;
  return true;
}

async function webFormAccessState(client, form, userId) {
  const access = webFormAccess(form);
  const member = userId ? await getMember(client, form.guildId, userId) : null;

  let reason = null;
  if (form.webFormEnabled !== true) reason = "disabled";
  else if (form.status !== "open") reason = "closed";
  else if (!userId) reason = "login";
  else if (access === "members" && !member) reason = "members";
  else if (access === "members" && !getMemberHasAnyRole(member, form.requiredRoleIds)) reason = "roles";
  return { access, member: !!member, reason, canSubmit: reason === null };
}

async function webFormGuild(client, guildId) {
  let guild = client.spaces.resolve?.(guildId) ?? null;
  if (!guild && typeof client.spaces?.fetch === "function") {
    guild = await client.spaces.fetch(guildId).catch(() => null);
  }
  if (guild) {
    return {
      id: String(guild.id ?? guildId),
      name: guild.name ?? null,
      icon: guild.icon ?? null,
    };
  }

  let stored = null;
  if (typeof client.database?.getGuild === "function") {
    stored = await client.database.getGuild(guildId, false).catch(() => null);
  }
  return {
    id: String(guildId),
    name: stored?.name ?? null,
    icon: stored?.icon ?? null,
  };
}

async function getWebForm(client, form, userId = null) {
  const state = await webFormAccessState(client, form, userId);
  const guild = await webFormGuild(client, form.guildId);
  const allowApplicantChanges = form.allowApplicantChanges === true;
  const pendingSubmission = userId
    ? await FormSubmissions.findOne({
        formId: String(form._id),
        userId,
        status: "pending",
      }).sort({ submittedAt: -1 }).catch(() => null)
    : null;
  const resolvedSubmission = !pendingSubmission && userId
    ? await FormSubmissions.findOne({
        formId: String(form._id),
        userId,
        status: { $in: ["accepted", "declined"] },
      }).sort({ submittedAt: -1 }).catch(() => null)
    : null;
  const submission = pendingSubmission ?? resolvedSubmission;
  const resolved = resolvedSubmission !== null;
  const maxSubmissions = Number(form.maxSubmissions) || 0;
  const acceptedCount = resolved && maxSubmissions > 0
    ? await FormSubmissions.countDocuments({
        formId: String(form._id),
        userId,
        status: "accepted",
      }).catch(() => 0)
    : 0;
  const limitReached = resolved && maxSubmissions > 0 && acceptedCount >= maxSubmissions;
  const cooldownMs = Math.max(0, Number(form.cooldownMs) || 0);
  const resubmitAt = resolved && submission?.submittedAt && cooldownMs > 0
    ? submission.submittedAt + cooldownMs
    : null;

  return {
    form: {
      id: String(form._id),
      guildId: String(form.guildId),
      name: form.name ?? null,
      description: form.description ?? null,
      status: form.status ?? null,
      color: form.color ?? null,
      imageUrl: form.imageUrl ?? null,
      anonymous: form.anonymous === true,
      webFormEnabled: form.webFormEnabled === true,
      webFormAccess: state.access,
      allowMultiple: form.allowMultiple === true,
      allowApplicantChanges,
      questions: form.webFormEnabled === true
        ? (form.questions ?? []).map((question) => ({
            id: question.id,
            type: question.type,
            prompt: question.prompt,
            required: question.required !== false,
            minLength: question.minLength ?? 0,
            maxLength: question.maxLength ?? 1000,
            choices: (question.choices ?? []).map((choice) => ({
              label: choice.label,
              emoji: choice.emoji ?? null,
            })),
          }))
        : [],
      confirmationMessage: form.webFormEnabled === true ? form.confirmationMessage ?? null : null,
    },
    guild,
    viewer: { userId: userId ?? null, member: state.member },
    submission: submission
      ? {
          id: String(submission._id),
          status: submission.status ?? null,
          answers: (submission.answers ?? []).map((answer) => ({
            questionId: answer.questionId,
            value: answer.value ?? "",
          })),
          submittedAt: submission.submittedAt ?? null,
          resubmitAllowed: resolved && state.canSubmit && !limitReached,
          resubmitAt,
          limitReached,
        }
      : null,
    canSubmit: state.canSubmit,
    reason: state.reason,
  };
}

function validateWebAnswers(form, raw) {
  if (!Array.isArray(raw)) {
    return { error: "answers", questionId: form.questions?.[0]?.id ?? null };
  }

  const values = new Map();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const id = String(entry.questionId ?? "");
    if (!id) continue;
    values.set(id, String(entry.value ?? ""));
  }

  const answers = [];
  for (const question of form.questions ?? []) {
    const value = (values.get(question.id) ?? "").trim();
    if (!value) {
      if (question.required !== false) {
        return { error: "required", questionId: question.id };
      }
      answers.push({ questionId: question.id, value: "" });
      continue;
    }
    if (value.length < (question.minLength ?? 0)) {
      return { error: "minLength", questionId: question.id };
    }
    if (value.length > (question.maxLength ?? 1000)) {
      return { error: "maxLength", questionId: question.id };
    }
    if (
      question.type === "choice" &&
      value &&
      !(question.choices ?? []).some((choice) => choice.label === value)
    ) {
      return { error: "choice", questionId: question.id };
    }
    answers.push({ questionId: question.id, value });
  }

  return { answers };
}

async function webFormFailure(client, form, code, extra = {}) {
  const db = await getGuildDb(client, form);
  const key = {
    disabled: "webDisabled",
    closed: "closedError",
    login: "webLoginRequired",
    members: "webMembersOnly",
    roles: "requiredRoleError",
    pending: "pendingError",
    cooldown: "webCooldown",
    maxSubmissions: "maxSubmissionsError",
    inProgress: "webInProgress",
    validation: "webValidation",
    reviewChannelMissing: "reviewChannelMissing",
    reviewChannelEncrypted: "reviewChannelEncrypted",
    reviewChannelUnsupported: "reviewChannelUnsupported",
    changesDisabled: "webChangesDisabled",
    missingSubmission: "webSubmissionMissing",
    lockedSubmission: "webSubmissionLocked",
  }[code] || "webUnavailable";

  const vars = {};
  if (code === "cooldown" && extra.retryAt) {
    vars.time = `<t:${Math.floor(extra.retryAt / 1000)}:R>`;
  }
  if (code === "maxSubmissions") vars.max = form.maxSubmissions ?? 0;
  if (code === "validation" && extra.detail?.questionId) {
    const index = (form.questions ?? []).findIndex(
      (question) => question.id === extra.detail.questionId
    );
    vars.number = index >= 0 ? index + 1 : 1;
  }

  return {
    ok: false,
    code,
    message: formT(client, db, key, vars),
    questionId: extra.detail?.questionId ?? null,
  };
}

async function submitWebForm(client, form, userId, rawAnswers) {
  const state = await webFormAccessState(client, form, userId);
  if (!state.canSubmit) return webFormFailure(client, form, state.reason);

  const reviewState = await getReviewChannelState(client, form);
  if (reviewState.problem) return webFormFailure(client, form, reviewState.problem);

  const validated = validateWebAnswers(form, rawAnswers);
  if (validated.error) {
    return webFormFailure(client, form, "validation", { detail: validated });
  }

  const existing = await FormSubmissions.findOne({
    formId: String(form._id),
    userId,
    status: { $in: ["in_progress", "pending"] },
  }).catch(() => null);
  if (existing?.status === "in_progress") {
    return webFormFailure(client, form, "inProgress");
  }
  if (existing?.status === "pending" && !form.allowMultiple) {
    return webFormFailure(client, form, "pending");
  }

  if (form.maxSubmissions > 0) {
    const accepted = await FormSubmissions.countDocuments({
      formId: String(form._id),
      userId,
      status: "accepted",
    }).catch(() => 0);
    if (accepted >= form.maxSubmissions) {
      return webFormFailure(client, form, "maxSubmissions");
    }
  }

  const latest = await FormSubmissions.findOne({
    formId: String(form._id),
    userId,
    submittedAt: { $ne: null },
  }).sort({ submittedAt: -1 }).catch(() => null);
  if (latest?.submittedAt && Date.now() - latest.submittedAt < (form.cooldownMs ?? 0)) {
    return webFormFailure(client, form, "cooldown", {
      retryAt: latest.submittedAt + (form.cooldownMs ?? 0),
    });
  }

  const submission = await FormSubmissions.create({
    formId: String(form._id),
    guildId: form.guildId,
    userId,
    status: "pending",
    answers: validated.answers,
    currentQuestionIndex: form.questions?.length ?? 0,
    submittedAt: Date.now(),
    reviewPage: 0,
  });

  const db = await getGuildDb(client, form);

  if (reviewState.channel) {
    const channel = reviewState.channel;
    const review = await channel.send({
        content: form.reviewerPing && form.reviewerRoleIds?.length
          ? form.reviewerRoleIds.map((id) => `<@&${id}>`).join(" ")
          : undefined,
        embeds: [buildReviewEmbed(client, db, form, submission, 0)],      }).catch(() => null);

      if (review) {
        submission.reviewChannelId = channel.id;
        submission.reviewMessageId = review.id;
        submission.reviewState = "none";
        submission.updatedAt = Date.now();
        await submission.save().catch(() => {});
        await addReviewReactions(client, form, review);
    }
  }

  return { ok: true, submission };
}

async function updateWebSubmission(client, form, userId, submissionId, rawAnswers) {
  if (form.allowApplicantChanges !== true) {
    return webFormFailure(client, form, "changesDisabled");
  }

  const state = await webFormAccessState(client, form, userId);
  if (!state.canSubmit) return webFormFailure(client, form, state.reason);

  const submission = await FormSubmissions.findOne({
    _id: submissionId,
    formId: String(form._id),
    guildId: String(form.guildId),
    userId,
  }).catch(() => null);
  if (!submission) return webFormFailure(client, form, "missingSubmission");
  if (submission.status !== "pending") {
    return webFormFailure(client, form, "lockedSubmission");
  }

  const validated = validateWebAnswers(form, rawAnswers);
  if (validated.error) {
    return webFormFailure(client, form, "validation", { detail: validated });
  }

  submission.answers = validated.answers;
  submission.updatedAt = Date.now();
  await submission.save().catch(() => {});

  if (submission.reviewMessageId && submission.reviewChannelId) {
    const db = await getGuildDb(client, form);
    const channel = await getRoom(client, submission.reviewChannelId).catch(() => null);
    const reviewMessage = await channel?.messages?.fetch?.(submission.reviewMessageId).catch(() => null);
    if (reviewMessage) {
      await reviewMessage.edit({
        embeds: [buildReviewEmbed(client, db, form, submission)],
      }).catch(() => {});
    }
  }

  return { ok: true, submission };
}

async function deleteWebSubmission(client, form, userId, submissionId) {
  if (form.allowApplicantChanges !== true) {
    return webFormFailure(client, form, "changesDisabled");
  }

  const state = await webFormAccessState(client, form, userId);
  if (!state.canSubmit) return webFormFailure(client, form, state.reason);

  const submission = await FormSubmissions.findOne({
    _id: submissionId,
    formId: String(form._id),
    guildId: String(form.guildId),
    userId,
  }).catch(() => null);
  if (!submission) return webFormFailure(client, form, "missingSubmission");
  if (submission.status !== "pending") {
    return webFormFailure(client, form, "lockedSubmission");
  }

  if (submission.reviewMessageId && submission.reviewChannelId) {
    try {
      const channel = await getRoom(client, submission.reviewChannelId);
      const message = await channel?.messages?.fetch?.(submission.reviewMessageId);
      await message?.delete?.();
    } catch {}
  }

  await FormSubmissions.deleteOne({ _id: submission._id });
  return { ok: true };
}

async function recordAnswer(client, form, submission, question, value, dm) {
  submission.answers = [
    ...(submission.answers ?? []).filter((answer) => answer.questionId !== question.id),
    { questionId: question.id, value: String(value ?? "") },
  ];
  submission.currentQuestionIndex = (submission.currentQuestionIndex ?? 0) + 1;
  submission.updatedAt = Date.now();
  await submission.save().catch(() => {});
  if (submission.currentQuestionIndex >= (form.questions?.length ?? 0)) {
    return finalizeSubmission(client, form, submission, dm);
  }
  return sendQuestion(client, form, submission, dm);
}

async function cancelSubmission(client, db, dm, submission) {
  submission.status = "withdrawn";
  submission.updatedAt = Date.now();
  await submission.save().catch(() => {});
  await dm?.send({ content: formT(client, db, "cancelled") }).catch(() => {});
}

async function finalizeReview(client, form, submission, status, reviewerId, reason = null) {
  const db = await getGuildDb(client, form);
  submission.status = status;
  submission.reviewerId = reviewerId;
  submission.reviewState = "done";
  submission.reason = reason;
  submission.reviewedAt = Date.now();
  submission.updatedAt = Date.now();
  await submission.save().catch(() => {});

  if (submission.reviewMessageId && submission.reviewChannelId) {
    const channel = await getRoom(client, submission.reviewChannelId).catch(() => null);
    const reviewMessage = await channel?.messages?.fetch?.(submission.reviewMessageId).catch(() => null);
    if (reviewMessage) {
      await reviewMessage.edit({
        embeds: [buildReviewEmbed(client, db, form, submission)],
      }).catch(() => {});
      await clearReactions(reviewMessage).catch(() => {});
    }
  }

  const applicantMessage = status === "accepted"
    ? form.acceptMessage || formT(client, db, "acceptedDM")
    : form.declineMessage || formT(client, db, "declinedDM");

  if (form.dmApplicant !== false) {
    await sendDM(client, submission.userId, {
      content: applyFormTemplate(applicantMessage, {
        form: form.name,
        reason: reason ?? "",
        user: `<@${submission.userId}>`,
      }).slice(0, 2000),    });
  }

  return submission;
}

async function handleFormDM(client, message) {
  const content = String(message.content ?? "").trim();
  const userId = message.author.id;
  const lower = content.toLowerCase();

  const awaiting = await FormSubmissions.findOne({
    reviewerId: userId,
    reviewState: "awaiting_reason",
    status: "pending",
  }).sort({ updatedAt: -1 }).catch(() => null);

  if (awaiting) {
    const form = await Forms.findById(awaiting.formId).catch(() => null);
    if (!form) return false;
    const db = await getGuildDb(client, form);
    if (lower === "cancel") {
      awaiting.reviewState = "none";
      awaiting.reviewerId = null;
      awaiting.updatedAt = Date.now();
      await awaiting.save().catch(() => {});
      await message.room.send({ content: formT(client, db, "reasonCancelled") }).catch(() => {});
      return true;
    }
    await finalizeReview(client, form, awaiting, "declined", userId, content.slice(0, 1000));
    await message.room.send({ content: formT(client, db, "reasonSaved") }).catch(() => {});
    return true;
  }

  const submission = await FormSubmissions.findOne({
    userId,
    dmChannelId: message.roomId,
    status: "in_progress",
  }).sort({ updatedAt: -1 }).catch(() => null);
  if (!submission) return false;

  const form = await Forms.findById(submission.formId).catch(() => null);
  if (!form) return false;
  const db = await getGuildDb(client, form);
  const dm = message.room;

  if (lower === "cancel" || lower === "withdraw") {
    await cancelSubmission(client, db, dm, submission);
    return true;
  }

  const index = submission.currentQuestionIndex ?? 0;
  const question = form.questions?.[index];
  if (!question) {
    await finalizeSubmission(client, form, submission, dm);
    return true;
  }

  if (lower === "back") {
    if (index <= 0) {
      await dm.send({ content: formT(client, db, "backError") }).catch(() => {});
      return true;
    }
    submission.currentQuestionIndex = index - 1;
    submission.updatedAt = Date.now();
    await submission.save().catch(() => {});
    await sendQuestion(client, form, submission, dm);
    return true;
  }

  if (lower === "skip") {
    if (question.required) {
      await dm.send({ content: formT(client, db, "requiredError") }).catch(() => {});
      return true;
    }
    await recordAnswer(client, form, submission, question, "", dm);
    return true;
  }

  if (question.type === "choice") {
    const choiceIndex = Number.parseInt(content, 10) - 1;
    if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex >= question.choices.length) {
      await dm.send({ content: formT(client, db, "choiceError") }).catch(() => {});
      return true;
    }
    await recordAnswer(client, form, submission, question, question.choices[choiceIndex].label, dm);
    return true;
  }

  if (!validateAnswer(question, content)) {
    await dm.send({
      content: formT(client, db, "validationError", {
        min: question.minLength ?? 0,
        max: question.maxLength ?? 1000,
      }),
    }).catch(() => {});
    return true;
  }

  await recordAnswer(client, form, submission, question, content, dm);
  return true;
}

async function handleChoiceReaction(client, reaction, userId, reactionMsg) {
  const submission = await FormSubmissions.findOne({
    promptMessageId: reaction.message?.id,
    status: "in_progress",
  }).catch(() => null);
  if (!submission || submission.userId !== userId) return false;

  const form = await Forms.findById(submission.formId).catch(() => null);
  if (!form) return false;
  const question = form.questions?.[submission.currentQuestionIndex ?? 0];
  if (!question || question.type !== "choice") return false;

  const key = reaction.emoji?.id
    ? reactionKey(`${reaction.emoji.name}:${reaction.emoji.id}`)
    : reactionKey(reaction.emoji?.name);

  const choiceIndex = question.choices.findIndex((choice, index) =>
    reactionKey(choice.emoji || CHOICE_EMOJIS[index]) === key
  );
  if (choiceIndex === -1) return true;

  const dm = reactionMsg?.room ?? null;
  await recordAnswer(
    client,
    form,
    submission,
    question,
    question.choices[choiceIndex].label,
    dm
  );
  return true;
}

async function handleReviewReaction(client, reaction, userId, reactionMsg) {
  const submission = await FormSubmissions.findOne({
    reviewMessageId: reaction.message?.id,
    status: "pending",
  }).catch(() => null);
  if (!submission) return false;

  const form = await Forms.findById(submission.formId).catch(() => null);
  if (!form) return true;

  const member = reaction.message?.member ?? await getMember(client, form.guildId, userId);
  if (!isReviewer(member, form, client)) {
    const db = await getGuildDb(client, form);
    await sendDM(client, userId, { content: formT(client, db, "notReviewerDM") }).catch(() => {});
    return true;
  }

  const emojiName = reaction.emoji?.name;
  if (REVIEW_NAV_EMOJIS.includes(emojiName)) {
    const totalPages = reviewPageCount(form);
    if (totalPages <= 1) return true;
    const currentPage = reviewPageIndex(form, submission);
    const nextPage = emojiName === "⏪"
      ? 0
      : emojiName === "⏩"
        ? totalPages - 1
        : Math.min(
            totalPages - 1,
            Math.max(0, currentPage + (emojiName === "➡️" ? 1 : -1)),
          );
    if (nextPage !== currentPage) {
      submission.reviewPage = nextPage;
      submission.updatedAt = Date.now();
      await submission.save().catch(() => {});
      const reviewDb = await getGuildDb(client, form);
      await reactionMsg?.edit?.({
        embeds: [buildReviewEmbed(client, reviewDb, form, submission)],
      }).catch(() => {});
    }
    await removeReaction(reactionMsg, emojiName, userId).catch(() => {});
    return true;
  }

  const emojiKey = reaction.emoji?.id
    ? reactionKey(`${reaction.emoji.name}:${reaction.emoji.id}`)
    : reactionKey(reaction.emoji?.name);
  const decision = emojiKey === reactionKey(client.config.emojis.check)
    ? "accepted"
    : emojiKey === reactionKey(client.config.emojis.cross)
      ? "declined"
      : null;
  if (!decision) return true;

  if (decision === "accepted") {
    await finalizeReview(client, form, submission, "accepted", userId);
    return true;
  }

  submission.reviewState = "awaiting_reason";
  submission.reviewerId = userId;
  submission.updatedAt = Date.now();
  await submission.save().catch(() => {});

  const db = await getGuildDb(client, form);
  const dmSent = await sendDM(client, userId, {
    content: formT(client, db, "reasonPrompt", { id: submission._id, form: form.name }),
  });
  if (!dmSent) {
    await reactionMsg?.room?.send({
      content: `<@${userId}>, I couldn't DM you. Use \`forms reason ${submission._id} <reason>\` here.`,    }).catch(() => {});
  }
  return true;
}

async function handleFormReaction(client, reaction, userId, reactionMsg, eventType = "add") {
  if (!reaction?.message) return false;

  const guildId =
    reaction.message?.spaceId ??
    reactionMsg?.spaceId ??
    reaction.member?.spaceId ??
    null;

  const form = await Forms.findOne({
    panelMessageId: reaction.message?.id,
  }).catch(() => null);

  if (form) {
    if (eventType === "remove") return true;
    const key = reaction.emoji?.id
      ? reactionKey(`${reaction.emoji.name}:${reaction.emoji.id}`)
      : reactionKey(reaction.emoji?.name);
    if (key !== reactionKey(form.panelEmoji)) return true;
    const member = reaction.message?.member ?? await getMember(client, form.guildId ?? guildId, userId);
    const result = await startForm(client, form, reaction.message?.author, member);
    if (!result.ok) {
      await sendDM(client, userId, { content: result.message }, reaction.message?.author);
    }
    return true;
  }

  if (guildId) {
    if (eventType === "remove") {
      const review = await FormSubmissions.findOne({
        reviewMessageId: reaction.message?.id,
        status: "pending",
      }).catch(() => null);
      if (review) return true;
    } else {
      const handledReview = await handleReviewReaction(client, reaction, userId, reactionMsg);
      if (handledReview) return true;
    }
  }

  if (eventType === "remove") return false;
  return handleChoiceReaction(client, reaction, userId, reactionMsg);
}

export default {
  CHOICE_EMOJIS,
  formT,
  getReviewChannelState,
  isAdmin,
  isReviewer,
  getGuildDb,
  resolveForm,
  getMember,
  sendDM,
  webFormAccess,
  webFormUrl,
  getWebForm,
  submitWebForm,
  updateWebSubmission,
  deleteWebSubmission,
  buildPanelEmbed,
  buildReviewEmbed,
  reviewPageCount,
  addReviewReactions,
  startForm,
  sendQuestion,
  finalizeSubmission,
  finalizeReview,
  handleFormDM,
  handleFormReaction,
  handleReviewReaction,
  handleChoiceReaction,
};
