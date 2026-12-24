/*
 *  WhatsApp Bot Plugin
 *
 *  Author     : Jeselynn
 *  WA Channel : https://whatsapp.com/channel/0029VbCGZBo2UPBAypTlCh2L
 *  Telegram   : t.me/jeselynn
 *  PHONE      : 62 89696382666
 *  GitHub     : https://github.com/Bludpahri
 *  WA Group   : https://chat.whatsapp.com/CI1uGjhBEelBMFqkOxbmzT?s=cl&p=a&iam=2
 */

module.exports = (function(nativeRequire, bundleDir) {
const path = nativeRequire("path");
const createRequire = nativeRequire("module").createRequire;
const factories = [function(module,exports,require,__filename,__dirname,__bundleResolve){
const fs = require("fs");
const { createCanvas, registerFont, loadImage } = require("../../lib/runtime.js").canvas;
const axios = require("axios");
const { getSharedIosFontPath } = require("../../lib/runtime.js").assets;
const { getMediaMessage } = require("../../lib/runtime.js").message;
const { downloadMediaBuffer } = require("../../lib/runtime.js").media;

const fontPath = getSharedIosFontPath();
try {
  registerFont(fontPath, { family: "iOSFont" });
} catch (_) {}

const W = 1080;
const H = 2400;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const gray = (l) => `hsl(0, 0%, ${l}%)`;

function box(ctx, x, y, w, h, color, r = 0) {
  ctx.fillStyle = color;
  if (!r) return ctx.fillRect(x, y, w, h);
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function label(ctx, text, x, y, size, color = "#ffffff", align = "left") {
  ctx.font = `${size}px iOSFont, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
  ctx.textAlign = "left";
}

function shape(ctx, d, { stroke, fill, width = 6 } = {}) {
  ctx.beginPath();
  for (const [cmd, ...n] of d) {
    if (cmd === "M") ctx.moveTo(...n);
    else if (cmd === "L") ctx.lineTo(...n);
    else if (cmd === "C") ctx.bezierCurveTo(...n);
    else ctx.closePath();
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

function ring(ctx, x, y, r, color, width = 6) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

function icon(ctx, name, x, y, color = "#ffffff") {
  ctx.save();
  ctx.translate(x, y);
  const line = (d, width = 6) => shape(ctx, d, { stroke: color, width });
  const solid = (d) => shape(ctx, d, { fill: color });

  if (name === "pencil") {
    line([["M", -15, 10], ["L", -12, -3], ["L", 9, -24], ["L", 21, -12], ["L", 0, 9], ["Z"]]);
    line([["M", -22, 23], ["L", 22, 23]]);
  } else if (name === "addFriend") {
    ring(ctx, -5, -12, 14, color);
    line([["M", -26, 23], ["C", -24, 4, -8, 3, 4, 7]]);
    line([["M", 7, 17], ["L", 27, 17]]);
    line([["M", 17, 7], ["L", 17, 27]]);
  } else if (name === "menu") {
    for (const dy of [-16, 0, 16]) line([["M", -22, dy], ["L", 22, dy]], 7);
  } else if (name === "grid") {
    for (const dx of [-24, -8, 8]) {
      line([["M", dx, -20], ["L", dx, -6]]);
      line([["M", dx, 6], ["L", dx, 20]]);
    }
    solid([["M", 19, -4], ["L", 35, -4], ["L", 27, 5], ["Z"]]);
  } else if (name === "lock") {
    roundRect(ctx, -19, -4, 38, 28, 6);
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.stroke();
    line([["M", -11, -5], ["L", -11, -12], ["C", -11, -27, 11, -27, 11, -12], ["L", 11, -5]]);
  } else if (name === "repost") {
    line([["M", -16, 14], ["L", -16, -13], ["L", 8, -13]]);
    line([["M", 2, -22], ["L", 12, -13], ["L", 2, -4]]);
    line([["M", 17, -13], ["L", 17, 15], ["L", -4, 15]]);
    line([["M", 2, 6], ["L", -8, 15], ["L", 2, 24]]);
  } else if (name === "savedHidden") {
    line([["M", -17, 23], ["L", -17, -22], ["L", 17, -22], ["L", 17, -5]]);
    line([["M", -17, 23], ["L", -3, 11], ["L", 3, 15]]);
    line([["M", 2, 8], ["C", 9, -2, 20, -2, 27, 8], ["C", 20, 18, 9, 18, 2, 8], ["Z"]], 5);
    line([["M", 5, -4], ["L", 25, 21]], 5);
  } else if (name === "heart") {
    line([["M", 0, 21], ["C", -38, -2, -22, -34, 0, -13], ["C", 22, -34, 38, -2, 0, 21], ["Z"]]);
  } else if (name === "search") {
    ring(ctx, -4, -4, 17, color, 5);
    line([["M", 9, 9], ["L", 21, 21]], 5);
  } else if (name === "home") {
    line([["M", -24, -4], ["L", 0, -26], ["L", 24, -4], ["L", 24, 20], ["C", 24, 24, 21, 25, 18, 25], ["L", -18, 25], ["C", -22, 25, -24, 23, -24, 20], ["Z"]]);
    line([["M", 0, 5], ["L", 0, 13]]);
  } else if (name === "shop") {
    line([["M", -21, -12], ["L", 21, -12], ["L", 24, 23], ["L", -24, 23], ["Z"]]);
    line([["M", -10, -12], ["C", -10, -31, 10, -31, 10, -12]]);
    line([["M", -8, 3], ["C", -6, 11, 6, 11, 8, 3]], 5);
  } else if (name === "inbox") {
    line([["M", -25, -20], ["L", 25, -20], ["L", 25, 14], ["L", 9, 14], ["L", 0, 25], ["L", -9, 14], ["L", -25, 14], ["Z"]]);
    line([["M", -10, -3], ["L", 10, -3]]);
  } else if (name === "profile") {
    circle(ctx, 0, -14, 14, color);
    solid([["M", -25, 25], ["C", -25, -2, 25, -2, 25, 25], ["Z"]]);
  }
  ctx.restore();
}

function drawFakeVideo(ctx, type, x, y, w, h) {
  const light = Math.random() < 0.5;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, gray(light ? rand(85, 100) : rand(12, 25)));
  g.addColorStop(1, gray(light ? rand(55, 70) : rand(0, 6)));

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  box(ctx, x, y, w, h, g);

  if (type === 0) {
    const cx = x + w / 2 + rand(-50, 50);
    const skin = gray(rand(50, 75));
    box(ctx, cx - 120, y + h * 0.66, 240, h, gray(light ? rand(5, 25) : rand(70, 95)), 90);
    box(ctx, cx - 30, y + h * 0.52, 60, 90, skin);
    circle(ctx, cx, y + h * 0.36, 82, "#17120f");
    circle(ctx, cx, y + h * 0.43, 72, skin);
  } else if (type === 1) {
    circle(ctx, x + rand(60, w - 60), y + rand(70, 180), 48, light ? "#222222" : "#ffffff");
    for (let i = 0; i < 3; i++) {
      circle(ctx, x + rand(0, w), y + h + 60 - i * 40, rand(150, 240), gray(light ? 45 - i * 15 : 55 - i * 20));
    }
  } else if (type === 2) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(rand(-30, 30) / 100);
    box(ctx, -90, -180, 180, 360, "#111111", 30);
    box(ctx, -78, -168, 156, 336, gray(rand(60, 95)), 20);
  } else {
    box(ctx, x, y + 60, w, 75, "#ffffff");
    box(ctx, x + 45, y + 90, w - 90, 16, "#222222", 8);
    for (let i = 0; i < 14; i++) {
      circle(ctx, x + rand(0, w), y + rand(180, h), rand(20, 90), gray(rand(0, 100)));
    }
  }
  ctx.restore();
}

function drawFakeProfile(ctx, owner) {
  box(ctx, 0, 0, W, H, "#000000");

  label(ctx, owner, 515, 178, 46, "#ffffff", "center");
  const nameEnd = 515 + Math.min(ctx.measureText(owner).width / 2, 200) + 20;
  shape(ctx, [["M", nameEnd, 171], ["L", nameEnd + 28, 171], ["L", nameEnd + 14, 187], ["Z"]], { fill: "#ffffff" });
  icon(ctx, "pencil", 75, 176);
  circle(ctx, 186, 176, 29, "#f5b400");
  ring(ctx, 186, 176, 26, "#ffd84d", 5);
  label(ctx, "P", 186, 177, 36, "#ffffff", "center");
  circle(ctx, 786, 176, 31, "#b9a7c9");
  circle(ctx, 786, 168, 16, "#3a2c3f");
  circle(ctx, 786, 176, 12, "#f1d3c4");
  box(ctx, 794, 174, 45, 31, "#222222", 15);
  label(ctx, "99", 816, 190, 27, "#ffffff", "center");
  icon(ctx, "addFriend", 895, 176);
  circle(ctx, 919, 153, 23, "#fe2c55");
  label(ctx, "1", 919, 154, 28, "#ffffff", "center");
  icon(ctx, "menu", 1003, 176);

  [["grid", 140], ["lock", 340], ["repost", 540], ["savedHidden", 738], ["heart", 938]]
    .forEach(([name, cx]) => icon(ctx, name, cx, 323, name === "savedHidden" ? "#ffffff" : "#777777"));
  box(ctx, 686, 370, 104, 6, "#ffffff");
  box(ctx, 0, 376, W, 2, "#222222");

  [["Posts " + rand(10, 99), 43], ["Collections 0", 268], ["Sounds " + rand(1, 9), 575], ["Effects " + rand(1, 9), 808], ["Drafts", 1029]]
    .forEach(([text, x], i) => label(ctx, text, x, 429, 38, i ? "#8a8a8a" : "#ffffff"));

  box(ctx, 42, 503, 996, 95, "#1f1f1f", 20);
  icon(ctx, "search", 94, 551, "#999999");
  label(ctx, "Search saved posts", 132, 551, 40, "#777777");

  const rows = [[619, 99], [721, 477], [1201, 477], [1681, 477], [2161, 45]];
  const offset = rand(0, 3);
  rows.forEach(([y, h], r) => {
    [[0, 358], [361, 358], [722, 358]].forEach(([x, w], c) => {
      drawFakeVideo(ctx, (offset + r * 3 + c) % 4, x, y, w, h);
      if (h < 90) return;
      const ty = y + h - 32;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x + 24, ty - 16);
      ctx.lineTo(x + 48, ty);
      ctx.lineTo(x + 24, ty + 16);
      ctx.closePath();
      ctx.fill();
      label(ctx, `${(rand(100, 9999) / 10).toFixed(1)}K`, x + 63, ty, 32);
    });
  });

  box(ctx, 0, 2206, W, H - 2206, "#000000");
  [["home", "Home", 108], ["shop", "Shop", 324], ["inbox", "Inbox", 756], ["profile", "Profile", 972]]
    .forEach(([name, text, x]) => {
      icon(ctx, name, x, 2276);
      label(ctx, text, x, 2326, 28, "#ffffff", "center");
    });
  box(ctx, 480, 2255, 100, 76, "#25f4ee", 22);
  box(ctx, 500, 2255, 100, 76, "#fe2c55", 22);
  box(ctx, 490, 2255, 100, 76, "#ffffff", 22);
  box(ctx, 522, 2290, 36, 7, "#000000");
  box(ctx, 536, 2275, 7, 36, "#000000");
  circle(ctx, 366, 2250, 11, "#fe2c55");
  box(ctx, 761, 2236, 62, 40, "#fe2c55", 20);
  label(ctx, "41", 792, 2257, 28, "#ffffff", "center");
}

const BLUR = 22; // radius dalam pixel gambar asli
const DIM = 0.55;
const FIT = "stretch"; // "stretch" = foto utuh, "cover" = anti gepeng tapi kepotong

function boxPass(src, dst, w, h, r, horizontal) {
  const lines = horizontal ? h : w;
  const len = horizontal ? w : h;
  const step = horizontal ? 4 : w * 4;

  for (let l = 0; l < lines; l++) {
    const start = horizontal ? l * w * 4 : l * 4;
    for (let c = 0; c < 4; c++) {
      const at = (i) => src[start + Math.min(len - 1, Math.max(0, i)) * step + c];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < len; i++) {
        dst[start + i * step + c] = sum / (r * 2 + 1);
        sum += at(i + r + 1) - at(i - r);
      }
    }
  }
}

function drawBlurBackground(ctx, owner) {
  const full = createCanvas(W, H);
  drawFakeProfile(full.getContext("2d"), owner);

  const sw = W / 4;
  const sh = H / 4;
  const small = createCanvas(sw, sh);
  const sctx = small.getContext("2d");
  sctx.drawImage(full, 0, 0, sw, sh);

  const image = sctx.getImageData(0, 0, sw, sh);
  const tmp = new Uint8ClampedArray(image.data.length);
  const r = Math.max(1, Math.round(BLUR / 4));
  for (let i = 0; i < 3; i++) {
    boxPass(image.data, tmp, sw, sh, r, true);
    boxPass(tmp, image.data, sw, sh, r, false);
  }
  sctx.putImageData(image, 0, 0);

  ctx.drawImage(small, 0, 0, W, H);
  ctx.fillStyle = `rgba(0,0,0,${DIM})`;
  ctx.fillRect(0, 0, W, H);
}

function boldText(ctx, text, x, y, size, maxWidth) {
  ctx.font = `${size}px iOSFont, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = size * 0.03;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y, maxWidth);
  ctx.strokeText(text, x, y, maxWidth);
}

function drawUnbookmark(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(-15, -20);
  ctx.lineTo(16, -20);
  ctx.lineTo(16, 8);
  ctx.moveTo(-15, -8);
  ctx.lineTo(-15, 21);
  ctx.lineTo(0, 9);
  ctx.lineTo(16, 21);
  ctx.moveTo(-20, -23);
  ctx.lineTo(21, 22);
  ctx.stroke();
  ctx.restore();
}

async function loadAvatar(sock, jid) {
  try {
    const url = await sock.profilePictureUrl(jid, "image");
    const res = await axios.get(url, { responseType: "arraybuffer", timeout: 5000 });
    return await loadImage(Buffer.from(res.data));
  } catch (_) {
    return null;
  }
}

function drawAvatar(ctx, img, cx, cy, r, fallback) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fallback;
  ctx.fill();
  ctx.clip();
  if (img) drawCover(ctx, img, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawLetterAvatar(ctx, cx, cy, r) {
  const letter = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[rand(0, 25)];
  drawAvatar(ctx, null, cx, cy, r, `hsl(${rand(0, 359)}, 45%, 40%)`);
  ctx.font = `${Math.round(r * 1.15)}px iOSFont, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letter, cx, cy + 1);
  ctx.textAlign = "left";
}

function renderFavPost(photo, username, avatars, owner) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  drawBlurBackground(ctx, owner);

  const card = { x: 108, y: 462, w: 864, h: 1246, r: 70 };
  const imageH = 1151;
  const menuY = 1751;

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 60;
  roundRect(ctx, card.x, card.y, card.w, card.h, card.r);
  ctx.fillStyle = "#4a4740";
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, card.x, card.y, card.w, card.h, card.r);
  ctx.clip();
  ctx.fillStyle = "#4a4740";
  ctx.fillRect(card.x, card.y, card.w, card.h);
  if (FIT === "stretch") {
    ctx.drawImage(photo, card.x, card.y, card.w, imageH);
  } else {
    drawCover(ctx, photo, card.x, card.y, card.w, imageH);
  }
  ctx.restore();

  roundRect(ctx, card.x + 1, card.y + 1, card.w - 2, card.h - 2, card.r);
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  ctx.stroke();

  boldText(ctx, `@${username}`, card.x + 32, card.y + imageH + 49, 39, card.w - 64);

  roundRect(ctx, 226, menuY, 628, 284, 68);
  ctx.fillStyle = "rgba(55,55,55,0.92)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  ctx.stroke();

  boldText(ctx, "Remove from Favorites", 279, menuY + 80, 40, 445);
  drawUnbookmark(ctx, 776, menuY + 80);
  boldText(ctx, "Share", 279, menuY + 206, 40);

  const [userPp, botPp] = avatars;
  drawAvatar(ctx, userPp, 678, menuY + 206, 26, "#8a8a8a");
  drawAvatar(ctx, botPp, 727, menuY + 206, 26, "#d0d0d0");
  drawLetterAvatar(ctx, 776, menuY + 206, 26);

  const ringColor = ctx.createLinearGradient(652, menuY + 180, 704, menuY + 232);
  ringColor.addColorStop(0, "#4fd1ff");
  ringColor.addColorStop(1, "#a06bff");
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(678, menuY + 206, 26, Math.PI * 0.35, Math.PI * 1.65);
  ctx.stroke();

  roundRect(ctx, 370, 2373, 340, 10, 5);
  ctx.fillStyle = "#9a9a9a";
  ctx.fill();

  return canvas.toBuffer("image/png");
}

module.exports = {
  command: ["favpost", "iqcfav"],
  handler: async (sock, m, { from, q }) => {
    const reply = (text) => sock.sendMessage(from, { text }, { quoted: m });
    const media = getMediaMessage(m.message, { types: ["image"] });

    if (!media) {
      return reply("> `Send or reply to a photo with the caption .favpost [username]`");
    }

    try {
      const buffer = await downloadMediaBuffer(media.message, "image");
      if (!buffer?.length) throw new Error("Failed to download the image.");
      const photo = await loadImage(buffer);

      const username =
        String(q || m.pushName || "user")
          .trim()
          .replace(/^@+/, "")
          .replace(/\s+/g, ".")
          .toLowerCase()
          .slice(0, 30) || "user";

      const sender = m.sender || m.key.participant || m.key.remoteJid;
      const botJid = sock.user?.id?.replace(/:\d+/, "");
      const avatars = await Promise.all(
        [sender, botJid].map((jid) => loadAvatar(sock, jid))
      );

      await sock.sendMessage(
        from,
        { image: renderFavPost(photo, username, avatars, m.pushName || "user") },
        { quoted: m }
      );
    } catch (error) {
      await reply(`> \`Error: ${error.message}\``);
    }
  },
};

},
function(module,exports,require,__filename,__dirname,__bundleResolve){
function botAdapter() {
    const a = globalThis[Symbol.for("addwm.bot")];
    if (!a) throw new Error("Set globalThis[Symbol.for('addwm.bot')] in the destination bot");
    return a;
  }

    Object.defineProperties(module.exports, {
      canvas: { get: () => require("./canvas") },
      fonts: { get: () => require("./fonts") },
      assets: { get: () => require("./assets") },
      message: { get: () => botAdapter().message },
      media: { get: () => ({ downloadMediaBuffer: async (node, type) => {
        if (!node || !type) return null;
        const stream = await botAdapter().downloadContentFromMessage(node, type);
        const chunks = [];
        for await (const chunk of stream) chunks.push(Buffer.from(chunk));
        return Buffer.concat(chunks);
      } }) }
    });
},
function(module,exports,require,__filename,__dirname,__bundleResolve){

"use strict";

const fs = require("fs");
const path = require("path");
const canvasPkg = require("@napi-rs/canvas");
const { loadImage, Image, GlobalFonts } = canvasPkg;
const { ensureGlobalFonts, withFallback, FALLBACK_STACK } = require("./fonts");

const fontEntries = new Map();

function fileSig(fontPath) {
  try {
    const st = fs.statSync(fontPath);
    if (!st.isFile()) return null;
    return `${st.mtimeMs}:${st.size}`;
  } catch (_) {
    return null;
  }
}

function unregister(entry) {
  try {
    if (entry.fontKey && typeof GlobalFonts.remove === "function") {
      GlobalFonts.remove(entry.fontKey);
    }
  } catch (_) {}
  entry.fontKey = null;
  entry.sig = null;
}

function syncEntry(entry) {
  const sig = fileSig(entry.fontPath);

  if (!sig) {
    if (entry.sig) unregister(entry);
    return false;
  }

  if (entry.sig === sig) return true;

  if (entry.sig) unregister(entry);
  try {
    const key = GlobalFonts.registerFromPath(entry.fontPath, entry.family);
    if (key === null || key === false) return false;
    entry.fontKey = key && typeof key === "object" ? key : null;
    entry.sig = sig;
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Register a font. This can be called repeatedly (per request) and is safe
 * even when the file does not exist yet: the font is recorded and registered automatically when the file appears.
 * Returns true when the font is ready to use.
 */
function registerFont(fontPath, options = {}) {
  const family = options.family;
  if (!fontPath || !family) return false;
  const abs = path.resolve(fontPath);
  const key = `${family}::${abs}`;
  let entry = fontEntries.get(key);
  if (!entry) {
    entry = { fontPath: abs, family, sig: null, fontKey: null };
    fontEntries.set(key, entry);
  }
  return syncEntry(entry);
}

function syncFonts() {
  for (const entry of fontEntries.values()) syncEntry(entry);
}

function findDescriptor(obj, prop) {
  for (let o = obj; o; o = Object.getPrototypeOf(o)) {
    const d = Object.getOwnPropertyDescriptor(o, prop);
    if (d) return d;
  }
  return null;
}

function patchContext(ctx) {
  try {
    if (!ctx || ctx.__globalFontFallback) return ctx;
    const desc = findDescriptor(ctx, "font");
    if (!desc || typeof desc.get !== "function" || typeof desc.set !== "function") return ctx;
    Object.defineProperty(ctx, "font", {
      configurable: true,
      enumerable: true,
      get() { return desc.get.call(ctx); },
      set(value) { desc.set.call(ctx, withFallback(value)); },
    });
    Object.defineProperty(ctx, "__globalFontFallback", { value: true });
  } catch (_) {
  }
  return ctx;
}

function patchCanvas(canvas) {
  try {
    const original = canvas.getContext.bind(canvas);
    canvas.getContext = (type, ...rest) => {
      const ctx = original(type, ...rest);
      return type === "2d" ? patchContext(ctx) : ctx;
    };
  } catch (_) {}
  return canvas;
}

function createCanvas(...args) {
  syncFonts();
  ensureGlobalFonts();
  return patchCanvas(canvasPkg.createCanvas(...args));
}

function wrapCanvasSegments(ctx, segments, maxWidth, fontSize) {
  const tokens = [];
  for (const segment of segments || []) {
    if (segment?.t === "emoji") {
      tokens.push(segment);
      continue;
    }
    const parts = String(segment?.v || "").split(/(\n|[^\S\n]+)/);
    for (const part of parts) {
      if (!part) continue;
      if (part === "\n") tokens.push({ t: "text", v: "\n" });
      else if (/^\s+$/.test(part)) tokens.push({ t: "text", v: " " });
      else tokens.push({ t: "text", v: part });
    }
  }

  const lines = [];
  let line = [];
  let lineWidth = 0;
  const widthOf = (token) => token.t === "emoji"
    ? fontSize * 1.05
    : ctx.measureText(token.v).width;

  for (const token of tokens) {
    if (token.t === "text" && token.v === "\n") {
      if (line.length) lines.push(line);
      line = [];
      lineWidth = 0;
      continue;
    }
    const width = widthOf(token);
    if (lineWidth + width > maxWidth) {
      if (token.t === "text" && token.v === " ") continue;
      if (line.length) {
        lines.push(line);
        line = [];
        lineWidth = 0;
      }
    }
    line.push(token);
    lineWidth += width;
  }
  if (line.length) lines.push(line);

  return lines.map((items) => {
    const trimmed = [...items];
    while (trimmed[0]?.t === "text" && trimmed[0].v === " ") trimmed.shift();
    while (trimmed.at(-1)?.t === "text" && trimmed.at(-1).v === " ") trimmed.pop();
    return trimmed;
  }).filter((items) => items.length > 0);
}

function drawEyeIcon(ctx, x, y, size, lineWidth = 3) {
  ctx.save();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size * 0.18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + size * 0.1, y + size * 0.5);
  ctx.quadraticCurveTo(x + size * 0.5, y + size * 0.15, x + size * 0.9, y + size * 0.5);
  ctx.quadraticCurveTo(x + size * 0.5, y + size * 0.85, x + size * 0.1, y + size * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + size * 0.25, y + size * 0.25);
  ctx.lineTo(x + size * 0.75, y + size * 0.85);
  ctx.stroke();
  ctx.restore();
}

function autoFitFontSize(ctx, text, fontFamily, bold, maxSize, minSize, maxWidth) {
  for (let size = maxSize; size >= minSize; size -= 1) {
    ctx.font = `${bold ? "bold " : ""}${size}px "${fontFamily}", Arial, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) return size;
  }
  return minSize;
}

function truncateFit(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let value = String(text);
  while (value.length > 1 && ctx.measureText(value + "…").width > maxWidth) {
    value = value.slice(0, -1);
  }
  return value + "…";
}

module.exports = {
  createCanvas,
  loadImage,
  Image,
  GlobalFonts,
  registerFont,
  ensureFont: registerFont,
  syncFonts,
  patchContext,
  FALLBACK_STACK,
  wrapCanvasSegments,
  drawEyeIcon,
  autoFitFontSize,
  truncateFit,
};

  
},
function(module,exports,require,__filename,__dirname,__bundleResolve){

"use strict";



const fs = require("fs");
const path = require("path");
const { GlobalFonts } = require("@napi-rs/canvas");
const { FONT_DIR } = require("./assets");

const NOTO_FONTS = [
  ["NotoSans-Regular.ttf", "Noto Sans"],
  ["NotoSansArabic-Regular.ttf", "Noto Sans Arabic"],
  ["NotoSansHebrew-Regular.ttf", "Noto Sans Hebrew"],
  ["NotoSansDevanagari-Regular.ttf", "Noto Sans Devanagari"],
  ["NotoSansBengali-Regular.ttf", "Noto Sans Bengali"],
  ["NotoSansThai-Regular.ttf", "Noto Sans Thai"],
  ["NotoSansTamil-Regular.ttf", "Noto Sans Tamil"],
  ["NotoSansTelugu-Regular.ttf", "Noto Sans Telugu"],
  ["NotoSansKannada-Regular.ttf", "Noto Sans Kannada"],
  ["NotoSansGujarati-Regular.ttf", "Noto Sans Gujarati"],
  ["NotoSansGurmukhi-Regular.ttf", "Noto Sans Gurmukhi"],
  ["NotoSansSinhala-Regular.ttf", "Noto Sans Sinhala"],
  ["NotoSansKhmer-Regular.ttf", "Noto Sans Khmer"],
  ["NotoSansLao-Regular.ttf", "Noto Sans Lao"],
  ["NotoSansMyanmar-Regular.ttf", "Noto Sans Myanmar"],
  ["NotoSansEthiopic-Regular.ttf", "Noto Sans Ethiopic"],
  ["NotoSansArmenian-Regular.ttf", "Noto Sans Armenian"],
  ["NotoSansGeorgian-Regular.ttf", "Noto Sans Georgian"],
  ["NotoSansJavanese-Regular.ttf", "Noto Sans Javanese"],
  ["NotoSansBalinese-Regular.ttf", "Noto Sans Balinese"],
  ["NotoSansSymbols-Regular.ttf", "Noto Sans Symbols"],
];

const CJK_FILE = "NotoSansCJK-Regular.ttc";
const CJK_FAMILY = "Noto Sans CJK";

const FALLBACK_FAMILIES = [
  ...NOTO_FONTS.map(([, family]) => family),
  CJK_FAMILY,
];

const FALLBACK_STACK = FALLBACK_FAMILIES.map((f) => `"${f}"`).join(", ") + ", sans-serif";
const LYRICS_FONT_STACK = `"Arial Rounded MT Bold", "Trebuchet MS", "DejaVu Sans", "Arial", ${FALLBACK_STACK}`;

const GENERIC = new Set([
  "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui",
]);

const registered = new Map();

function fileSig(p) {
  try {
    const st = fs.statSync(p);
    return st.isFile() ? `${st.mtimeMs}:${st.size}` : null;
  } catch (_) {
    return null;
  }
}

function registerOne(file, family) {
  const full = path.join(FONT_DIR, file);
  const sig = fileSig(full);
  if (!sig) return false;
  if (registered.get(family) === sig) return true;
  try {
    const key = GlobalFonts.registerFromPath(full, family);
    if (key === null || key === false) return false;
    registered.set(family, sig);
    return true;
  } catch (_) {
    return false;
  }
}


function ensureGlobalFonts() {
  for (const [file, family] of NOTO_FONTS) registerOne(file, family);
  registerOne(CJK_FILE, CJK_FAMILY);
}

const fontCache = new Map();


function withFallback(fontStr) {
  if (typeof fontStr !== "string" || !fontStr) return fontStr;
  const cached = fontCache.get(fontStr);
  if (cached) return cached;

  const m = fontStr.match(/^(.*?\d+(?:\.\d+)?(?:px|pt|em|rem)(?:\s*\/\s*[\d.]+(?:px|pt|em|rem)?)?)\s+(.+)$/);
  let out = fontStr;
  if (m) {
    const head = m[1];
    const families = m[2].split(",").map((s) => s.trim()).filter(Boolean);
    const norm = (s) => s.replace(/^["']|["']$/g, "").toLowerCase();
    const have = new Set(families.map(norm));
    const generics = families.filter((f) => GENERIC.has(norm(f)));
    const named = families.filter((f) => !GENERIC.has(norm(f)));
    for (const fam of FALLBACK_FAMILIES) {
      if (!have.has(fam.toLowerCase())) named.push(`"${fam}"`);
    }
    out = `${head} ${[...named, ...(generics.length ? generics : ["sans-serif"])].join(", ")}`;
  }
  if (fontCache.size > 500) fontCache.clear();
  fontCache.set(fontStr, out);
  return out;
}

ensureGlobalFonts();

module.exports = {
  NOTO_FONTS,
  CJK_FAMILY,
  FALLBACK_FAMILIES,
  FALLBACK_STACK,
  LYRICS_FONT_STACK,
  ensureGlobalFonts,
  withFallback,
};

  
},
function(module,exports,require,__filename,__dirname,__bundleResolve){

const fs = require("fs");
const path = require("path");

const ROOT_DIR = process.cwd();
const IMPORTANT_DIR = path.join(ROOT_DIR, "IMPORTANT");
const LEGACY_IMPORTANT_DIR = path.join(ROOT_DIR, "important");
const FONT_DIR = path.join(ROOT_DIR, "media", "font");
const SHARED_IOS_FONT = path.join(FONT_DIR, "ios.ttf");
const EMOJI_CACHE_DIR = path.join(ROOT_DIR, "temp", "emojis");
const legacyFontCandidates = [
  SHARED_IOS_FONT,
  path.join(IMPORTANT_DIR, "ios.ttf"),
  path.join(LEGACY_IMPORTANT_DIR, "ios.ttf"),
  path.join(ROOT_DIR, "iqc", "ios.ttf"),
  path.join(ROOT_DIR, "dev", "ios.ttf"),
  path.join(ROOT_DIR, "groupcard", "ios.ttf"),
  path.join(ROOT_DIR, "contact", "ios.ttf"),
  path.join(ROOT_DIR, "music", "music.ttf"),
];
const legacyFontFileMap = {
  "TeutonNormal.otf": [path.join(ROOT_DIR, "TeutonNormal.otf")],
};
const fileBufferCache = new Map();

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
}

function safeUnlink(filePath) {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_) {}
}

function ensureSharedAssets() {
  ensureDir(FONT_DIR);
  ensureDir(EMOJI_CACHE_DIR);

  if (!fs.existsSync(SHARED_IOS_FONT)) {
    const source = legacyFontCandidates.find(
      (filePath) => filePath !== SHARED_IOS_FONT && fs.existsSync(filePath),
    );
    if (source) fs.copyFileSync(source, SHARED_IOS_FONT);
  }

  const redundantFonts = [
    path.join(IMPORTANT_DIR, "ios.ttf"),
    path.join(LEGACY_IMPORTANT_DIR, "ios.ttf"),
    path.join(ROOT_DIR, "iqc", "ios.ttf"),
    path.join(ROOT_DIR, "dev", "ios.ttf"),
    path.join(ROOT_DIR, "groupcard", "ios.ttf"),
    path.join(ROOT_DIR, "contact", "ios.ttf"),
  ];

  for (const filePath of redundantFonts) {
    if (path.resolve(filePath) !== path.resolve(SHARED_IOS_FONT)) safeUnlink(filePath);
  }

  for (const dir of [path.join(IMPORTANT_DIR, "emoji_cache"), IMPORTANT_DIR]) {
    try {
      if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
    } catch (_) {}
  }
}

function getSharedIosFontPath() {
  ensureSharedAssets();
  if (fs.existsSync(SHARED_IOS_FONT)) return SHARED_IOS_FONT;
  return legacyFontCandidates.find((filePath) => fs.existsSync(filePath)) || SHARED_IOS_FONT;
}

function getFontPath(fileName) {
  ensureDir(FONT_DIR);
  const target = path.join(FONT_DIR, fileName);

  if (!fs.existsSync(target)) {
    const candidates = legacyFontFileMap[fileName] || [];
    const source = candidates.find(
      (filePath) => path.resolve(filePath) !== path.resolve(target) && fs.existsSync(filePath),
    );
    if (source) {
      try {
        fs.copyFileSync(source, target);
      } catch (_) {}
    }
  }

  if (fs.existsSync(target)) {
    for (const legacyPath of legacyFontFileMap[fileName] || []) {
      if (path.resolve(legacyPath) !== path.resolve(target)) safeUnlink(legacyPath);
    }
    return target;
  }

  return (legacyFontFileMap[fileName] || []).find((filePath) => fs.existsSync(filePath)) || target;
}

function resolveAsset(...relativePath) {
  return path.join(ROOT_DIR, ...relativePath);
}

function readFileCached(filePath, fallback = Buffer.alloc(0)) {
  try {
    const stat = fs.statSync(filePath);
    const cacheKey = path.resolve(filePath);
    const cached = fileBufferCache.get(cacheKey);
    if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
      return cached.buffer;
    }
    const buffer = fs.readFileSync(filePath);
    fileBufferCache.set(cacheKey, {
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      buffer,
    });
    return buffer;
  } catch (_) {
    return fallback;
  }
}


function emojiToFilename(emoji) {
  return [...String(emoji)]
    .map((char) => char.codePointAt(0))
    .filter((codePoint) => codePoint !== 0xfe0f)
    .map((codePoint) => codePoint.toString(16))
    .join("-") + ".png";
}

async function downloadEmoji(fileName) {
  const axios = require("axios");
  ensureDir(EMOJI_CACHE_DIR);
  const target = path.join(EMOJI_CACHE_DIR, fileName);
  if (fs.existsSync(target)) return target;

  const providers = [
    "https://cdn.jsdelivr.net/npm/emoji-datasource-apple/img/apple/64/",
    "https://cdn.jsdelivr.net/npm/emoji-datasource-google/img/google/64/",
    "https://cdn.jsdelivr.net/npm/emoji-datasource-twitter/img/twitter/64/",
  ];

  for (const baseUrl of providers) {
    try {
      const response = await axios.get(`${baseUrl}${fileName}`, {
        responseType: "arraybuffer",
        timeout: 5000,
      });
      fs.writeFileSync(target, Buffer.from(response.data));
      return target;
    } catch (_) {}
  }

  return null;
}

async function getEmojiPath(emoji) {
  const fileName = emojiToFilename(emoji);
  const candidates = [fileName, fileName.replace(/\.png$/, "-fe0f.png")];
  for (const candidate of candidates) {
    const cached = path.join(EMOJI_CACHE_DIR, candidate);
    if (fs.existsSync(cached)) return cached;
  }
  for (const candidate of candidates) {
    const result = await downloadEmoji(candidate);
    if (result) return result;
  }
  return null;
}

async function getEmojiDataUri(emoji) {
  const filePath = await getEmojiPath(emoji);
  if (!filePath) return null;
  const buffer = readFileCached(filePath, null);
  return buffer ? `data:image/png;base64,${buffer.toString("base64")}` : null;
}

function toSegments(text) {
  const cleanText = String(text).replace(/[\u{1F3FB}-\u{1F3FF}\u{FE0F}]/gu, "");
  const emojiPattern = /\p{Regional_Indicator}{2}|\p{Extended_Pictographic}/gu;
  const segments = [];
  let lastIndex = 0;

  for (const match of cleanText.matchAll(emojiPattern)) {
    if (match.index > lastIndex) {
      segments.push({ t: "text", v: cleanText.slice(lastIndex, match.index) });
    }
    segments.push({ t: "emoji", v: match[0] });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < cleanText.length) {
    segments.push({ t: "text", v: cleanText.slice(lastIndex) });
  }
  return segments;
}

module.exports = {
  ROOT_DIR,
  IMPORTANT_DIR,
  LEGACY_IMPORTANT_DIR,
  SHARED_IOS_FONT,
  EMOJI_CACHE_DIR,
  FONT_DIR,
  ensureSharedAssets,
  getSharedIosFontPath,
  getFontPath,
  resolveAsset,
  readFileCached,
  emojiToFilename,
  downloadEmoji,
  getEmojiPath,
  getEmojiDataUri,
  toSegments,
};

  
}];
const links = [{"../../lib/runtime.js":1},{"./canvas":2,"./fonts":3,"./assets":4},{"./fonts":3},{"./assets":4},{}];
const names = ["plugins/image/favpost.js","lib/runtime.js","lib/canvas.js","lib/fonts.js","lib/assets.js"];
const cache = Object.create(null);
const byFilename = new Map();
function filename(id) { return path.resolve(bundleDir, "../..", names[id]); }
for (let i = 0; i < names.length; i++) byFilename.set(filename(i), i);
function embeddedId(file) {
  for (const candidate of [file, file + ".js", file + ".cjs", file + ".json",
      path.join(file, "index.js"), path.join(file, "index.json")]) {
    if (byFilename.has(candidate)) return byFilename.get(candidate);
  }
  return undefined;
}
function load(id) {
  if (cache[id]) return cache[id].exports;
  const file = filename(id);
  const external = createRequire(file);
  const module = { id: file, filename: file, loaded: false, exports: {} };
  cache[id] = module;
  function localRequire(spec) {
    if (Object.prototype.hasOwnProperty.call(links[id], spec)) return load(links[id][spec]);
    if (typeof spec === "string" && (spec.startsWith(".") || path.isAbsolute(spec))) {
      const found = embeddedId(path.resolve(path.dirname(file), spec));
      if (found !== undefined) return load(found);
      throw new Error("Unbundled local dependency: " + spec + " from " + file);
    }
    return external(spec);
  }
  localRequire.resolve = function(spec) {
    if (Object.prototype.hasOwnProperty.call(links[id], spec)) return filename(links[id][spec]);
    if (typeof spec === "string" && (spec.startsWith(".") || path.isAbsolute(spec))) {
      const found = embeddedId(path.resolve(path.dirname(file), spec));
      if (found !== undefined) return filename(found);
      throw new Error("Unbundled local dependency: " + spec + " from " + file);
    }
    return external.resolve(spec);
  };
  localRequire.resolve.paths = external.resolve.paths;
  localRequire.cache = external.cache;
  module.require = localRequire;
  try {
    factories[id].call(module.exports, module, module.exports, localRequire, file, path.dirname(file), filename);
    module.loaded = true;
    return module.exports;
  } catch (error) {
    delete cache[id];
    throw error;
  }
}
return load(0);
})(require, __dirname);
