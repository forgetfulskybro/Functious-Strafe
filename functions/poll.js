const require = process.getBuiltinModule('node:module').createRequire(import.meta.url);

const { EmbedBuilder } = require('@strafechat/strafe.js');
const Canvas = require('canvas');
const PollDB = require('../models/polls.js').default;
const { uploadPollImage } = require('./pollImage.js');

const FONT = 'Arial';
const COLORS = {
  background: '#23272A',
  panel: '#2C2F33',
  accent: '#A52F05',
  text: '#FFFFFF',
  muted: '#9AA0A6',
};
const CANVAS_WIDTH = 600;
const HEADER_BASE_X = 10;
const HEADER_BASE_Y = 34;
const BARS_BASE_X = 10;
const BARS_BASE_Y = 48;
const BAR_WIDTH = 560;
const BAR_HEIGHT = 40;
const BAR_GAP = 10;
const BARS_PANEL_X = 20;
const FOOTER_BASE_X = 10;
const FOOTER_BASE_HEIGHT = 44;
const QUESTION_SIZE = 17;
const OPTION_SIZE = 17;
const FOOTER_SIZE = 17;
const RADIUS = 8;
const MIN_POLL_OPTIONS = 2;
const MAX_POLL_OPTIONS = 10;
const OPTION_LABEL_X = 30;
const OPTION_DETAIL_SIZE = Math.max(10, Math.round(OPTION_SIZE * 0.7));
const OPTION_DETAIL_GAP = 20;
const OPTION_ZERO_DETAIL = '0% (0)';

export function formatDuration(ms) {
  const total = Math.max(0, Math.round(Number(ms) / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const parts = [];

  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (!days && !hours && seconds) parts.push(`${seconds}s`);

  return parts.join(' ') || '0s';
}

const measureCanvas = Canvas.createCanvas(1, 1);
const measureCtx = measureCanvas.getContext('2d');
measureCtx.font = `normal ${QUESTION_SIZE}px ${FONT}`;

const optionMeasureCanvas = Canvas.createCanvas(1, 1);
const optionMeasureCtx = optionMeasureCanvas.getContext('2d');

export function titleFitsImage(text, poll) {
  if (poll && typeof poll.titleTruncated === 'boolean') return !poll.titleTruncated;

  const value = String(text ?? '').trim();
  if (!value) return true;
  if (value.length > 80) return false;

  const normalized = value.replace(/\s+/g, ' ');
  const [line] = wrapText(measureCtx, value, CANVAS_WIDTH - HEADER_BASE_X * 2, 1);
  return line === normalized;
}

export function optionFitsImage(text, poll, index) {
  const flag = poll?.optionTruncated?.[index];
  if (typeof flag === 'boolean') return !flag;

  const value = String(text ?? '');
  if (!value) return true;

  optionMeasureCtx.font = `normal ${OPTION_DETAIL_SIZE}px ${FONT}`;
  const detailWidth = optionMeasureCtx.measureText(OPTION_ZERO_DETAIL).width;
  optionMeasureCtx.font = `normal ${OPTION_SIZE}px ${FONT}`;
  const maxWidth = BAR_WIDTH - OPTION_LABEL_X - (detailWidth + OPTION_DETAIL_GAP);
  return optionMeasureCtx.measureText(value).width <= maxWidth;
}

export function collectTooMuch(poll) {
  const tooMuch = [];

  if (!titleFitsImage(poll.options.description, poll)) {
    tooMuch.push(`**Title**: ${poll.options.description}`);
  }

  poll.voteOptions.name.forEach((e, i) => {
    if (!e) return;
    if (!optionFitsImage(e, poll, i)) {
      tooMuch.push(`**${i + 1}.** ${e}`);
    }
  });

  return tooMuch;
}

export function pollDescription(poll, tooMuch = []) {
  return `**Duration**: ${formatDuration(poll.time)}${
    tooMuch.length > 0 ? `\n\n${tooMuch.join('\n')}` : ''
  }`;
}

function pollCanvasHeight(optionCount) {
  const numeric = Number(optionCount);
  const count = Number.isFinite(numeric)
    ? Math.max(MIN_POLL_OPTIONS, Math.min(MAX_POLL_OPTIONS, Math.round(numeric)))
    : MIN_POLL_OPTIONS;
  return Math.min(600, 200 + Math.max(0, count - MIN_POLL_OPTIONS) * 50);
}

function fitText(ctx, text, maxWidth) {
  if (maxWidth <= 0) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;

  let low = 0;
  let high = text.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const candidate = `${text.slice(0, mid)}...`;
    if (ctx.measureText(candidate).width <= maxWidth) low = mid;
    else high = mid - 1;
  }
  return `${text.slice(0, low)}...`;
}

function wrapText(ctx, text, maxWidth, maxLines) {
  if (maxWidth <= 0) return [];
  const words = String(text ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return [];

  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const fitted = lines.map((line) => fitText(ctx, line, maxWidth));
  const limit = Math.max(1, maxLines);
  if (fitted.length <= limit) return fitted;

  const visible = fitted.slice(0, limit);
  if (!visible[limit - 1].endsWith('...')) {
    visible[limit - 1] = fitText(ctx, `${visible[limit - 1]}...`, maxWidth);
  }
  return visible;
}

export default class Polls {
  constructor({ time, client, name, options, users, avatars, votes, owner }) {
    this.client = client;
    this.time = time;
    const names = Array.isArray(options?.name) ? options.name : [];
    if (votes) this.votes = votes;
    else this.votes = names.map(() => 0);
    this.users = users || [];
    this.avatars = avatars || [];
    this.options = { name: name?.name, description: name?.description };
    this.voteOptions = { name: names };
    this.owner = owner;
    this.size = { canvas: pollCanvasHeight(names.length) };
    this.optionTruncated = [];
    this.voteQueue = [];
    this.processing = false;
    this.debounceTimer = null;
    this.debounceDelay = 500;
  }

  async start(message, poll, first = false) {
    this.client.polls.set(message.id, {
      poll,
      messageId: message.id,
      channelId: message.roomId,
      roomId: message.roomId,
      spaceId: message.spaceId,
      owner: this.owner,
    });

    if (first) {
      const image = await uploadPollImage(this.client, message.roomId, poll.canvas.toBuffer()).catch(
        () => null,
      );

      const embed = new EmbedBuilder()
        .setDescription(pollDescription(this, first.tooMuch || []))
        .setColor('#A52F05');
      if (image?.url) embed.setImage(image.url);

      await message.edit({ embeds: [embed] }).catch(() => {});
    }

    if (this.time < 0) return;

    const savedPoll = await new PollDB({
      owner: this.owner,
      serverId: message.spaceId,
      channelId: message.roomId,
      messageId: message.id,
      avatars: this.avatars,
      users: this.users,
      votes: this.votes,
      name: this.options.name,
      desc: this.options.description,
      options: this.voteOptions,
      time: this.time,
      now: Date.now(),
    }).save();

    return savedPoll;
  }

  textHeight(text, ctx, m) {
    const metrics = m || ctx.measureText(text);
    return metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
  }

  roundRect(ctx, x, y, width, height, radius, fill, stroke) {
    if (typeof stroke === 'undefined') {
      stroke = true;
    }
    if (typeof radius === 'undefined') {
      radius = 5;
    }
    const clamped = Math.max(0, Math.min(radius, width / 2, height / 2));
    ctx.beginPath();
    ctx.moveTo(x + clamped, y);
    ctx.lineTo(x + width - clamped, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + clamped);
    ctx.lineTo(x + width, y + height - clamped);
    ctx.quadraticCurveTo(x + width, y + height, x + width - clamped, y + height);
    ctx.lineTo(x + clamped, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - clamped);
    ctx.lineTo(x, y + clamped);
    ctx.quadraticCurveTo(x, y, x + clamped, y);
    ctx.closePath();
    if (fill) {
      ctx.fill();
    }
    if (stroke) {
      ctx.stroke();
    }
  }

  async update() {
    const roundRect = this.roundRect;
    const width = CANVAS_WIDTH;
    const height = this.size.canvas;
    const canvas = Canvas.createCanvas(width, height);
    this.canvas = canvas;
    const ctx = this.canvas.getContext('2d');
    this.ctx = ctx;

    const description =
      this.options.description?.length > 80
        ? this.options.description.slice(0, 77) + '...'
        : this.options.description || '';

    ctx.fillStyle = COLORS.background;
    roundRect(ctx, 0, 0, width, height, RADIUS, true, false);

    ctx.fillStyle = COLORS.text;
    ctx.font = `normal ${QUESTION_SIZE}px ${FONT}`;
    ctx.textBaseline = 'alphabetic';
    const headerX = HEADER_BASE_X;
    const headerY = HEADER_BASE_Y;
    const headerWidth = width - HEADER_BASE_X * 2;
    const lineHeight = Math.round(QUESTION_SIZE * 1.3);
    const headerLines = wrapText(ctx, description, headerWidth, 1);
    const fullDescription = String(this.options.description ?? '')
      .trim()
      .replace(/\s+/g, ' ');
    this.titleTruncated =
      this.options.description?.length > 80 || (headerLines[0] ?? '') !== fullDescription;
    ctx.textAlign = 'left';
    headerLines.forEach((line, index) => {
      ctx.fillText(line, headerX, headerY + index * lineHeight);
    });

    this.optionTruncated = [];
    this.drawVoteBars(ctx, BAR_WIDTH, BAR_HEIGHT, this.votes, this.voteOptions.name);
    await this.drawFooter(ctx, width, height);
  }

  addVote(option, user, avatar, id) {
    return new Promise((resolve, reject) => {
      this.voteQueue.push({
        resolve,
        reject,
        type: 'add',
        args: [option, user, avatar, id],
      });
      this.scheduleFlush();
    });
  }

  removeVote(option, user, id) {
    return new Promise((resolve, reject) => {
      this.voteQueue.push({
        resolve,
        reject,
        type: 'remove',
        args: [option, user, id],
      });
      this.scheduleFlush();
    });
  }

  scheduleFlush() {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => this.flush(), this.debounceDelay);
  }

  async flush() {
    if (this.processing) return;
    this.processing = true;
    this.debounceTimer = null;

    const batch = [];
    while (this.voteQueue.length > 0) {
      batch.push(this.voteQueue.shift());
    }

    if (batch.length === 0) {
      this.processing = false;
      return;
    }

    try {
      for (const item of batch) {
        try {
          if (item.type === 'add') {
            const [option, user, avatar, id] = item.args;
            this.votes[option]++;
            await PollDB.findOneAndUpdate(
              { messageId: id },
              {
                $push: { users: { user, option, avatar } },
                $inc: { [`votes.${option}`]: 1 },
              },
            );
          } else if (item.type === 'remove') {
            const [option, user, id] = item.args;
            this.votes[option]--;
            await PollDB.findOneAndUpdate(
              { messageId: id },
              {
                $pull: { users: { user, option } },
                $inc: { [`votes.${option}`]: -1 },
              },
            );
          }
        } catch (err) {
          item.rejected = true;
          item.reject(err);
        }
      }

      await this.update();

      for (const item of batch) {
        if (!item.rejected && item.resolve) item.resolve(this.canvas);
      }
    } catch (err) {
      for (const item of batch) {
        if (!item.rejected && item.reject) item.reject(err);
      }
    } finally {
      this.processing = false;

      if (this.voteQueue.length > 0) {
        this.scheduleFlush();
      }
    }
  }

  drawVoteBars(ctx, width, height, votes, names) {
    const { roundRect, textHeight } = this;
    const sum = votes.reduce((prev, curr) => prev + Number(curr || 0), 0);
    const percentages = votes.map((v) => (sum > 0 ? Math.floor((Number(v || 0) / sum) * 1000) / 10 : 0));
    const optionFontSize = OPTION_SIZE;
    const detailFontSize = Math.max(10, Math.round(optionFontSize * 0.7));
    ctx.save();
    ctx.translate(BARS_BASE_X, BARS_BASE_Y);
    ctx.textAlign = 'left';
    ctx.font = `normal ${optionFontSize}px ${FONT}`;

    const barPadding = 5;
    const radius = Math.min(RADIUS, height / 2);
    percentages.forEach((percentage, i) => {
      const y = (height + BAR_GAP) * i;
      ctx.fillStyle = COLORS.panel;
      roundRect(ctx, BARS_PANEL_X, y, width, height, radius, true, false);

      const fillWidth = sum > 0 ? width * (Number(votes[i] || 0) / sum) : 0;
      if (fillWidth > 0) {
        ctx.fillStyle = COLORS.accent;
        roundRect(ctx, BARS_PANEL_X, y, fillWidth, height, radius, true, false);
      }

      ctx.fillStyle = COLORS.muted;
      ctx.font = `normal ${optionFontSize}px ${FONT}`;
      const rankHeight = textHeight(i + 1, ctx);
      ctx.fillText(i + 1, 0, y + height / 2 + rankHeight / 2);

      const parts = [`${percentage}%`, `(${Number(votes[i] || 0)})`];

      ctx.font = `normal ${detailFontSize}px ${FONT}`;
      const percText = parts.join(' ');
      const percMetrics = percText ? ctx.measureText(percText) : { width: 0 };
      const percW = percMetrics.width;
      const rightSpace = percText ? percW + 20 : 8;

      ctx.font = `normal ${optionFontSize}px ${FONT}`;
      const labelX = OPTION_LABEL_X;
      const fullName = String(names[i] ?? '');
      const nameText = fitText(ctx, fullName, width - labelX - rightSpace);
      this.optionTruncated[i] = nameText !== fullName;
      ctx.fillStyle = COLORS.text;
      const nameHeight = textHeight(nameText, ctx);
      ctx.fillText(nameText, labelX, y + height / 2 + nameHeight / 2);

      if (percText) {
        ctx.font = `normal ${detailFontSize}px ${FONT}`;
        const percH = textHeight(percText, ctx, percMetrics);
        const barCenterY = y + height / 2;
        const textY = barCenterY + percH / 2;
        const bgY = textY - percH - 4;
        const bgHeight = percH + 12;
        ctx.fillStyle = COLORS.panel;
        roundRect(ctx, width - barPadding - percW - 3, bgY, percW + 5, bgHeight, radius, true, false);
        ctx.fillStyle = COLORS.text;
        ctx.fillText(percText, width - barPadding - percW, textY);
      }
    });
    ctx.restore();
  }

  async drawFooter(ctx, width, height) {
    const rad = 18;
    ctx.save();
    ctx.translate(FOOTER_BASE_X, height - FOOTER_BASE_HEIGHT);
    ctx.textAlign = 'left';

    ctx.lineWidth = 2;
    ctx.strokeStyle = COLORS.muted;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width - 20, 0);
    ctx.stroke();

    let pos = 5;
    const total = this.votes.reduce((prev, curr) => prev + Number(curr || 0), 0);
    const totalText = `${total} ${total === 1 ? 'vote' : 'votes'}`;
    ctx.font = `normal ${FOOTER_SIZE}px ${FONT}`;
    ctx.fillStyle = COLORS.text;
    const metrics = ctx.measureText(totalText);
    const h = this.textHeight(totalText, ctx, metrics);
    ctx.fillText(totalText, 5, rad + h);
    pos = 5 + metrics.width + 12;

    const avatars = this.users
      .map((u) => (typeof u === 'string' ? null : u.avatar))
      .filter((a) => a)
      .slice(0, 12);
    for (const avatarURL of avatars) {
      const avatarCanvas = Canvas.createCanvas(rad * 2, rad * 2);
      const avatarCtx = avatarCanvas.getContext('2d');
      avatarCtx.fillStyle = COLORS.panel;
      avatarCtx.beginPath();
      avatarCtx.arc(rad, rad, rad, 0, Math.PI * 2);
      avatarCtx.closePath();
      avatarCtx.fill();

      try {
        const image = await Canvas.loadImage(avatarURL);
        avatarCtx.save();
        avatarCtx.beginPath();
        avatarCtx.arc(rad, rad, rad, 0, Math.PI * 2);
        avatarCtx.closePath();
        avatarCtx.clip();
        avatarCtx.drawImage(image, 0, 0, rad * 2, rad * 2);
        avatarCtx.restore();
      } catch {}

      ctx.drawImage(avatarCanvas, pos, 6);
      pos += rad * 2 + 4;
    }

    ctx.restore();
  }
}
