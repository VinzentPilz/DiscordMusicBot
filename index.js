require('dotenv').config();

if (!process.env.TOKEN) {
  console.error('❌ Die Umgebungsvariable TOKEN fehlt. Konfiguriere die .env-Datei (siehe .env.example).');
  process.exit(1);
}
// Fail-fast: Ohne eine gültige yt-dlp-Binärdatei funktionieren Textsuchen weiterhin
// (sie laufen über SoundCloud), aber LINKS schlagen mit verwirrenden Fehlern
// mitten in der Sitzung fehl. Dies bereits beim Start mit einer konkreten
// Handlungsempfehlung erkennen.
const { statSync } = require('fs');
const { evaluateYtDlpBinary, ytDlpBinaryPath } = require('./utils/helpers');
const ytdlpPath = ytDlpBinaryPath();
let ytdlpStat = null;
try {
  ytdlpStat = statSync(ytdlpPath);
} catch {
  // ENOENT: Das Ergebnis meldet die Datei als fehlend
}
const ytdlpVerdict = evaluateYtDlpBinary({ exists: ytdlpStat !== null, size: ytdlpStat?.size });
if (!ytdlpVerdict.ok) {
  console.error(ytdlpVerdict.reason);
  process.exit(1);
}

const { Client, Collection, GatewayIntentBits, ActivityType } = require('discord.js');
const { DisTube } = require('distube');
const { YtDlpPlugin } = require('@distube/yt-dlp');
const { SpotifyPlugin } = require('@distube/spotify');
const { SoundCloudPlugin } = require('@distube/soundcloud');
const fs = require('fs');
const path = require('path');
const checkAndUpdateCommands = require('./update-commands');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.commands = new Collection();

// Globale Fehlerbehandlung, um lautlose Abstürze zu vermeiden
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  process.exit(1); // PM2/Docker startet den Prozess neu
});

client.on('error', (err) => {
  console.error('Discord-Client-Fehler:', err);
});

// Befehle laden
const commandsPath = path.join(__dirname, 'commands');
for (const file of fs.readdirSync(commandsPath)) {
  if (!file.endsWith('.js')) continue; // Nicht-Befehlsdateien ignorieren (verhindert Absturzschleifen)
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

// Discord-Ereignisse laden
const eventsPath = path.join(__dirname, 'events');
for (const file of fs.readdirSync(eventsPath)) {
  const event = require(path.join(eventsPath, file));
  if (event.once) {
    client.once(event.name, (...args) => event.execute(...args, client));
  } else {
    client.on(event.name, (...args) => event.execute(...args, client));
  }
}

// DisTube mit der erweiterten Konfiguration initialisieren
require('./config/distube')(client);

// Bot-Status und Aktualisierung der Befehle
client.on('clientReady', async () => {
  // Bot-Status festlegen
  client.user.setPresence({
    activities: [{
      name: '/help | Musik für Discord',
      type: ActivityType.Listening
    }],
    status: 'online'
  });

  // Befehle überprüfen und bei Bedarf aktualisieren
  await checkAndUpdateCommands();
  // Regelmäßige Aktualisierung der Befehle (alle 6 Stunden) mit einer
  // Überlappungssperre: Wenn eine Aktualisierung länger als 6 Stunden dauert
  // (langsame API oder Blockierung), wird die nächste Ausführung übersprungen,
  // statt die laufende Aktualisierung zu überschreiben.
  let isUpdating = false;
  setInterval(async () => {
    if (isUpdating) return;
    isUpdating = true;
    try {
      await checkAndUpdateCommands();
    } finally {
      isUpdating = false;
    }
  }, 6 * 60 * 60 * 1000);

  // Heartbeat für den Container-Healthcheck (schreibt bot-state.json alle 30 Sekunden)
  const writeHeartbeat = () => {
    const state = {
      lastUpdate: Date.now(),
      wsPing: client.ws.ping,
      guildCount: client.guilds.cache.size,
    };
    try {
      fs.writeFileSync(path.join(__dirname, 'bot-state.json'), JSON.stringify(state));
    } catch (err) {
      console.error('Fehler beim Schreiben von bot-state.json:', err);
    }
  };
  writeHeartbeat();
  setInterval(writeHeartbeat, 30000);
});

client.login(process.env.TOKEN).catch((err) => {
  console.error('❌ Verbindung zu Discord fehlgeschlagen:', err.message);
  process.exit(1);
});
