const path = require('path');

const MAX_QUEUE_SIZE = 100;

// Reasonable minimum size of the yt-dlp binary (~3MB real). Less than this
// = truncated/empty download: the symptom is that searches work (they go
// through SoundCloud) but LINKS fail (yt-dlp cannot execute).
const YT_DLP_MIN_BYTES = 1024 * 1024;

// Stores `{ at: timestamp }` per key to clean up expired entries and prevent
// the Map from growing without limit on heavily used servers.
const cooldowns = new Map();

function checkCooldown(key, ms) {
  const now = Date.now();

  // Remove expired entries: only the Map is traversed, which is small in
  // practice (one key per channel/action). Prevents memory leaks.
  for (const [storedKey, entry] of cooldowns) {
    if (now - entry.at >= ms) cooldowns.delete(storedKey);
  }

  const entry = cooldowns.get(key);
  if (entry && now - entry.at < ms) return true;
  cooldowns.set(key, { at: now });
  return false;
}

function assertControl(interaction, botChannelId) {
  const memberChannel = interaction.member?.voice?.channel;
  if (!memberChannel) return '❌ Du musst dich in einem Sprachkanal befinden.';
  if (botChannelId && memberChannel.id !== botChannelId) {
    return '❌ Du musst dich im selben Sprachkanal wie der Bot befinden.';
  }
  return null;
}

// Normalizes the user's query. If they pasted the bot's message text
// (e.g.: `🔍 Searching: \`https://...\``) or a URL wrapped in backticks,
// extracts the actual URL. If there is no URL, returns the cleaned text.
function cleanQuery(raw) {
  if (typeof raw !== 'string') return '';
  let text = raw.trim();
  const urlMatch = text.match(/https?:\/\/[^\s'`"<>]+/);
  if (urlMatch) {
    // Remove trailing punctuation attached to the URL (e.g.: "https://...youtube.com/watch?v=x).")
    // that users often include when copying from chat or the browser.
    return urlMatch[0].replace(/[.,;:!?)]+$/, '');
  }
  if (text.length > 1 && text.startsWith('`') && text.endsWith('`')) {
    text = text.slice(1, -1).trim();
  }
  return text;
}

// Detects whether a query is a playlist/album/radio URL (YouTube, Spotify,
// SoundCloud) to display the appropriate loading message. The set is explicit:
// adding a new source here updates both this check and the UX.
function isPlaylistUrl(raw) {
  if (typeof raw !== 'string') return false;
  return /(youtube\.com|youtu\.be).*(playlist|list=)|open\.spotify\.com\/(playlist|album)|soundcloud\.com\/[^/]+\/sets\//.test(raw);
}

// Returns an error message if the query is unsafe (null if it is safe).
// Security: blocks yt-dlp flag injection (queries starting with "-")
// and non-http(s) protocols (LFI via file://).
function getQueryError(query) {
  if (typeof query !== 'string' || !query.trim()) return '❌ Gib einen Namen oder eine URL ein.';
  if (query.startsWith('-')) return '❌ Dieser Suchbegriff ist ungültig.';
  const protocolMatch = query.match(/^[a-z][a-z0-9+.-]*:\/\//i);
  if (protocolMatch && !/^https?:\/\//i.test(query)) return '❌ Es sind nur http(s)-Links zulässig.';
  return null;
}
// Pure verdict about the yt-dlp binary (testable without fs), same pattern
// as evaluateHealth in healthcheck.js. Used to fail fast at startup
// with an actionable message instead of failing on a link halfway through the session.
function evaluateYtDlpBinary({ exists, size }) {
  const fix = 'Behebe das Problem mit `npm run setup:ytdlp` (lokal) oder erstelle das Image erneut (`docker compose build`) in Docker.';
  if (!exists) {
    return { ok: false, reason: `❌ Die yt-dlp-Binärdatei fehlt (${fix})` };
  }
  if (!Number.isFinite(size) || size < YT_DLP_MIN_BYTES) {
    return { ok: false, reason: `❌ Die yt-dlp-Binärdatei ist leer oder unvollständig (${size ?? 'unbekannte Größe'} Bytes). ${fix}` };
  }
  return { ok: true };
}

// Resolves the yt-dlp binary path in the same way @distube/yt-dlp does
// internally (env.ts): respects YTDLP_DIR/YTDLP_FILENAME to avoid divergence.
function ytDlpBinaryPath() {
  const dir = process.env.YTDLP_DIR || path.join(path.dirname(require.resolve('@distube/yt-dlp')), '..', 'bin');
  const filename = process.env.YTDLP_FILENAME || `yt-dlp${process.platform === 'win32' ? '.exe' : ''}`;
  return path.join(dir, filename);
}

module.exports = { MAX_QUEUE_SIZE, YT_DLP_MIN_BYTES, checkCooldown, assertControl, cleanQuery, isPlaylistUrl, getQueryError, evaluateYtDlpBinary, ytDlpBinaryPath };
