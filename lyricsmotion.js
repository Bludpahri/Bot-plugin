/**
 "!JANGAN HP WM PELISS
 *  LYRICS MOTION — WhatsApp Bot Plugin
 *
 *  Author     : Jeselynn
 *  WA Channel : https://whatsapp.com/channel/0029VbCGZBo2UPBAypTlCh2L
 *  Telegram   : t.me/jeselynn
 *  PHONE : 62 89696382666
 *  GitHub     : https://github.com/Bludpahri
 *  WA Group   : https://chat.whatsapp.com/CI1uGjhBEelBMFqkOxbmzT?s=cl&p=a&iam=2
 */

const fs = require("fs");
const path = require("path");
const os = require("os");
const { createCanvas, loadImage } = require("@napi-rs/canvas");
const getTempFile = (name, type, ext) => path.join(os.tmpdir(), `${name}-${type}-${process.pid}-${Date.now()}.${ext}`);
const safeUnlink = (file) => {
    try {
        fs.unlinkSync(file);
    }
    catch { }
};
const WIDTH = 1024;
const HEIGHT = 576;
const BASE_WIDTH = 1024;
const BASE_HEIGHT = 576;
const FPS = 40;
const WATERMARK = "Jeselynn";
const MAX_CLIP_SECONDS = 60;
const MIN_CLIP_SECONDS = 5;
const FONT_FAMILY = '"Arial Rounded MT Bold", "Trebuchet MS", "DejaVu Sans", Arial, sans-serif';
const FONT_SIZE = 80;
const LINE_H = 128;
const PAD_X = 60;
const ROTATION = -0.06;
const ANCHOR_Y = 0.46;
const CARET_X = 0.62;
const BLUR_SHIFT = 1800;
const COLORS = {
    fn: "#82aaff",
    id: "#f78c6c",
    str: "#c3e88d",
    p: "#c8d3f5",
    kw: "#c792ea",
    type: "#ffcb6b",
    cm: "#697098",
    plain: "#d6deeb",
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function hashString(text) {
    let h = 5381;
    for (let i = 0; i < text.length; i += 1)
        h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
    return h;
}
function formatClock(sec) {
    const total = Math.max(0, Math.round(sec));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
const TIME = "\\d+(?::\\d{1,2}){0,2}(?:\\.\\d+)?";
const RANGE_RE = new RegExp(`(?:^|\\s)(${TIME})\\s*(?:-|–|—|\\bto\\b)\\s*(${TIME})\\s*$`, "i");
function parseTimeToken(token) {
    const parts = String(token || "").trim().split(":");
    if (!parts.length || parts.length > 3)
        return NaN;
    let total = 0;
    for (const part of parts) {
        if (!/^\d+(?:\.\d+)?$/.test(part))
            return NaN;
        total = total * 60 + Number(part);
    }
    return total;
}
function parseClipRange(input) {
    const text = String(input || "").trim();
    const match = text.match(RANGE_RE);
    if (!match)
        return { query: text, start: null, end: null };
    const start = parseTimeToken(match[1]);
    const end = parseTimeToken(match[2]);
    if (Number.isNaN(start) || Number.isNaN(end))
        return { query: text, start: null, end: null };
    return { query: text.slice(0, match.index).trim(), start, end };
}
function checkClipLength(start, end) {
    if (!(end > start))
        return "The end time must be later than the start time.";
    const length = end - start;
    if (length > MAX_CLIP_SECONDS + 1e-6) {
        return `The video can be at most ${MAX_CLIP_SECONDS} seconds long, but you asked for ${Math.round(length)} seconds.`;
    }
    if (length < MIN_CLIP_SECONDS - 1e-6) {
        return `The video must be at least ${MIN_CLIP_SECONDS} seconds long.`;
    }
    return "";
}
const slug = (text) => String(text || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const SECONDS_PER_SYLLABLE = 0.55;
function syllables(word) {
    const cjk = (word.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu) || []).length;
    if (cjk)
        return cjk;
    if (!/[a-z]/.test(word))
        return Math.max(1, Math.ceil(word.length / 2));
    const groups = word.replace(/(?<=[^aeiouy])e$/, "").match(/[aeiouy]+/g);
    return Math.max(1, groups ? groups.length : 1);
}
// Times are relative to the clip and may be negative for a line that began before it.
function timeWords(line, startMs, nextMs) {
    if (line.words?.length) {
        const out = [];
        for (const w of line.words) {
            const parts = slug(w.text).split(" ").filter(Boolean);
            const chars = parts.join("").length;
            let at = w.startMs;
            for (const part of parts) {
                const next = at + (w.endMs - w.startMs) * (part.length / chars);
                out.push({ text: part, start: (at - startMs) / 1000, end: (next - startMs) / 1000 });
                at = next;
            }
        }
        if (out.length)
            return out;
    }
    // Line-level lyrics only: estimate how long the line is sung from its syllables.
    const parts = slug(line.text).split(" ").filter(Boolean);
    const weights = parts.map(syllables);
    const sum = weights.reduce((a, b) => a + b, 0);
    const sung = Math.min(sum * SECONDS_PER_SYLLABLE, Math.max(200, nextMs - line.timeStamp) / 1000 * 0.92);
    let at = (line.timeStamp - startMs) / 1000;
    return parts.map((text, i) => {
        const next = at + sung * (weights[i] / sum);
        const word = { text, start: at, end: next };
        at = next;
        return word;
    });
}
function selectLyricLines(parsedLrc, startSec, endSec) {
    const duration = endSec - startSec;
    const startMs = startSec * 1000;
    const endMs = endSec * 1000;
    const lines = [];
    for (let i = 0; i < parsedLrc.length; i += 1) {
        const { text, timeStamp } = parsedLrc[i];
        if (!slug(text))
            continue;
        const nextStamp = i + 1 < parsedLrc.length ? parsedLrc[i + 1].timeStamp : endMs;
        if (nextStamp <= startMs + 300 || timeStamp >= endMs)
            continue;
        const start = Math.max(0, (timeStamp - startMs) / 1000);
        const end = Math.min(duration, Math.max(nextStamp - startMs, timeStamp - startMs + 500) / 1000);
        if (end - start < 0.2)
            continue;
        const words = timeWords(parsedLrc[i], startMs, nextStamp);
        lines.push({ text: String(text).trim(), start, end, words });
    }
    return lines;
}
const T = (text, type) => ({ text, type });
function lyricToCode(text) {
    const words = slug(text).split(" ").filter(Boolean);
    if (!words.length)
        return [];
    const head = words[0];
    const method = words.slice(1, Math.min(words.length, 3)).join("_") || "continue";
    const args = words.slice(3).join("_");
    const tokens = [T(head, "id"), T(".", "p"), T(method, "fn"), T("(", "p")];
    if (args)
        tokens.push(T(`"${args}"`, "str"));
    tokens.push(T(");", "p"));
    return [{ indent: 1, tokens }];
}
function buildScript({ lyrics, title, artist, durationSec }) {
    const fnName = slug(title).split(" ").filter(Boolean).slice(0, 5).join("_") || "lyrics";
    const comment = ` ${[title, artist].filter(Boolean).join(" - ")}`.slice(0, 60);
    const lines = [
        { header: true, indent: 0, tokens: [T("use", "kw"), T(" lyrics::{", "p"), T("Song", "type"), T(", ", "p"), T("Artist", "type"), T("};", "p")] },
        { header: true, indent: 0, tokens: [T(comment, "cm")] },
        {
            header: true,
            indent: 0,
            tokens: [
                T("async", "kw"), T(" ", "plain"), T("fn", "kw"), T(" ", "plain"), T(fnName, "fn"), T("()", "p"),
                T(" -> ", "p"), T("Result", "type"), T("<()> {", "p"),
            ],
        },
    ];
    const entries = [];
    for (const lyric of lyrics) {
        const code = lyricToCode(lyric.text);
        if (!code.length)
            continue;
        const first = lines.length;
        for (const line of code)
            lines.push({ header: false, ...line });
        const total = code.reduce((n, l) => n + l.tokens.reduce((c, t) => c + t.text.length, 0), 0);
        const codeText = code[0].tokens.map((t) => t.text).join("");
        const keys = [];
        let cursor = 0;
        for (const word of lyric.words) {
            const at = codeText.indexOf(word.text, cursor);
            if (at < 0)
                continue;
            keys.push({ time: word.start, chars: cursor }, { time: word.end, chars: at + word.text.length });
            cursor = at + word.text.length;
        }
        if (!keys.length)
            keys.push({ time: lyric.start, chars: 0 }, { time: lyric.end, chars: total });
        const last = keys[keys.length - 1];
        keys.push({ time: last.time + 0.12, chars: total });
        const start = Math.max(0, keys[0].time);
        entries.push({ first, last: lines.length - 1, total, start, end: lyric.end, phrase: String(lyric.text || "").trim(), words: lyric.words || [], typeSeconds: Math.max(0.05, last.time + 0.12 - start), keys });
    }
    const closeIndex = lines.length;
    lines.push({ header: false, indent: 0, tokens: [T("}", "p")] });
    const lastDone = entries.length ? Math.max(...entries.map((e) => e.start + e.typeSeconds)) : 0;
    for (const line of lines) {
        line.text = line.tokens.map((t) => t.text).join("");
        line.length = line.text.length;
    }
    const enterTimes = lines.map(() => -Infinity);
    for (const entry of entries) {
        let offset = 0;
        for (let L = entry.first; L <= entry.last; L += 1) {
            enterTimes[L] = entry.start + entry.typeSeconds * (offset / entry.total);
            offset += lines[L].length;
        }
    }
    const zoomSeconds = clamp(durationSec * 0.18, 1.2, 2.8);
    const closeTime = Math.max(lastDone, durationSec - zoomSeconds);
    enterTimes[closeIndex] = closeTime;
    return { lines, entries, enterTimes, closeIndex, closeTime, zoomSeconds, durationSec, title, artist };
}
function charsAt(keys, t) {
    let chars = 0;
    for (let i = 0; i < keys.length; i += 1) {
        const key = keys[i];
        if (t >= key.time) {
            chars = key.chars;
            continue;
        }
        const prev = keys[i - 1];
        if (prev)
            chars = Math.floor(lerp(prev.chars, key.chars, (t - prev.time) / (key.time - prev.time)));
        break;
    }
    return chars;
}
function revealedAt(script, t) {
    const { lines, entries, closeIndex, closeTime } = script;
    const revealed = lines.map((l) => (l.header ? l.length : 0));
    for (const entry of entries) {
        if (t < entry.start)
            continue;
        let remaining = charsAt(entry.keys, t);
        for (let L = entry.first; L <= entry.last && remaining > 0; L += 1) {
            revealed[L] = Math.min(lines[L].length, remaining);
            remaining -= revealed[L];
        }
    }
    revealed[closeIndex] = t >= closeTime ? 1 : 0;
    return revealed;
}
function activeLineAt(script, t) {
    let active = 0;
    for (let L = 0; L < script.lines.length; L += 1) {
        if (script.enterTimes[L] <= t)
            active = L;
    }
    return active;
}
function rgba(hex, alpha) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
function createRenderer(ctx, script, options = {}) {
    const width = options.width || WIDTH;
    const height = options.height || HEIGHT;
    const { entries, durationSec } = script;
    const palette = [
        ["#050505", "#171315", "#4a101d"],
        ["#080808", "#242022", "#641b2b"],
        ["#030303", "#1b1718", "#3b0b17"],
        ["#0a0909", "#302629", "#741f32"],
    ];
    const clamp01 = (x) => clamp(x, 0, 1);
    const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
    const back = (x) => {
        x = clamp01(x);
        const c1 = 1.25, c3 = c1 + 1;
        return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    };
    const camera = { x: 0, y: 0, zoom: 1.025, rot: 0 };
    const fontFamily = '"Arial", "DejaVu Sans", sans-serif';
    const phraseCache = new Map();

    function layoutPhrase(phrase) {
        const words = String(phrase || "").trim().split(/\s+/).filter(Boolean);
        if (!words.length) return { words: [], fontSize: 72, lineGap: 86 };
        // Cache layouts: no repeated text measurement work on every frame.
        const cacheKey = phrase;
        if (phraseCache.has(cacheKey)) return phraseCache.get(cacheKey);
        let fontSize = phrase.length > 54 ? 48 : phrase.length > 40 ? 56 : phrase.length > 27 ? 66 : phrase.length > 17 ? 76 : 88;
        let rows = [];
        const maxWidth = width * 0.80;
        for (let attempt = 0; attempt < 16; attempt += 1) {
            ctx.font = `900 ${fontSize}px ${fontFamily}`;
            rows = [];
            let row = [], rowWidth = 0;
            for (const text of words) {
                const measured = ctx.measureText(text).width;
                const gap = row.length ? fontSize * 0.20 : 0;
                if (row.length && rowWidth + gap + measured > maxWidth) {
                    rows.push(row);
                    row = [];
                    rowWidth = 0;
                }
                row.push({ text, width: measured });
                rowWidth += (row.length > 1 ? gap : 0) + measured;
            }
            if (row.length) rows.push(row);
            const lineGap = fontSize * 1.28;
            const widest = Math.max(...rows.map(r => r.reduce((n, w, i) => n + w.width + (i ? fontSize * 0.20 : 0), 0)));
            if (rows.length <= 3 && rows.length * lineGap <= height * 0.58 && widest <= maxWidth) break;
            fontSize *= 0.88;
        }
        const lineGap = fontSize * 1.28;
        const totalH = rows.length * lineGap;
        const baseY = -totalH / 2 + lineGap / 2;
        const flat = [];
        rows.forEach((row, ri) => {
            const rowWidth = row.reduce((sum, w, i) => sum + w.width + (i ? fontSize * 0.20 : 0), 0);
            let x = -rowWidth / 2;
            row.forEach((word, wi) => {
                flat.push({ ...word, x: x + word.width / 2, y: baseY + ri * lineGap, row: ri, index: flat.length });
                x += word.width + fontSize * 0.20;
            });
        });
        const result = { words: flat, fontSize, lineGap };
        phraseCache.set(cacheKey, result);
        if (phraseCache.size > 80) phraseCache.delete(phraseCache.keys().next().value);
        return result;
    }

    function drawFrame(t, dt = 1 / FPS) {
        let idx = -1;
        for (let i = 0; i < entries.length; i += 1) {
            if (entries[i].start <= t) idx = i;
            else break;
        }
        const entry = idx >= 0 ? entries[idx] : null;
        const scene = Math.max(0, idx);
        const colors = palette[Math.floor(scene / 2) % palette.length];
        const phrase = entry?.phrase || "";
        const layout = entry ? layoutPhrase(phrase) : { words: [], fontSize: 72 };
        const words = layout.words;
        const localDuration = Math.max(0.7, (entry?.end || (entry?.start || 0) + 2) - (entry?.start || 0));

        // Match repeated lyric words in order, rather than repeatedly selecting the first match.
        const timings = [];
        let searchFrom = 0;
        for (let i = 0; i < words.length; i += 1) {
            let matchIndex = -1;
            for (let j = searchFrom; j < (entry?.words || []).length; j += 1) {
                if (slug(entry.words[j].text) === slug(words[i].text)) { matchIndex = j; break; }
            }
            if (matchIndex >= 0) {
                const match = entry.words[matchIndex];
                timings.push({ start: match.start, end: Math.max(match.start + 0.12, match.end) });
                searchFrom = matchIndex + 1;
            } else {
                const start = (entry?.start || 0) + (i / Math.max(1, words.length)) * localDuration * 0.68;
                timings.push({ start, end: start + Math.max(0.22, localDuration * 0.18) });
            }
        }

        let focusIndex = -1;
        if (entry && words.length) {
            // Prefer the word currently being sung; hold the nearest word in short gaps.
            let best = Infinity;
            timings.forEach((tm, i) => {
                const d = t < tm.start ? tm.start - t : t > tm.end ? t - tm.end : 0;
                if (d < best) { best = d; focusIndex = i; }
            });
        }
        const focus = focusIndex >= 0 ? words[focusIndex] : null;
        const tm = focus ? timings[focusIndex] : null;
        const kick = tm ? Math.sin(Math.PI * clamp01((t - tm.start) / Math.max(0.22, Math.min(0.62, (tm.end - tm.start) * 0.9)))) : 0;

        // Dramatic lyric-camera: pull back, push hard into a single word, then
        // travel sideways to the next word. All shot values are time-derived and eased.
        const wordAge = tm ? Math.max(0, t - tm.start) : 0;
        const wordSpan = tm ? Math.max(0.28, tm.end - tm.start) : 0.8;
        const shotPhase = clamp01(wordAge / Math.max(0.48, wordSpan));
        const shotIn = smooth(clamp01(shotPhase / 0.34));
        const shotOut = smooth(clamp01((shotPhase - 0.68) / 0.32));
        const punch = shotIn * (1 - shotOut);
        const wideShot = 1.10 + 0.035 * Math.sin(t * 0.65);
        const closeShot = 2.15 + 0.18 * Math.sin(t * 2.1 + Math.max(0, focusIndex) * 0.8);
        const targetZoom = focus ? lerp(wideShot, closeShot, punch) : wideShot;
        const driftX = Math.sin(t * 0.31) * 10 + Math.sin(t * 0.15 + 1.2) * 6;
        const driftY = Math.cos(t * 0.25) * 7;
        // Center the active word in frame during the close-up. The pan is eased
        // with a critically damped-style exponential interpolation below.
        const targetX = focus ? -focus.x * targetZoom + driftX : driftX;
        const targetY = focus ? -focus.y * targetZoom + driftY : driftY;
        const targetRot = (focus ? Math.sin(t * 0.82 + focusIndex * 0.63) * 0.045 : 0)
            + Math.sin(t * 0.19) * 0.012;
        const damping = 1 - Math.exp(-Math.max(0.001, dt) / 0.23);
        camera.x = lerp(camera.x, targetX, damping);
        camera.y = lerp(camera.y, targetY, damping);
        camera.zoom = lerp(camera.zoom, targetZoom, damping);
        camera.rot = lerp(camera.rot, targetRot, damping);

        const grad = ctx.createLinearGradient(width * (0.05 + 0.10 * Math.sin(t * 0.13)), 0, width * 0.92, height);
        grad.addColorStop(0, colors[0]); grad.addColorStop(0.56, colors[1]); grad.addColorStop(1, colors[2]);
        ctx.fillStyle = grad; ctx.fillRect(0, 0, width, height);
        const bx = width * (0.5 + 0.24 * Math.sin(t * 0.20));
        const by = height * (0.47 + 0.17 * Math.cos(t * 0.18));
        const bloom = ctx.createRadialGradient(bx, by, 0, bx, by, Math.min(width, height) * 0.43);
        bloom.addColorStop(0, "rgba(255,245,245,0.11)");
        bloom.addColorStop(0.42, "rgba(132,24,48,0.16)");
        bloom.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = bloom; ctx.fillRect(0, 0, width, height);

        for (let i = 0; i < 2; i += 1) {
            const x = ((i * 257 + t * (8 + i * 1.4)) % (width + 50)) - 25;
            const y = (i * 137 + Math.sin(t * 0.42 + i) * 28 + height) % height;
            ctx.globalAlpha = 0.10 + 0.045 * Math.sin(t * 0.9 + i);
            ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 1.5 + (i % 2), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;

        ctx.save();
        ctx.translate(width / 2 + camera.x, height / 2 + camera.y);
        ctx.rotate(camera.rot);
        ctx.scale(camera.zoom, camera.zoom);
        if (entry && words.length) {
            ctx.font = `900 ${layout.fontSize}px ${fontFamily}`;
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            words.forEach((word, i) => {
                const timing = timings[i];
                const age = t - timing.start;
                if (age < -0.035) return;
                // Keep previous words visible, but make each arrival brief and controlled.
                const enter = clamp01((age + 0.035) / 0.20);
                const exit = clamp01((entry.end - t) / 0.20);
                const alpha = Math.min(1, enter) * Math.min(1, exit);
                if (alpha <= 0.01) return;
                const pop = back(clamp01(age / 0.25));
                const active = i === focusIndex ? kick : 0;
                const scale = Math.max(0.02, pop) * (1 + 0.055 * active);
                const direction = i % 2 === 0 ? -1 : 1;
                const slide = (1 - smooth(clamp01(age / 0.24))) * 46;
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.translate(word.x + direction * slide, word.y + (1 - smooth(clamp01(age / 0.24))) * 18);
                ctx.rotate(direction * (1 - smooth(clamp01(age / 0.24))) * 0.055);
                ctx.scale(scale, scale);
                ctx.shadowColor = "rgba(5,3,20,0.48)";
                ctx.shadowBlur = 6;
                ctx.shadowOffsetY = 4;
                if (i === focusIndex) {
                    // Occasional maroon bloom pulse on the currently sung word.
                    const glowPulse = 0.45 + 0.55 * Math.sin(Math.PI * clamp01((t - timing.start) / Math.max(0.22, timing.end - timing.start)));
                    ctx.globalAlpha = alpha * (0.55 + glowPulse * 0.45);
                    ctx.shadowColor = `rgba(170,24,55,${0.42 + glowPulse * 0.38})`;
                    ctx.shadowBlur = 18 + glowPulse * 16;
                    ctx.fillStyle = "#ffffff";
                    ctx.fillText(word.text, 0, 0);
                }
                ctx.shadowColor = "rgba(0,0,0,0.62)";
                ctx.shadowBlur = 5;
                ctx.shadowOffsetY = 3;
                ctx.globalAlpha = alpha;
                ctx.fillStyle = i === focusIndex ? "#ffffff" : "#eeeeee";
                ctx.fillText(word.text, 0, 0);
                ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
                ctx.lineWidth = 1;
                ctx.strokeStyle = i === focusIndex ? "rgba(255,235,238,0.38)" : "rgba(255,255,255,0.16)";
                ctx.strokeText(word.text, 0, 0);
                ctx.restore();
            });
        } else {
            ctx.font = `800 64px ${fontFamily}`;
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillStyle = "#fff"; ctx.fillText("♪", 0, 0);
        }
        ctx.restore();

        const progress = clamp01(t / durationSec);
        ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(26, height - 25, width - 52, 2);
        ctx.fillStyle = "rgba(255,255,255,0.88)"; ctx.fillRect(26, height - 25, (width - 52) * progress, 2);
        const fadeIn = clamp01(t / 0.35), fadeOut = clamp01((durationSec - t) / 0.55);
        ctx.globalAlpha = 1 - Math.min(fadeIn, fadeOut);
        ctx.fillStyle = "#080612"; ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1;
    }
    return { drawFrame };
}
function rawPixels(canvas, ctx) {
    if (typeof canvas.data === "function")
        return Buffer.from(canvas.data());
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return Buffer.from(image.data.buffer, image.data.byteOffset, image.data.byteLength);
}
async function renderLyricsVideo({ createCanvas, audioPath, outputPath, startSec, durationSec, script, coverUrl, blur = true, timeoutMs = 6 * 60 * 1000 }) {
    const { spawn } = require("child_process");
    if (!coverUrl)
        throw new Error("The track's original music cover art is unavailable.");
    let coverImage;
    try {
        const response = await fetch(coverUrl, { signal: AbortSignal.timeout(10000) });
        if (!response.ok)
            throw new Error(`cover request returned HTTP ${response.status}`);
        const contentType = response.headers.get("content-type") || "";
        if (!contentType.toLowerCase().startsWith("image/"))
            throw new Error("cover URL did not return an image");
        const coverBuffer = Buffer.from(await response.arrayBuffer());
        if (!coverBuffer.length || coverBuffer.length > 8 * 1024 * 1024)
            throw new Error("cover image is empty or too large");
        coverImage = await loadImage(coverBuffer);
    }
    catch (error) {
        throw new Error(`Could not load the original music cover art: ${error.message}`);
    }
    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext("2d");
    ctx.scale(WIDTH / BASE_WIDTH, HEIGHT / BASE_HEIGHT);
    const renderer = createRenderer(ctx, script, {
        blur,
        title: script.title,
        coverImage,
        width: BASE_WIDTH,
        height: BASE_HEIGHT,
    });
    const totalFrames = Math.round(durationSec * FPS);
    const fadeOutStart = Math.max(0, durationSec - 1);
    const ffmpeg = spawn("ffmpeg", [
        "-hide_banner", "-loglevel", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${WIDTH}x${HEIGHT}`, "-r", String(FPS), "-i", "pipe:0",
        "-i", audioPath,
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-preset", "veryfast", "-tune", "animation",
        "-crf", "29", "-maxrate", "1100k", "-bufsize", "2200k",
        "-profile:v", "high", "-level", "3.2", "-threads", "2", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "56k",
        "-af", `atrim=start=${startSec}:duration=${durationSec},asetpts=PTS-STARTPTS,afade=t=in:d=0.45:curve=tri,afade=t=out:st=${fadeOutStart}:d=1.2:curve=tri`,
        "-t", String(durationSec), "-movflags", "+faststart", outputPath,
    ], { stdio: ["pipe", "ignore", "pipe"] });
    let stderr = "";
    ffmpeg.stderr.on("data", (chunk) => {
        stderr = (stderr + chunk).slice(-4000);
    });
    const finished = new Promise((resolve, reject) => {
        ffmpeg.on("error", reject);
        ffmpeg.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with code ${code}: ${stderr.trim()}`))));
    });
    finished.catch(() => { });
    ffmpeg.stdin.on("error", () => { });
    const timer = setTimeout(() => ffmpeg.kill("SIGKILL"), timeoutMs);
    try {
        for (let i = 0; i < totalFrames; i += 1) {
            renderer.drawFrame(i / FPS, 1 / FPS);
            if (!ffmpeg.stdin.write(rawPixels(canvas, ctx))) {
                await Promise.race([new Promise((resolve) => ffmpeg.stdin.once("drain", resolve)), finished]);
            }
            if (i % 20 === 19)
                await new Promise((resolve) => setImmediate(resolve));
        }
        ffmpeg.stdin.end();
        await finished;
    }
    catch (err) {
        ffmpeg.kill("SIGKILL");
        throw err;
    }
    finally {
        clearTimeout(timer);
    }
}
const motion = {
    WIDTH, HEIGHT, FPS, MAX_CLIP_SECONDS, MIN_CLIP_SECONDS, formatClock, parseClipRange,
    checkClipLength, selectLyricLines, buildScript, renderLyricsVideo,
};
const DEFAULT_CLIP_SECONDS = 30;
const LYRICS_LOOKUP_TIMEOUT = 12_000;
let busy = false;
const play = (() => {
    const axios = require("axios");
    const crypto = require("crypto");
    const logger = console;
    const YT_URL_RE = /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/i;
    const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
    const SEARCH_TIMEOUT = 15_000;
    const PROVIDER_TIMEOUT = 40_000;
    const DOWNLOAD_TIMEOUT = 60_000;
    const RETRY_COUNT = 2;
    const RETRY_DELAY = 900;
    const MAX_DURATION_SECONDS = 22 * 60;
    const LYRICS_TIMEOUT = 10_000;
    const LYRICS_AUDIO_TOLERANCE = 2;
    const LYRICS_END_SLACK_SECONDS = 3;
    const LRCLIB_URL = "https://lrclib.net/api";
    const YTM_URL = "https://music.youtube.com/youtubei/v1";
    const YTM_HL = process.env.YTM_HL || "en";
    const YTM_GL = process.env.YTM_GL || "US";
    const YTM_COOKIE = process.env.YTM_COOKIE || "";
    const BETTERLYRICS_URL = "https://lyrics-api.boidu.dev/getLyrics";
    const UNISON_URL = "https://unison.boidu.dev/lyrics";
    const LYRICS_PROVIDER_TIMEOUT = 8_000;
    const SAVETUBE_AES_KEY = "C5D58EF67A7584E4A29F6C35BBC4EB12";
    const http = axios.create({
        headers: { "user-agent": UA },
    });
    function sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
    function durationToSeconds(text) {
        if (!text)
            return null;
        const parts = text.split(":").map(Number);
        if (!parts.length || parts.some((n) => Number.isNaN(n)))
            return null;
        return parts.reduce((acc, n) => acc * 60 + n, 0);
    }
    function normalizeForMatch(text) {
        return String(text || "")
            .normalize("NFKD")
            .toLocaleLowerCase()
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/\(.*?\)|\[.*?\]/g, " ")
            .replace(/[^\p{L}\p{N}\s]/gu, " ")
            .replace(/\s+/g, " ")
            .trim();
    }
    async function withRetry(fn, signal, retries = RETRY_COUNT) {
        let lastErr;
        for (let attempt = 0; attempt <= retries; attempt++) {
            if (signal?.aborted)
                throw new Error("aborted");
            try {
                return await fn(signal);
            }
            catch (err) {
                lastErr = err;
                if (signal?.aborted)
                    throw err;
                if (attempt < retries)
                    await sleep(RETRY_DELAY * (attempt + 1));
            }
        }
        throw lastErr;
    }
    function normalizeSearchMatch(text) {
        return String(text || "")
            .normalize("NFKD")
            .toLocaleLowerCase()
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[‘’'`]/g, "")
            .replace(/[^\p{L}\p{N}\s]/gu, " ")
            .replace(/\s+/g, " ")
            .trim();
    }
    function editDistanceAtMostOne(a, b) {
        if (a === b)
            return true;
        if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5)
            return false;
        let i = 0;
        let j = 0;
        let edits = 0;
        while (i < a.length && j < b.length) {
            if (a[i] === b[j]) {
                i++;
                j++;
                continue;
            }
            if (++edits > 1)
                return false;
            if (a.length > b.length)
                i++;
            else if (b.length > a.length)
                j++;
            else {
                if (i + 1 < a.length && j + 1 < b.length &&
                    a[i] === b[j + 1] && a[i + 1] === b[j]) {
                    i += 2;
                    j += 2;
                }
                else {
                    i++;
                    j++;
                }
            }
        }
        if (i < a.length || j < b.length)
            edits++;
        return edits <= 1;
    }
    function hasMatchingToken(token, tokens) {
        return tokens.some((item) => editDistanceAtMostOne(token, item));
    }
    function scoreSearchCandidate(query, candidate) {
        const q = normalizeSearchMatch(query);
        const rawTitle = normalizeSearchMatch(candidate?.title || "");
        const title = rawTitle;
        const artist = normalizeSearchMatch(candidate?.artist || candidate?.channel || "");
        if (!q || !title)
            return -1;
        const qTokens = [...new Set(q.split(" ").filter((x) => x.length > 1))];
        const titleTokens = [...new Set(title.split(" ").filter(Boolean))];
        const allTokens = [...new Set(`${title} ${artist}`.split(" ").filter(Boolean))];
        if (!qTokens.length)
            return -1;
        const titleHits = qTokens.filter((token) => hasMatchingToken(token, titleTokens)).length;
        const allHits = qTokens.filter((token) => hasMatchingToken(token, allTokens)).length;
        const titleCoverage = titleHits / qTokens.length;
        const totalCoverage = allHits / qTokens.length;
        if (titleCoverage < 0.50 || totalCoverage < 0.95)
            return -1;
        const exactTitle = title === q ? 1 : 0;
        const artistBonus = artist && qTokens.some((token) => hasMatchingToken(token, artist.split(" "))) ? 0.08 : 0;
        const durationBonus = candidate?.durationSec ? 0.01 : 0;
        return totalCoverage * 0.7 + titleCoverage * 0.2 + exactTitle * 0.09 + artistBonus + durationBonus;
    }
    async function searchYoutube(query, signal, returnAll = false) {
        const directId = query.match(YT_URL_RE)?.[1];
        if (directId) {
            return {
                id: directId,
                url: `https://www.youtube.com/watch?v=${directId}`,
                title: null,
                channel: null,
                duration: null,
                thumbnail: null,
            };
        }
        const { data: html } = await http.get("https://www.youtube.com/results", {
            params: { search_query: query, hl: "en", gl: "US" },
            timeout: SEARCH_TIMEOUT,
            signal,
            headers: {
                accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
                "accept-language": "en-US,en;q=0.9",
                cookie: "CONSENT=YES+1; PREF=hl=en&gl=US;",
            },
        });
        const match = html.match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s) ||
            html.match(/var ytInitialData\s*=\s*(\{.+?\});/s) ||
            html.match(/window\["ytInitialData"\]\s*=\s*(\{.+?\});/s);
        if (!match) {
            if (/consent\.youtube\.com|Before you continue/i.test(html)) {
                throw new Error("blocked by YouTube consent page");
            }
            throw new Error("failed to load YouTube search results");
        }
        let json;
        try {
            json = JSON.parse(match[1]);
        }
        catch {
            throw new Error("failed to parse YouTube search results");
        }
        const contents = json?.contents?.twoColumnSearchResultsRenderer?.primaryContents
            ?.sectionListRenderer?.contents?.[0]?.itemSectionRenderer?.contents || [];
        const candidates = [];
        for (const c of contents) {
            const d = c?.videoRenderer;
            if (!d?.videoId)
                continue;
            const title = d.title?.runs?.map((r) => r.text).join("") || "";
            candidates.push({
                id: d.videoId,
                url: `https://www.youtube.com/watch?v=${d.videoId}`,
                title: title || null,
                channel: d.ownerText?.runs?.[0]?.text || null,
                duration: d.lengthText?.simpleText || null,
                thumbnail: d.thumbnail?.thumbnails?.slice(-1)[0]?.url || null,
            });
            if (candidates.length >= 10)
                break;
        }
        if (!candidates.length) {
            throw new Error(`no YouTube results found for "${query}"`);
        }
        const withinLimit = candidates.filter((c) => {
            const seconds = durationToSeconds(c.duration);
            return seconds === null || seconds <= MAX_DURATION_SECONDS;
        });
        if (!withinLimit.length) {
            throw new Error(`all results exceed duration limit`);
        }
        const ranked = withinLimit
            .map((candidate) => ({ candidate, score: scoreSearchCandidate(query, candidate) }))
            .filter((item) => item.score >= 0)
            .sort((a, b) => b.score - a.score);
        if (!ranked.length) {
            throw new Error(`no confidently matching YouTube result for "${query}"`);
        }
        return returnAll ? ranked.slice(0, 8).map((item) => item.candidate) : ranked[0].candidate;
    }
    function ytmPageType(run) {
        return run?.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs
            ?.browseEndpointContextMusicConfig?.pageType;
    }
    function parseYtmItem(item) {
        const runsOf = (col) => col?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
        const flex = item.flexColumns || [];
        const titleRuns = runsOf(flex[0]);
        const title = titleRuns.map((r) => r.text).join("").trim();
        const videoId = item.playlistItemData?.videoId ||
            titleRuns.find((r) => r.navigationEndpoint?.watchEndpoint?.videoId)?.navigationEndpoint
                .watchEndpoint.videoId ||
            item.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
                ?.playNavigationEndpoint?.watchEndpoint?.videoId;
        if (!videoId || !title)
            return null;
        const metaRuns = flex.slice(1).flatMap(runsOf);
        const artists = metaRuns
            .filter((r) => ["MUSIC_PAGE_TYPE_ARTIST", "MUSIC_PAGE_TYPE_USER_CHANNEL"].includes(ytmPageType(r)))
            .map((r) => r.text.trim())
            .filter(Boolean);
        const album = metaRuns.find((r) => ytmPageType(r) === "MUSIC_PAGE_TYPE_ALBUM")?.text?.trim() || null;
        if (!artists.length) {
            const first = [];
            for (const r of metaRuns) {
                if (/^\s*[•·‧]\s*$/.test(r.text))
                    break;
                first.push(r.text);
            }
            const text = first.join("").trim();
            if (text && !/^(song|video|episode)$/i.test(text))
                artists.push(...text.split(/\s*(?:,|&)\s*/).filter(Boolean));
        }
        const durationText = [...metaRuns].reverse().map((r) => r.text.trim()).find((t) => /^\d{1,2}:\d{2}(?::\d{2})?$/.test(t)) || null;
        let thumbnail = item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url || null;
        if (thumbnail && /googleusercontent\.com|ggpht\.com/.test(thumbnail)) {
            thumbnail = thumbnail.replace(/=w\d+-h\d+[^/]*$/, "=w544-h544-l90-rj");
        }
        return {
            id: videoId,
            url: `https://www.youtube.com/watch?v=${videoId}`,
            title,
            channel: artists.join(", ") || null,
            artist: artists[0] || null,
            album,
            duration: durationText,
            durationSec: durationText ? durationToSeconds(durationText) : null,
            thumbnail,
            source: "ytmusic",
        };
    }
    const YTM_ARTIST_PAGES = ["MUSIC_PAGE_TYPE_ARTIST", "MUSIC_PAGE_TYPE_USER_CHANNEL"];
    function ytmRunsText(runs) {
        return (runs || []).map((r) => r.text).join("").trim();
    }
    function ytmSections(json) {
        return (json?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer
            ?.contents ||
            json?.contents?.sectionListRenderer?.contents ||
            []);
    }
    function ytmNavPageType(nav) {
        return nav?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig
            ?.pageType;
    }
    function ytmCardNav(card) {
        return card?.onTap || card?.title?.runs?.[0]?.navigationEndpoint;
    }
    function ytmCardIsArtist(card) {
        return YTM_ARTIST_PAGES.includes(ytmNavPageType(ytmCardNav(card)));
    }
    function ytmThumb(url) {
        if (url && /googleusercontent\.com|ggpht\.com/.test(url)) {
            return url.replace(/=w\d+-h\d+[^/]*$/, "=w544-h544-l90-rj");
        }
        return url || null;
    }
    function parseYtmCard(card) {
        const title = ytmRunsText(card.title?.runs);
        const videoId = ytmCardNav(card)?.watchEndpoint?.videoId;
        if (!videoId || !title)
            return null;
        const runs = card.subtitle?.runs || [];
        const artists = runs
            .filter((r) => YTM_ARTIST_PAGES.includes(ytmPageType(r)))
            .map((r) => r.text.trim())
            .filter(Boolean);
        const album = runs.find((r) => ytmPageType(r) === "MUSIC_PAGE_TYPE_ALBUM")?.text?.trim() || null;
        if (!artists.length) {
            const segments = [[]];
            for (const r of runs) {
                if (/^\s*[•·‧]\s*$/.test(r.text))
                    segments.push([]);
                else
                    segments[segments.length - 1].push(r.text);
            }
            const guess = (segments[1] || []).join("").trim();
            if (guess && !/^\d{1,2}:\d{2}/.test(guess))
                artists.push(...guess.split(/\s*(?:,|&)\s*/).filter(Boolean));
        }
        const durationText = [...runs].reverse().map((r) => r.text.trim()).find((t) => /^\d{1,2}:\d{2}(?::\d{2})?$/.test(t)) || null;
        const thumbnail = ytmThumb(card.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url);
        return {
            id: videoId,
            url: `https://www.youtube.com/watch?v=${videoId}`,
            title,
            channel: artists.join(", ") || null,
            artist: artists[0] || null,
            album,
            duration: durationText,
            durationSec: durationText ? durationToSeconds(durationText) : null,
            thumbnail,
            source: "ytmusic",
        };
    }
    function ytmSearchHeaders() {
        const headers = {
            "content-type": "application/json",
            origin: "https://music.youtube.com",
            referer: "https://music.youtube.com/",
            "x-origin": "https://music.youtube.com",
            cookie: "CONSENT=YES+1; SOCS=CAI",
        };
        if (YTM_COOKIE) {
            const sapisid = YTM_COOKIE.match(/(?:^|;\s*)SAPISID=([^;]+)/)?.[1] ||
                YTM_COOKIE.match(/(?:^|;\s*)__Secure-3PAPISID=([^;]+)/)?.[1];
            headers.cookie = YTM_COOKIE;
            if (sapisid) {
                const ts = Math.floor(Date.now() / 1000);
                const hash = crypto
                    .createHash("sha1")
                    .update(`${ts} ${sapisid} https://music.youtube.com`)
                    .digest("hex");
                headers.authorization = `SAPISIDHASH ${ts}_${hash}`;
                headers["x-goog-authuser"] = "0";
            }
        }
        return headers;
    }
    function findStringByKey(node, key) {
        if (Array.isArray(node)) {
            for (const n of node) {
                const r = findStringByKey(n, key);
                if (r)
                    return r;
            }
        }
        else if (node && typeof node === "object") {
            for (const [k, v] of Object.entries(node)) {
                if (k === key && typeof v === "string")
                    return v;
                const r = findStringByKey(v, key);
                if (r)
                    return r;
            }
        }
        return null;
    }
    function ytmItemKind(entry, shelfTitle) {
        if (/^(songs?|tracks?)$/i.test(shelfTitle))
            return "song";
        if (/^videos?$/i.test(shelfTitle))
            return "video";
        if (shelfTitle)
            return null;
        const label = entry?.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.text?.trim();
        if (/^song$/i.test(label || ""))
            return "song";
        if (/^video$/i.test(label || ""))
            return "video";
        const type = findStringByKey(entry, "musicVideoType") || "";
        if (/_ATV$/.test(type))
            return "song";
        if (/_(OMV|UGC|OFFICIAL_SOURCE_MUSIC)$/.test(type))
            return "video";
        return null;
    }
    async function searchYtMusic(query, signal) {
        const d = new Date(Date.now() - 24 * 3600 * 1000);
        const pad = (n) => String(n).padStart(2, "0");
        const clientVersion = `1.${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}.01.00`;
        const { data: json } = await http.post(`${YTM_URL}/search`, {
            context: { client: { clientName: "WEB_REMIX", clientVersion, hl: YTM_HL, gl: YTM_GL }, user: {} },
            query,
        }, {
            params: { prettyPrint: false },
            timeout: SEARCH_TIMEOUT,
            signal,
            headers: ytmSearchHeaders(),
        });
        const songsShelf = [];
        const videosShelf = [];
        const cardRelated = [];
        let topCard = null;
        const walk = (node, shelfTitle = "") => {
            if (Array.isArray(node))
                return node.forEach((n) => walk(n, shelfTitle));
            if (!node || typeof node !== "object")
                return undefined;
            for (const [key, value] of Object.entries(node)) {
                if (key === "musicCardShelfRenderer") {
                    const top = parseYtmCard(value);
                    if (top)
                        topCard = { ...top, pickedFrom: "top-card" };
                    const cardArtist = ytmCardIsArtist(value) ? ytmRunsText(value.title?.runs) : null;
                    for (const entry of value.contents || []) {
                        const item = parseYtmItem(entry?.musicResponsiveListItemRenderer || {});
                        if (!item)
                            continue;
                        if (!item.artist && cardArtist) {
                            item.artist = cardArtist;
                            item.channel = cardArtist;
                        }
                        cardRelated.push({ ...item, pickedFrom: "top-related" });
                    }
                }
                else if (key === "musicShelfRenderer") {
                    walk(value?.contents, ytmRunsText(value?.title?.runs));
                }
                else if (key === "musicResponsiveListItemRenderer") {
                    const kind = ytmItemKind(value, shelfTitle);
                    const item = kind ? parseYtmItem(value) : null;
                    if (item) {
                        const list = kind === "song" ? songsShelf : videosShelf;
                        list.push({ ...item, pickedFrom: `${kind === "song" ? "songs" : "videos"}-shelf #${list.length + 1}` });
                    }
                }
                else {
                    walk(value, shelfTitle);
                }
            }
            return undefined;
        };
        walk(ytmSections(json));
        if (!songsShelf.length) {
            throw new Error(`no matching item in the YouTube Music Tracks shelf for "${query}"`);
        }
        logger.debug(`[play] YT Music layout: sections=[${ytmSections(json).map((x) => Object.keys(x || {})[0]).join(",")}] ` +
            `songs=${songsShelf.length} related=${cardRelated.length} card=${topCard ? 1 : 0} videos=${videosShelf.length}`);
        const candidates = songsShelf;
        const seen = new Set();
        const playable = candidates
            .filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)))
            .filter((c) => c.durationSec === null || c.durationSec <= MAX_DURATION_SECONDS)
            .map((candidate) => ({ candidate, score: scoreSearchCandidate(query, candidate) }))
            .filter((item) => item.score >= 0)
            .sort((a, b) => b.score - a.score);
        if (!playable.length)
            throw new Error(`no confidently matching YouTube Music Tracks item for "${query}"`);
        logger.debug("[play] YT Music matched candidates:", playable.slice(0, 5).map(({ candidate, score }) => `${candidate.pickedFrom} [${score.toFixed(2)}]: ${candidate.channel || "?"} - ${candidate.title}`).join(" | "));
        return playable.slice(0, 8).map(({ candidate }) => candidate);
    }
    async function getYoutubeSuggestions(query, signal) {
        try {
            const { data } = await http.get("https://suggestqueries.google.com/complete/search", {
                params: { client: "firefox", ds: "yt", q: query }, timeout: 5000, signal,
            });
            return Array.isArray(data?.[1]) ? data[1].filter((x) => typeof x === "string" && x.trim()).slice(0, 4) : [];
        }
        catch (_) {
            return [];
        }
    }
    async function searchYtMusicCandidates(query, signal) {
        const suggestions = (await getYoutubeSuggestions(query, signal)).slice(0, 2);
        const queries = [...new Set([query, ...suggestions, `${query} lyrics`])].slice(0, 4);
        const unique = new Map();
        for (const q of queries) {
            try {
                const items = await searchYtMusic(q, signal);
                for (const item of items)
                    if (!unique.has(item.id))
                        unique.set(item.id, { ...item, searchQuery: q });
            }
            catch (e) {
                logger.debug(`[play] YT Music candidate search skipped (${q}): ${e.message}`);
            }
        }
        for (const q of queries.slice(1, 3)) {
            try {
                const items = await searchYoutube(q, signal, true);
                for (const item of items)
                    if (item?.id && !unique.has(item.id)) {
                        unique.set(item.id, { ...item, artist: item.channel || null, source: "youtube-search", pickedFrom: "YouTube suggestion search", searchQuery: q });
                    }
            }
            catch (e) {
                logger.debug(`[play] YouTube suggestion search skipped (${q}): ${e.message}`);
            }
        }
        return [...unique.values()]
            .map((candidate) => ({ candidate, score: Math.max(scoreSearchCandidate(query, candidate), scoreSearchCandidate(`${query} lyrics`, candidate)) }))
            .filter((x) => x.score >= 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 8)
            .map((x) => x.candidate);
    }
    async function azbryRequest(rawQuery, signal) {
        const { data: json } = await http.get("https://api.azbry.com/api/download/ytplay2", {
            params: { q: rawQuery },
            timeout: PROVIDER_TIMEOUT,
            signal,
        });
        if (!json?.status || !json?.result?.download) {
            throw new Error(json?.result?.message || json?.message || "no result");
        }
        const r = json.result;
        return {
            title: r.title || null,
            channel: r.channel || null,
            thumbnail: r.thumbnail || null,
            duration: r.duration || null,
            downloadUrl: r.download,
            format: r.format || "mp3",
        };
    }
    function azbryProvider(rawQuery, signal) {
        return withRetry((s) => azbryRequest(rawQuery, s), signal);
    }
    function decryptSavetube(base64) {
        const raw = Buffer.from(base64, "base64");
        const iv = raw.subarray(0, 16);
        const encrypted = raw.subarray(16);
        const key = Buffer.from(SAVETUBE_AES_KEY, "hex");
        const decipher = crypto.createDecipheriv("aes-128-cbc", key, iv);
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
        return JSON.parse(decrypted.toString("utf8"));
    }
    async function savetubeRequest(videoUrl, signal, quality = "128") {
        const { data: cdnData } = await http.get("https://media.savetube.vip/api/random-cdn", { timeout: SEARCH_TIMEOUT, signal });
        const cdn = cdnData?.cdn;
        if (!cdn)
            throw new Error("no CDN available");
        const { data: infoRes } = await http.post(`https://${cdn}/v2/info`, { url: videoUrl }, { timeout: PROVIDER_TIMEOUT, signal });
        if (!infoRes?.status)
            throw new Error(infoRes?.message || "failed to fetch info");
        const info = decryptSavetube(infoRes.data);
        const { data: dl } = await http.post(`https://${cdn}/download`, { downloadType: "audio", quality, key: info.key }, { timeout: PROVIDER_TIMEOUT, signal });
        const downloadUrl = dl?.data?.downloadUrl;
        if (!downloadUrl)
            throw new Error("no download URL returned");
        return {
            title: info.title || null,
            thumbnail: info.thumbnail || null,
            duration: info.durationLabel || null,
            downloadUrl,
            format: "mp3",
        };
    }
    function savetubeProvider(videoUrl, signal) {
        return withRetry((s) => savetubeRequest(videoUrl, s), signal);
    }
    async function ytmp3ingRequest(videoUrl, signal) {
        const homeRes = await http.get("https://ytmp3.ing/", {
            timeout: SEARCH_TIMEOUT,
            signal,
            validateStatus: () => true,
        });
        if (homeRes.status !== 200) {
            throw new Error(`homepage returned status ${homeRes.status}`);
        }
        const cookie = (homeRes.headers["set-cookie"] || []).join("; ");
        const csrf = homeRes.data.match(/value="([^"]+)"/)?.[1];
        if (!csrf)
            throw new Error("failed to get CSRF token");
        const boundary = "----WebKitFormBoundaryAzbry";
        const body = `${boundary}\r\nContent-Disposition: form-data; name="url"\r\n\r\n${videoUrl}\r\n${boundary}--\r\n`;
        const audioRes = await http.post("https://ytmp3.ing/audio", body, {
            headers: {
                "content-type": `multipart/form-data; boundary=${boundary}`,
                "x-csrftoken": csrf,
                cookie,
            },
            timeout: PROVIDER_TIMEOUT,
            signal,
            validateStatus: () => true,
        });
        if (audioRes.status !== 200) {
            throw new Error(`/audio endpoint status ${audioRes.status}`);
        }
        const res = audioRes.data;
        if (!res?.url)
            throw new Error("no result returned");
        const downloadUrl = Buffer.from(res.url, "base64").toString("utf-8");
        return {
            title: res.filename || null,
            downloadUrl,
            format: "mp3",
        };
    }
    function ytmp3ingProvider(videoUrl, signal) {
        return withRetry((s) => ytmp3ingRequest(videoUrl, s), signal);
    }
    async function raceProviders(tasks) {
        if (!tasks.length)
            throw new Error("no providers available");
        const controllers = tasks.map((task) => task.controller || new AbortController());
        const errors = [];
        let settledIndex = -1;
        const attempts = tasks.map((task, i) => task
            .fn(controllers[i].signal)
            .then((result) => {
            if (!result?.downloadUrl)
                throw new Error("empty download URL");
            if (settledIndex === -1) {
                settledIndex = i;
                controllers.forEach((c, j) => {
                    if (j !== i)
                        c.abort();
                });
            }
            return { provider: task.name, ...result };
        })
            .catch((err) => {
            errors.push(`${task.name}: ${err.message}`);
            throw err;
        }));
        try {
            return await Promise.any(attempts);
        }
        catch {
            throw new Error(`All providers failed:\n- ${errors.join("\n- ")}`);
        }
    }
    function toSeconds(value) {
        if (value == null)
            return null;
        if (typeof value === "number")
            return Number.isFinite(value) ? Math.round(value) : null;
        const text = String(value).trim();
        if (text.includes(":"))
            return durationToSeconds(text);
        const n = Number(text);
        return Number.isFinite(n) ? Math.round(n) : null;
    }
    function cleanTrackText(text) {
        return (text || "")
            .replace(/\(.*?\)|\[.*?\]|【.*?】/g, " ")
            .replace(/\b(official|lyrics?|lyric video|music video|video|audio|mv|hd|4k|visualizer)\b/gi, " ")
            .replace(/\s+(?:feat|ft)\.?\s.*$/i, " ")
            .replace(/\s+/g, " ")
            .trim();
    }
    function guessArtistAndTrack(rawTitle, channel) {
        const cleanedTitle = cleanTrackText(rawTitle);
        const cleanChannel = (channel || "")
            .replace(/\s*-\s*Topic$/i, "")
            .replace(/VEVO$/i, "")
            .replace(/\s*official$/i, "")
            .trim();
        const m = cleanedTitle.match(/^(.+?)\s+[-–—]\s+(.+)$/);
        if (m)
            return { artist: m[1].trim(), track: m[2].trim() };
        return { artist: cleanChannel === "-" ? "" : cleanChannel, track: cleanedTitle };
    }
    function lyricsHaveContent(item) {
        return !!item && !item.instrumental && !!(item.syncedLyrics || item.plainLyrics);
    }
    function lyricsCoreTitle(value) {
        return normalizeForMatch(String(value || "")
            .replace(/[\(\[]\s*(?:feat\.?|ft\.?|featuring|with)\b[^)\]]*[)\]]/gi, " ")
            .replace(/\s+\b(?:feat\.?|ft\.?|featuring)\b.*$/i, " ")
            .replace(/\s+-\s+(?:remaster(?:ed)?|live|acoustic|radio edit|extended mix).*$/i, " "));
    }
    function splitArtistTokens(value) {
        return normalizeForMatch(value)
            .split(/[,/&+]|\b(?:feat\.?|ft\.?|featuring|with|and|x)\b/)
            .map((part) => part.trim())
            .filter(Boolean);
    }
    function lyricsArtistMatches(target, candidate) {
        const a = normalizeForMatch(target);
        const b = normalizeForMatch(candidate);
        if (!a)
            return true;
        if (!b)
            return false;
        if (a === b)
            return true;
        const left = splitArtistTokens(target);
        const right = splitArtistTokens(candidate);
        return left.length > 0 && right.length > 0 && left.every((x) => right.includes(x));
    }
    function lyricsTitleMatches(target, candidate) {
        const a = normalizeForMatch(target);
        const b = normalizeForMatch(candidate);
        if (!a || !b)
            return false;
        return a === b || (!!lyricsCoreTitle(target) && lyricsCoreTitle(target) === lyricsCoreTitle(candidate));
    }
    function pickBestLyrics(list, durationSec, opts = {}) {
        const { track = null, artist = null, album = null } = opts;
        const candidates = (list || []).filter((item) => {
            if (!lyricsHaveContent(item) || item.instrumental)
                return false;
            const candidateTitle = item.trackName || item.name || "";
            const candidateArtist = item.artistName || "";
            if (track && !lyricsTitleMatches(track, candidateTitle))
                return false;
            if (artist && !lyricsArtistMatches(artist, candidateArtist))
                return false;
            if (durationSec) {
                if (typeof item.duration !== "number" || !Number.isFinite(item.duration))
                    return false;
                const toleranceSec = Number.isFinite(opts.toleranceSec) ? opts.toleranceSec : LYRICS_AUDIO_TOLERANCE;
                if (Math.abs(item.duration - durationSec) > toleranceSec)
                    return false;
            }
            return true;
        });
        candidates.sort((a, b) => {
            const titleA = normalizeForMatch(a.trackName || a.name) === normalizeForMatch(track || "");
            const titleB = normalizeForMatch(b.trackName || b.name) === normalizeForMatch(track || "");
            if (titleA !== titleB)
                return titleA ? -1 : 1;
            const artistA = normalizeForMatch(a.artistName) === normalizeForMatch(artist || "");
            const artistB = normalizeForMatch(b.artistName) === normalizeForMatch(artist || "");
            if (artistA !== artistB)
                return artistA ? -1 : 1;
            const albumA = album && normalizeForMatch(a.albumName) === normalizeForMatch(album);
            const albumB = album && normalizeForMatch(b.albumName) === normalizeForMatch(album);
            if (albumA !== albumB)
                return albumA ? -1 : 1;
            const diffA = durationSec && typeof a.duration === "number" ? Math.abs(a.duration - durationSec) : 0;
            const diffB = durationSec && typeof b.duration === "number" ? Math.abs(b.duration - durationSec) : 0;
            if (diffA !== diffB)
                return diffA - diffB;
            return Number(!!b.syncedLyrics) - Number(!!a.syncedLyrics);
        });
        return candidates[0] || null;
    }
    function syncedFitsAudio(synced, audioSec) {
        if (!synced)
            return false;
        const lines = parseLrc(synced);
        if (!lines.length || !lines.some((line) => line.text.trim()))
            return false;
        if (!audioSec)
            return true;
        const lastSec = Math.max(...lines.map((line) => line.timeStamp)) / 1000;
        return lastSec <= audioSec + LYRICS_END_SLACK_SECONDS;
    }
    function formatLrcTime(ms) {
        const totalCs = Math.round(ms / 10);
        const cs = totalCs % 100;
        const totalSec = Math.floor(totalCs / 100);
        const pad = (n) => String(n).padStart(2, "0");
        return `${pad(Math.floor(totalSec / 60))}:${pad(totalSec % 60)}.${pad(cs)}`;
    }
    function parseLrc(lrc) {
        const out = [];
        const offsetTags = [...String(lrc || "").matchAll(/^[ \t]*\[offset:[ \t]*([+-]?\d+)[ \t]*\][ \t]*\r?$/gim)];
        const offsetMs = offsetTags.length ? Number(offsetTags[offsetTags.length - 1][1]) : 0;
        for (const line of String(lrc || "").split(/\r?\n/)) {
            const stamps = [...line.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
            if (!stamps.length)
                continue;
            const body = line.replace(/\[[^\]]*\]/g, "");
            const text = body.replace(/<\d{1,3}:\d{2}(?:\.\d{1,3})?>/g, "").trim();
            const words = [...body.matchAll(/<(\d+):(\d{2}\.\d+)>([^<]+)<(\d+):(\d{2}\.\d+)>/g)].map((w) => ({
                text: w[3],
                startMs: Math.max(0, Math.round((Number(w[1]) * 60 + Number(w[2])) * 1000) + offsetMs),
                endMs: Math.max(0, Math.round((Number(w[4]) * 60 + Number(w[5])) * 1000) + offsetMs),
            }));
            if (!text)
                continue;
            for (const m of stamps) {
                const frac = m[3] ? Number(m[3].padEnd(3, "0").slice(0, 3)) : 0;
                const base = (Number(m[1]) * 60 + Number(m[2])) * 1000 + frac;
                out.push({ text, timeStamp: Math.max(0, base + offsetMs), ...(words.length ? { words } : {}) });
            }
        }
        return out.sort((a, b) => a.timeStamp - b.timeStamp);
    }
    async function fetchLrcLib({ title, channel, duration, artist: knownArtist, track: knownTrack, album, tolerance }) {
        try {
            const exact = !!(knownArtist && knownTrack);
            const guess = exact ? null : guessArtistAndTrack(title, channel);
            const artist = exact ? knownArtist : guess.artist;
            const track = exact ? knownTrack : guess.track;
            if (!artist || !track)
                return null;
            const durationSec = toSeconds(duration);
            const request = (path, params) => http.get(`${LRCLIB_URL}/${path}`, {
                params,
                timeout: LYRICS_TIMEOUT,
                headers: { "user-agent": "play-bot (LrcLib client)" },
                validateStatus: (status) => status === 200 || status === 404
            });
            const variants = [...new Set([track, cleanTrackText(track)].filter(Boolean))];
            let hit = null;
            for (const candidateTitle of variants) {
                const params = {
                    track_name: candidateTitle,
                    ...(artist ? { artist_name: artist } : {}),
                    ...(exact && album ? { album_name: album } : {}),
                    ...(durationSec ? { duration: durationSec } : {})
                };
                try {
                    const res = await request("search", params);
                    if (res.status === 200 && Array.isArray(res.data)) {
                        hit = pickBestLyrics(res.data, durationSec, {
                            track: candidateTitle,
                            artist,
                            album: exact ? album : null,
                            toleranceSec: tolerance ?? LYRICS_AUDIO_TOLERANCE
                        });
                        if (hit)
                            break;
                    }
                }
                catch (_) { }
            }
            if (!hit && !exact) {
                try {
                    const res = await request("search", {
                        q: cleanTrackText(title) || track,
                        ...(durationSec ? { duration: durationSec } : {})
                    });
                    if (res.status === 200 && Array.isArray(res.data)) {
                        hit = pickBestLyrics(res.data, durationSec, {
                            track,
                            artist,
                            toleranceSec: tolerance ?? LYRICS_AUDIO_TOLERANCE
                        });
                    }
                }
                catch (_) { }
            }
            if (!hit)
                return null;
            const synced = hit.syncedLyrics || null;
            const plain = hit.plainLyrics ||
                (synced ? parseLrc(synced).map((line) => line.text).join("\n") : null);
            return { synced, plain, source: "LrcLib" };
        }
        catch (e) {
            logger.error("[play] lyrics lookup failed:", e.message);
            return null;
        }
    }
    function decodeXmlEntities(text) {
        return text.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (m, e) => {
            const l = e.toLowerCase();
            if (l === "amp")
                return "&";
            if (l === "lt")
                return "<";
            if (l === "gt")
                return ">";
            if (l === "quot")
                return '"';
            if (l === "apos")
                return "'";
            const code = l[1] === "x" ? parseInt(l.slice(2), 16) : parseInt(l.slice(1), 10);
            return Number.isFinite(code) ? String.fromCodePoint(code) : m;
        });
    }
    function parseTtmlTime(value) {
        const t = String(value || "").trim();
        const num = (x) => (Number.isFinite(parseFloat(x)) ? parseFloat(x) : 0);
        const c1 = t.indexOf(":");
        if (c1 !== -1) {
            const c2 = t.lastIndexOf(":");
            return c1 === c2
                ? (parseInt(t.slice(0, c1), 10) || 0) * 60 + num(t.slice(c1 + 1))
                : (parseInt(t.slice(0, c1), 10) || 0) * 3600 +
                    (parseInt(t.slice(c1 + 1, c2), 10) || 0) * 60 +
                    num(t.slice(c2 + 1));
        }
        if (t.endsWith("ms"))
            return num(t) / 1000;
        const v = num(t.replace(/[smh]$/, ""));
        return t.endsWith("m") ? v * 60 : t.endsWith("h") ? v * 3600 : v;
    }
    function ttmlAttr(attrs, name) {
        const m = attrs.match(new RegExp(`(?:^|\\s)(?:[\\w-]+:)?${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`));
        return m ? (m[1] ?? m[2] ?? "") : "";
    }
    function ttmlToLyrics(ttml) {
        const offset = parseFloat((String(ttml).match(/lyricOffset\s*=\s*"([^"]*)"/) || [])[1]) || 0;
        const bodyAt = String(ttml).search(/<body[\s>]/i);
        const src = bodyAt >= 0 ? String(ttml).slice(bodyAt) : String(ttml);
        const lines = [];
        const plainParts = [];
        const tokenRe = /<(\/?)([A-Za-z][\w:.-]*)([^>]*?)(\/?)>|([^<]+)/g;
        let cur = null;
        let spans = [];
        // cur.marks holds one entry per character: the [begin, end] of the span it sits in.
        const timedWords = () => {
            const words = [];
            let word = null;
            const raw = cur.text;
            for (let i = 0; i <= raw.length; i += 1) {
                if (i === raw.length || /\s/.test(raw[i])) {
                    if (word)
                        words.push(word);
                    word = null;
                    continue;
                }
                const mark = cur.marks[i];
                if (!mark)
                    return null;
                if (!word)
                    word = { text: "", begin: mark[0], end: mark[1] };
                word.text += raw[i];
                word.end = mark[1];
            }
            return words;
        };
        const finish = () => {
            if (cur && !cur.skipAll) {
                const text = decodeXmlEntities(cur.text).replace(/\s+/g, " ").trim();
                if (text) {
                    plainParts.push(text);
                    const begin = cur.begin || cur.firstSpan;
                    if (begin) {
                        const stamp = (v) => formatLrcTime(Math.max(0, Math.round((parseTtmlTime(v) + offset) * 1000)));
                        const words = timedWords();
                        const tagged = words?.map((w) => `<${stamp(w.begin)}>${decodeXmlEntities(w.text)}<${stamp(w.end)}>`).join(" ");
                        lines.push({ timeStamp: Math.max(0, Math.round((parseTtmlTime(begin) + offset) * 1000)), text: tagged || text });
                    }
                }
            }
            cur = null;
        };
        let m;
        while ((m = tokenRe.exec(src))) {
            if (m[5] !== undefined) {
                if (cur && cur.skipDepth === 0) {
                    const span = spans[spans.length - 1];
                    for (let i = 0; i < m[5].length; i += 1)
                        cur.marks.push(span?.[0] && span?.[1] ? span : null);
                    cur.text += m[5];
                }
                continue;
            }
            const closing = m[1] === "/";
            const name = m[2].replace(/^.*:/, "").toLowerCase();
            const attrs = m[3] || "";
            const selfClose = m[4] === "/";
            if (name === "p") {
                if (!closing) {
                    finish();
                    cur = {
                        begin: ttmlAttr(attrs, "begin"),
                        firstSpan: "",
                        text: "",
                        marks: [],
                        skipDepth: 0,
                        skipAll: ttmlAttr(attrs, "role") === "x-bg",
                    };
                    spans = [];
                    if (selfClose)
                        finish();
                }
                else {
                    finish();
                }
                continue;
            }
            if (!cur)
                continue;
            if (name === "span") {
                if (closing)
                    spans.pop();
                else if (!selfClose)
                    spans.push([ttmlAttr(attrs, "begin"), ttmlAttr(attrs, "end")]);
                if (!closing) {
                    if (!cur.firstSpan)
                        cur.firstSpan = ttmlAttr(attrs, "begin");
                    if (cur.skipDepth > 0) {
                        if (!selfClose)
                            cur.skipDepth++;
                    }
                    else if (["x-bg", "x-translation", "x-roman"].includes(ttmlAttr(attrs, "role"))) {
                        if (!selfClose)
                            cur.skipDepth = 1;
                    }
                }
                else if (cur.skipDepth > 0) {
                    cur.skipDepth--;
                }
            }
            else if (name === "br" && cur.skipDepth === 0) {
                cur.marks.push(null);
                cur.text += " ";
            }
        }
        finish();
        lines.sort((a, b) => a.timeStamp - b.timeStamp);
        return {
            synced: lines.length ? lines.map((l) => `[${formatLrcTime(l.timeStamp)}]${l.text}`).join("\n") : null,
            plain: plainParts.length ? plainParts.join("\n") : null,
        };
    }
    function lrcToPlain(lrc) {
        return parseLrc(lrc).map((l) => l.text).join("\n");
    }
    async function lyricsApiGet(url, params) {
        const res = await http.get(url, {
            params,
            timeout: LYRICS_TIMEOUT,
            headers: { accept: "application/json", "user-agent": "play-bot (lyrics client)" },
            maxContentLength: 1024 * 1024,
            validateStatus: (status) => status >= 200 && status < 500,
        });
        if (res.status !== 200)
            return null;
        if (typeof res.data === "string") {
            try {
                return JSON.parse(res.data);
            }
            catch (_) {
                return null;
            }
        }
        return res.data;
    }
    async function fetchBetterLyrics({ title, artist, durationSec, album }) {
        if (!title)
            return null;
        for (const alb of album ? [album, null] : [null]) {
            try {
                const data = await lyricsApiGet(BETTERLYRICS_URL, {
                    s: title,
                    a: artist || "",
                    ...(durationSec ? { d: durationSec } : {}),
                    ...(alb ? { al: alb } : {}),
                });
                if (data?.ttml) {
                    const { synced, plain } = ttmlToLyrics(data.ttml);
                    if (synced || plain)
                        return { synced, plain, source: "BetterLyrics" };
                }
            }
            catch (_) { }
        }
        return null;
    }
    function unisonResult(data) {
        const body = data?.data;
        const text = body?.lyrics;
        if (!data?.success || !text || !String(text).trim())
            return null;
        const format = String(body.format || "").toLowerCase();
        if (format === "ttml") {
            const { synced, plain } = ttmlToLyrics(text);
            return synced || plain ? { synced, plain, source: "Unison" } : null;
        }
        if (format === "lrc" || /\[\d{1,2}:\d{2}/.test(text)) {
            const synced = parseLrc(text).length ? text : null;
            const plain = synced ? lrcToPlain(text) : String(text).trim();
            return { synced, plain, source: "Unison" };
        }
        return { synced: null, plain: String(text).trim(), source: "Unison" };
    }
    async function fetchUnison({ title, artist, durationSec, album, videoId }) {
        if (videoId) {
            try {
                const r = unisonResult(await lyricsApiGet(UNISON_URL, { v: videoId }));
                if (r)
                    return r;
            }
            catch (_) { }
        }
        if (title) {
            try {
                return unisonResult(await lyricsApiGet(UNISON_URL, {
                    song: title,
                    ...(artist ? { artist } : {}),
                    ...(album ? { album } : {}),
                    ...(durationSec ? { duration: durationSec } : {}),
                }));
            }
            catch (_) { }
        }
        return null;
    }
    const YTM_LYRICS_BASE = "https://music.youtube.com/youtubei/v1";
    const YTM_LYRICS_WEB_CONTEXT = { client: { clientName: "WEB_REMIX", clientVersion: "1.20261215.01.00", hl: "en", gl: "US" } };
    const YTM_LYRICS_ANDROID_CONTEXT = { client: { clientName: "ANDROID_MUSIC", clientVersion: "7.16.53", hl: "en", gl: "US" } };
    async function ytmLyricsPost(endpoint, body, android = false) {
        const headers = android
            ? { "content-type": "application/json", "user-agent": "com.google.android.apps.youtube.music/7.16.53 (Linux; U; Android 14) gzip" }
            : { "content-type": "application/json", origin: "https://music.youtube.com", referer: "https://music.youtube.com/", "user-agent": UA };
        const response = await http.post(`${YTM_LYRICS_BASE}/${endpoint}?prettyPrint=false`, {
            context: android ? YTM_LYRICS_ANDROID_CONTEXT : YTM_LYRICS_WEB_CONTEXT,
            ...body,
        }, { headers, timeout: LYRICS_TIMEOUT, maxContentLength: 2 * 1024 * 1024 });
        return response.data;
    }
    function ytmRunsText(runs) {
        return (runs || []).map((run) => run?.text || "").join("").trim();
    }
    function ytmSearchVideoId(json) {
        const sections = json?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents || [];
        for (const section of sections) {
            const card = section?.musicCardShelfRenderer;
            const cardId = card?.title?.runs?.[0]?.navigationEndpoint?.watchEndpoint?.videoId ||
                card?.buttons?.[0]?.buttonRenderer?.command?.watchEndpoint?.videoId;
            if (cardId)
                return cardId;
            for (const item of section?.musicShelfRenderer?.contents || []) {
                const renderer = item?.musicResponsiveListItemRenderer;
                const id = renderer?.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId ||
                    renderer?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.navigationEndpoint?.watchEndpoint?.videoId;
                if (id)
                    return id;
            }
        }
        return null;
    }
    function parseYtmAndroidLyrics(json) {
        const model = json?.contents?.elementRenderer?.newElement?.type?.componentType?.model?.timedLyricsModel?.lyricsData;
        if (!model?.timedLyricsData?.length)
            return null;
        const timed = model.timedLyricsData.map((entry) => ({
            text: String(entry?.lyricLine ?? ""),
            startMs: entry?.cueRange?.startTimeMilliseconds == null ? null : Number(entry.cueRange.startTimeMilliseconds),
        }));
        const synced = timed.filter((line) => Number.isFinite(line.startMs));
        const lrc = synced.length ? synced.map((line) => {
            const centiseconds = Math.max(0, Math.round(line.startMs / 10));
            const pad = (n) => String(n).padStart(2, "0");
            return `[${pad(Math.floor(centiseconds / 6000))}:${pad(Math.floor(centiseconds / 100) % 60)}.${pad(centiseconds % 100)}] ${line.text}`;
        }).join("\n") : null;
        const plain = timed.map((line) => line.text).join("\n").trim();
        return { synced: lrc, plain };
    }
    function parseYtmWebLyrics(json) {
        for (const section of json?.contents?.sectionListRenderer?.contents || []) {
            const shelf = section?.musicDescriptionShelfRenderer;
            const plain = ytmRunsText(shelf?.description?.runs).replace(/\r\n/g, "\n");
            if (plain)
                return { synced: null, plain };
        }
        return null;
    }
    async function fetchYtmMusicLyrics({ videoId, title }) {
        try {
            let id = videoId;
            if (!id && title) {
                const search = await ytmLyricsPost("search", { query: title });
                id = ytmSearchVideoId(search);
            }
            if (!id)
                return null;
            const next = await ytmLyricsPost("next", { videoId: id });
            const tabs = next?.contents?.singleColumnMusicWatchNextResultsRenderer?.tabbedRenderer?.watchNextTabbedResultsRenderer?.tabs || [];
            const lyricsTab = tabs.find((tab) => tab?.tabRenderer?.endpoint?.browseEndpoint?.browseId?.startsWith("MPLYt_"));
            const browseId = lyricsTab?.tabRenderer?.endpoint?.browseEndpoint?.browseId;
            if (!browseId)
                return null;
            let parsed = null;
            try {
                parsed = parseYtmAndroidLyrics(await ytmLyricsPost("browse", { browseId }, true));
            }
            catch (_) { }
            if (!parsed)
                parsed = parseYtmWebLyrics(await ytmLyricsPost("browse", { browseId }, false));
            if (!parsed || (!parsed.synced && !parsed.plain))
                return null;
            return { ...parsed, source: "YouTube Music" };
        }
        catch (error) {
            logger.debug("[lyricsmotion] YouTube Music lyrics provider failed:", error.message);
            return null;
        }
    }
    function hasWordTiming(synced) {
        return /<\d{1,3}:\d{2}\.\d+>/.test(synced || "");
    }
    async function fetchLyrics(ctx) {
        try {
            const { title, channel, duration, artist: knownArtist, track: knownTrack, album, artists, videoId, audioSec } = ctx;
            const exact = !!(knownArtist && knownTrack);
            const guess = exact ? null : guessArtistAndTrack(title, channel);
            const shared = {
                title: exact ? knownTrack : guess.track,
                artist: exact ? artists || knownArtist : guess.artist,
                durationSec: audioSec || toSeconds(duration),
                album: exact ? album : null,
                videoId: videoId || null
            };
            // Word timing keeps the typing on the vocal, so it wins over line-only lyrics.
            const better = Promise.race([
                fetchBetterLyrics(shared),
                sleep(LYRICS_PROVIDER_TIMEOUT).then(() => null),
            ]).catch(() => null);
            const ytmPrimary = await Promise.race([
                fetchYtmMusicLyrics(shared),
                sleep(LYRICS_PROVIDER_TIMEOUT).then(() => null),
            ]);
            const wordSynced = await better;
            if (wordSynced?.synced && hasWordTiming(wordSynced.synced) && syncedFitsAudio(wordSynced.synced, audioSec))
                return wordSynced;
            if (ytmPrimary?.synced && syncedFitsAudio(ytmPrimary.synced, audioSec))
                return ytmPrimary;
            const providers = [
                () => better,
                () => fetchUnison(shared),
                () => fetchLrcLib(audioSec
                    ? { ...ctx, duration: audioSec, tolerance: LYRICS_AUDIO_TOLERANCE }
                    : ctx)
            ];
            const results = await Promise.all(providers.map(async (fetchProvider) => {
                try {
                    return await Promise.race([
                        fetchProvider(),
                        sleep(LYRICS_PROVIDER_TIMEOUT).then(() => null),
                    ]);
                }
                catch (_) {
                    return null;
                }
            }));
            const syncedMatch = results.find((result) => result?.synced && syncedFitsAudio(result.synced, audioSec));
            if (syncedMatch)
                return syncedMatch;
            const plainMatch = results.find((result) => result?.plain);
            if (plainMatch)
                return { ...plainMatch, synced: null };
            return ytmPrimary?.plain ? { ...ytmPrimary, synced: null } : null;
        }
        catch (e) {
            logger.error("[play] lyrics lookup failed:", e.message);
            return null;
        }
    }
    function lyricsContextForCandidate(candidate) {
        const rawTitle = cleanTrackText(candidate.title || "");
        const isYoutubeVideo = candidate.source === "youtube-search";
        const channel = isYoutubeVideo ? "-" : (candidate.channel || candidate.artist || "-");
        const suffix = ` - ${candidate.channel || ""}`;
        const trackTitle = isYoutubeVideo && candidate.channel &&
            rawTitle.toLowerCase().endsWith(suffix.toLowerCase())
            ? rawTitle.slice(0, -suffix.length).trim()
            : rawTitle;
        return {
            title: trackTitle,
            channel,
            artist: isYoutubeVideo ? null : (candidate.artist || null),
            track: isYoutubeVideo ? null : (trackTitle || null),
            album: isYoutubeVideo ? null : (candidate.album || null),
            artists: isYoutubeVideo ? null : (candidate.channel || candidate.artist || null),
            videoId: candidate.id || null,
            duration: candidate.duration || null,
        };
    }
    function normalizeChosenCandidate(candidate) {
        if (!candidate || candidate.source !== "youtube-search")
            return candidate;
        const context = lyricsContextForCandidate(candidate);
        return { ...candidate, title: context.title, uploader: candidate.channel || candidate.uploader || null, channel: null, artist: null, album: null };
    }
    async function findBestCandidateWithLyrics(candidates, maxConcurrent = 3) {
        const queue = (candidates || []).slice(0, 8);
        logger.debug(`[lyricsmotion] checking lyrics for ${queue.length} song candidates`);
        if (!queue.length)
            return { candidate: null, lyrics: null };
        const results = new Array(queue.length);
        let cursor = 0;
        const worker = async () => {
            while (cursor < queue.length) {
                const index = cursor++;
                const candidate = queue[index];
                try {
                    const lyrics = await fetchLyrics(lyricsContextForCandidate(candidate));
                    results[index] = { candidate, lyrics };
                    logger.debug(`[play] lyric candidate ${index + 1}/${queue.length}: ${candidate.artist || candidate.channel || "?"} - ${candidate.title}: ${lyrics ? `${lyrics.source}/${lyrics.synced ? "synced" : "plain"}` : "no lyrics"}`);
                }
                catch (_) {
                    results[index] = { candidate, lyrics: null };
                }
            }
        };
        await Promise.all(Array.from({ length: Math.min(maxConcurrent, queue.length) }, worker));
        const withLyrics = results.map((x, index) => ({ ...x, index }))
            .filter((x) => x.lyrics && (x.lyrics.synced || x.lyrics.plain))
            .sort((a, b) => (Number(!!b.lyrics.synced) - Number(!!a.lyrics.synced)) || a.index - b.index);
        if (withLyrics.length)
            return { candidate: normalizeChosenCandidate(withLyrics[0].candidate), lyrics: withLyrics[0].lyrics };
        return { candidate: normalizeChosenCandidate(results[0]?.candidate || queue[0]), lyrics: null };
    }
    function mp3DurationSeconds(buf) {
        try {
            let pos = 0;
            if (buf.length > 10 && buf.toString("latin1", 0, 3) === "ID3") {
                pos = 10 + (((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f));
            }
            const limit = Math.min(buf.length - 4, pos + 65536);
            for (; pos < limit; pos++) {
                if (buf[pos] !== 0xff || (buf[pos + 1] & 0xe0) !== 0xe0)
                    continue;
                const verBits = (buf[pos + 1] >> 3) & 3;
                const layer = (buf[pos + 1] >> 1) & 3;
                const brIdx = buf[pos + 2] >> 4;
                const srIdx = (buf[pos + 2] >> 2) & 3;
                if (verBits === 1 || layer !== 1 || brIdx === 0 || brIdx === 15 || srIdx === 3)
                    continue;
                const mpeg1 = verBits === 3;
                const bitrate = (mpeg1
                    ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
                    : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[brIdx] * 1000;
                const sampleRate = ({ 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] })[verBits][srIdx];
                const spf = mpeg1 ? 1152 : 576;
                const mono = ((buf[pos + 3] >> 6) & 3) === 3;
                const tagAt = pos + 4 + (mpeg1 ? (mono ? 17 : 32) : mono ? 9 : 17);
                const marker = buf.toString("latin1", tagAt, tagAt + 4);
                if ((marker === "Xing" || marker === "Info") && buf.readUInt32BE(tagAt + 4) & 1) {
                    return (buf.readUInt32BE(tagAt + 8) * spf) / sampleRate;
                }
                return ((buf.length - pos) * 8) / bitrate;
            }
        }
        catch (_) { }
        return null;
    }
    async function downloadBuffer(url, signal, timeout = DOWNLOAD_TIMEOUT) {
        const res = await http.get(url, {
            responseType: "arraybuffer",
            timeout,
            signal,
        });
        return Buffer.from(res.data);
    }
    async function resolveSource(input) {
        const isUrl = YT_URL_RE.test(input);
        let found = null;
        let selectedLyrics = null;
        let ytmError = null;
        if (!isUrl) {
            try {
                const candidates = await withRetry((signal) => searchYtMusicCandidates(input, signal), undefined, 1);
                if (candidates.length) {
                    const picked = await findBestCandidateWithLyrics(candidates, 2);
                    found = picked.candidate;
                    selectedLyrics = picked.lyrics;
                }
            }
            catch (e) {
                logger.error("[play] YouTube Music candidate search failed:", e.message);
                ytmError = String(e.message || e).split("\n")[0].slice(0, 80);
            }
        }
        else {
            found = await searchYoutube(input);
        }
        if (!found && !isUrl) {
            try {
                found = await withRetry((signal) => searchYoutube(input, signal), undefined, 1);
            }
            catch (_) {
                found = null;
            }
        }
        let result;
        let exactError = null;
        if (found?.url) {
            try {
                result = await raceProviders([
                    { name: "savetube", fn: (signal) => savetubeProvider(found.url, signal) },
                    { name: "ytmp3ing", fn: (signal) => ytmp3ingProvider(found.url, signal) },
                ]);
            }
            catch (err) {
                exactError = err;
                logger.error("[play] exact-video providers failed, trying azbry:", err.message);
            }
        }
        if (!result) {
            try {
                if (isUrl) {
                    throw new Error("exact-video download providers failed; refusing a text search that could download a different video");
                }
                const r = await azbryProvider(input);
                if (scoreSearchCandidate(input, r) < 0) {
                    throw new Error(`result did not match requested song: ${r.title || "unknown title"} - ${r.channel || "unknown artist"}`);
                }
                result = { provider: "azbry-verified", ...r };
                found = { ...r, source: "azbry-verified", id: null, pickedFrom: "verified azbry result" };
            }
            catch (err) {
                throw new Error(exactError ? `${exactError.message}\n- azbry: ${err.message}` : `azbry: ${err.message}`);
            }
        }
        return { found, result, selectedLyrics, ytmError };
    }
    function describeTrack(found, result) {
        const useFound = !!found;
        const sources = useFound ? [found, result] : [result];
        const pickMeta = (key) => sources.map((src) => src?.[key]).find(Boolean) || null;
        const title = pickMeta("title") || "Audio Track";
        let channel = pickMeta("channel") || "-";
        if (channel === "-") {
            const uploader = found?.uploader || found?.channel || result?.uploader || result?.channel || null;
            if (uploader)
                channel = String(uploader).trim();
        }
        const official = useFound && found?.source === "ytmusic";
        return {
            useFound,
            title,
            channel,
            official,
            thumbnailUrl: pickMeta("thumbnail"),
            durationText: pickMeta("duration"),
            officialSec: useFound ? toSeconds(found?.duration) : null,
        };
    }
    async function probeAudioDuration(audioPath) {
        // Read the actual downloaded file duration. Provider/search metadata can describe
        // a different edit, while MP3 bitrate estimates are inaccurate for VBR files.
        return new Promise((resolve) => {
            let output = "";
            let settled = false;
            let child;
            const finish = (value) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                resolve(Number.isFinite(value) && value > 0 ? value : null);
            };
            const timer = setTimeout(() => {
                try { child?.kill("SIGKILL"); } catch (_) { }
                finish(null);
            }, 8000);
            try {
                child = spawn("ffprobe", [
                    "-v", "error", "-show_entries", "format=duration",
                    "-of", "default=noprint_wrappers=1:nokey=1", audioPath,
                ], { stdio: ["ignore", "pipe", "ignore"] });
                child.stdout.on("data", (chunk) => { output = (output + chunk).slice(-128); });
                child.on("error", () => finish(null));
                child.on("close", (code) => finish(code === 0 ? Number.parseFloat(output.trim()) : null));
            } catch (_) { finish(null); }
        });
    }
    async function resolveLyrics({ found, result, useFound, audioBuffer, audioPath, selectedLyrics }) {
        const { title, channel, official, durationText } = describeTrack(found, result);
        const probedSec = audioPath ? await probeAudioDuration(audioPath) : null;
        const audioSec = probedSec || mp3DurationSeconds(audioBuffer);
        const candidateSec = toSeconds(durationText);
        const durationMatches = !!(audioSec && candidateSec &&
            Math.abs(audioSec - candidateSec) <= LYRICS_AUDIO_TOLERANCE);
        const reliableDurationMismatch = !!(probedSec && candidateSec && !durationMatches);
        // Never accept preselected lyrics when the downloaded audio is a different-length
        // edit. Missing metadata is not proof that two timelines match.
        const preflightMatchesAudio = !!selectedLyrics &&
            (!audioSec || (durationMatches && hasWordTiming(selectedLyrics.synced)));
        let lyrics = preflightMatchesAudio
            ? selectedLyrics
            : await Promise.race([
                fetchLyrics({
                    title,
                    channel,
                    artist: official ? (found.artist || channel) : (channel !== "-" ? channel : null),
                    track: official ? found.title : title,
                    album: official ? found.album : null,
                    artists: official ? (found.channel || channel) : (channel !== "-" ? channel : null),
                    videoId: useFound ? found?.id : null,
                    duration: audioSec || durationText,
                    ...(audioSec ? { audioSec } : {}),
                }),
                sleep(12_000).then(() => null),
            ]);
        if (lyrics?.synced && !syncedFitsAudio(lyrics.synced, audioSec)) {
            lyrics = lyrics.plain ? { ...lyrics, synced: null } : null;
        }
        // A known metadata/file mismatch means the audio and lyric candidate are not
        // demonstrably the same cut; fail safely instead of rendering a drifting video.
        if (reliableDurationMismatch) {
            logger.warn(`[lyricsmotion] duration mismatch: source=${candidateSec.toFixed(3)}s, downloaded=${probedSec.toFixed(3)}s`);
            lyrics = null;
        }
        return { lyrics, audioSec, lyricsRematched: !!audioSec && !preflightMatchesAudio };
    }
    return { YT_URL_RE, resolveSource, describeTrack, resolveLyrics, downloadBuffer, parseLrc, fetchLrcLib, cleanTrackText, syncedFitsAudio, toSeconds, sleep, probeAudioDuration };
})();
const getPlay = () => play;
class UserError extends Error {
}
const reply = (sock, from, m, text) => sock.sendMessage(from, { text }, { quoted: m });
const react = (sock, from, m, emoji) => sock.sendMessage(from, { react: { text: emoji, key: m.key } }).catch(() => { });
async function resolveTrack(query) {
    const play = getPlay();
    let source;
    try {
        source = await play.resolveSource(query);
    }
    catch (err) {
        throw new UserError(`Could not get the song:\n${err.message || err}`);
    }
    const { found, result, selectedLyrics } = source;
    const info = play.describeTrack(found, result);
    let audio;
    try {
        audio = await play.downloadBuffer(result.downloadUrl);
    }
    catch (err) {
        throw new UserError(`Could not download the song audio from ${result.provider}: ${err.message || err}`);
    }
    const audioPath = getTempFile("lyricsmotion", "probe", "mp3");
    fs.writeFileSync(audioPath, audio);
    let lyrics, audioSec;
    try {
        ({ lyrics, audioSec } = await play.resolveLyrics({ found, result, useFound: info.useFound, audioBuffer: audio, audioPath, selectedLyrics }));
    } finally {
        safeUnlink(audioPath);
    }
    const artist = info.official ? found.artist || info.channel : info.channel !== "-" ? info.channel : "";
    if (!lyrics?.synced) {
        const retry = await Promise.race([
            play.fetchLrcLib({
                title: play.cleanTrackText(info.title),
                channel: artist,
                duration: audioSec || info.durationText,
                tolerance: 2,
            }),
            play.sleep(LYRICS_LOOKUP_TIMEOUT).then(() => null),
        ]);
        if (retry?.synced && play.syncedFitsAudio(retry.synced, audioSec))
            lyrics = retry;
    }
    if (!lyrics?.synced) {
        throw new UserError(`I found "${info.title}", but no time-synced lyrics exist for this version. Try adding the artist name.`);
    }
    return { title: info.title, artist, audio, audioSec, lyrics, coverUrl: info.thumbnailUrl, parsedLrc: play.parseLrc(lyrics.synced) };
}
module.exports = {
    command: ["lyricsmotion", "lyricmotion"],
    help: ["lyricsmotion <song title> <start>-<end>"],
    tags: ["downloader"],
    handler: async (sock, m, { from, q, prefix, command }) => {
        const offsetMatch = String(q || "").match(/(?:^|\s)offset=([+-]?\d+(?:\.\d+)?)(?=\s|$)/i);
        const offsetSec = offsetMatch ? Number(offsetMatch[1]) : 0;
        const { query, start, end } = motion.parseClipRange(String(q || "").replace(offsetMatch?.[0] || "", "").trim());
        if (!query) {
            return reply(sock, from, m, `> \`LYRICS MOTION\`\n\n` +
                `> Makes a "lyrics typed as code" video from any part of a song.\n\n` +
                `> Usage: \`${prefix}${command} <song title> <start>-<end>\`\n` +
                `> Example: \`${prefix}${command} about you 0:00-0:30\`\n\n` +
                `> Times are mm:ss. The video can be at most ${motion.MAX_CLIP_SECONDS} seconds long. ` +
                `If you leave the times out, the first ${DEFAULT_CLIP_SECONDS} seconds of lyrics are used.`);
        }
        if (start !== null) {
            const lengthError = motion.checkClipLength(start, end);
            if (lengthError)
                return reply(sock, from, m, `> \`LYRICS MOTION\`\n\n> ${lengthError}`);
        }
        if (busy) {
            return reply(sock, from, m, "> `LYRICS MOTION`\n\n> Another lyric video is being made right now. Please try again in a minute.");
        }
        busy = true;
        const audioPath = getTempFile("lyricsmotion", "audio", "mp3");
        const videoPath = getTempFile("lyricsmotion", "video", "mp4");
        try {
            await react(sock, from, m, "🔎");
            const track = await resolveTrack(query);
            track.parsedLrc = track.parsedLrc.map((line) => ({ ...line, timeStamp: Math.max(0, line.timeStamp + offsetSec * 1000), words: line.words?.map((w) => ({ ...w, startMs: w.startMs + offsetSec * 1000, endMs: w.endMs + offsetSec * 1000 })) }));
            await react(sock, from, m, "⏳");
            let clipStart = start;
            let clipEnd = end;
            if (clipStart === null) {
                const first = track.parsedLrc.find((line) => /[\p{L}\p{N}]/u.test(line.text));
                clipStart = Math.max(0, Math.floor((first ? first.timeStamp : 0) / 1000 - 0.5));
                clipEnd = clipStart + DEFAULT_CLIP_SECONDS;
            }
            if (track.audioSec) {
                if (clipStart >= track.audioSec - motion.MIN_CLIP_SECONDS) {
                    throw new UserError(`That start time is past the end of the song (${motion.formatClock(track.audioSec)} long).`);
                }
                clipEnd = Math.min(clipEnd, Math.floor(track.audioSec));
            }
            const lengthError = motion.checkClipLength(clipStart, clipEnd);
            if (lengthError)
                throw new UserError(lengthError);
            let lyrics = motion.selectLyricLines(track.parsedLrc, clipStart, clipEnd);
            let movedNote = "";
            if (!lyrics.length) {
                const hasText = (line) => /[\p{L}\p{N}]/u.test(line.text);
                const next = track.parsedLrc.find((line) => hasText(line) && line.timeStamp / 1000 >= clipStart) ||
                    track.parsedLrc.find(hasText);
                if (next) {
                    const length = clipEnd - clipStart;
                    clipStart = Math.max(0, Math.floor(next.timeStamp / 1000 - 0.5));
                    clipEnd = clipStart + length;
                    if (track.audioSec)
                        clipEnd = Math.min(clipEnd, Math.floor(track.audioSec));
                    if (clipEnd - clipStart < motion.MIN_CLIP_SECONDS)
                        clipStart = Math.max(0, clipEnd - length);
                    lyrics = motion.selectLyricLines(track.parsedLrc, clipStart, clipEnd);
                    movedNote = "\n> Note: no lyrics in your range, so the clip was moved.";
                }
            }
            if (!lyrics.length) {
                throw new UserError("I couldn't find any lyric lines to show for this song.");
            }
            const duration = clipEnd - clipStart;
            const script = motion.buildScript({ lyrics, title: track.title, artist: track.artist, durationSec: duration });
            fs.writeFileSync(audioPath, track.audio);
            await motion.renderLyricsVideo({
                createCanvas,
                audioPath,
                outputPath: videoPath,
                startSec: clipStart,
                durationSec: duration,
                script,
                coverUrl: track.coverUrl,
                blur: String(process.env.LYRICS_MOTION_BLUR || "").toLowerCase() !== "off",
            });
            await sock.sendMessage(from, {
                video: fs.readFileSync(videoPath),
                mimetype: "video/mp4",
                caption: `> \`LYRICS MOTION\`\n\n` +
                    `> Song: ${track.title}${track.artist ? ` - ${track.artist}` : ""}\n` +
                    `> Clip: ${motion.formatClock(clipStart)} - ${motion.formatClock(clipEnd)} (${Math.round(duration)}s)\n` +
                    `> Lyrics: ${track.lyrics.source || "synced"}${movedNote}`,
            }, { quoted: m });
            await react(sock, from, m, "✅");
        }
        catch (err) {
            await react(sock, from, m, "❌");
            const message = err instanceof UserError ? err.message : `Something went wrong while making the video: ${err.message || err}`;
            await reply(sock, from, m, `> \`LYRICS MOTION\`\n\n> ${message}`);
        }
        finally {
            busy = false;
            safeUnlink(audioPath);
            safeUnlink(videoPath);
        }
    },
};
module.exports._getPlay = getPlay;
module.exports._motion = { ...motion, lyricToCode, revealedAt, activeLineAt, createRenderer, parseTimeToken };
