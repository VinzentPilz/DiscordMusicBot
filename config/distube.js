const { DisTube } = require('distube');
const { YtDlpPlugin } = require('@distube/yt-dlp');
const { SpotifyPlugin } = require('@distube/spotify');
const { SoundCloudPlugin } = require('@distube/soundcloud');
const { escapeMarkdown } = require('discord.js');
const { MAX_QUEUE_SIZE } = require('../utils/helpers');

module.exports = (client) => {
  const distube = new DisTube(client, {
    emitNewSongOnly: true,
    nsfw: false, // Keine Inhalte für Erwachsene erlauben
    plugins: [
      // Spotify: Mit SPOTIFY_CLIENT_ID/SPOTIFY_CLIENT_SECRET in .env wird die
      // offizielle API verwendet (vollständige Playlists/Alben). Ohne Zugangsdaten
      // funktioniert es nur eingeschränkt (nur grundlegende Metadaten und mögliche Fehler bei langen Listen).
      new SpotifyPlugin({
        api: {
          clientId: process.env.SPOTIFY_CLIENT_ID,
          clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
        },
      }),
      new SoundCloudPlugin(),
      // update:false: Die yt-dlp-Binärdatei wird während der Build-Phase der
      // Dockerfile heruntergeladen (oder ist lokal bereits vorhanden). Die automatische
      // Aktualisierung zur Laufzeit konnte die Binärdatei überschreiben (Risiko einer dauerhaften RCE).
      new YtDlpPlugin({ update: false })
    ],
  });

  // Die Instanz speichern, damit sie in client verfügbar ist
  client.distube = distube;

  // DisTube-Ereignisse
  const sendToChannel = (channel, message) => {
    if (!channel) return;
    channel.send(message).catch(err => console.error('Fehler beim Senden der Nachricht an den Kanal:', err));
  };

  distube
    .on('playSong', (queue, song) => {
      sendToChannel(queue?.textChannel, `🎵 Wird abgespielt: **${escapeMarkdown(song.name)}** [\`${song.formattedDuration}\`]`);
    })
    .on('addSong', (queue, song) => {
      if (queue.songs.length > MAX_QUEUE_SIZE) {
        queue.songs.splice(MAX_QUEUE_SIZE);
        sendToChannel(queue?.textChannel, `⚠️ Warteschlange voll (maximal ${MAX_QUEUE_SIZE} Songs). Nicht hinzugefügt: **${escapeMarkdown(song.name)}**`);
        return;
      }
      sendToChannel(queue?.textChannel, `➕ Hinzugefügt: **${escapeMarkdown(song.name)}**`);
    })
    .on('addList', (queue, playlist) => {
      if (queue.songs.length > MAX_QUEUE_SIZE) {
        const removed = queue.songs.length - MAX_QUEUE_SIZE;
        queue.songs.splice(MAX_QUEUE_SIZE);
        sendToChannel(queue?.textChannel, `📃 Playlist hinzugefügt: **${escapeMarkdown(playlist.name)}** — ${removed} Songs wurden entfernt (maximal ${MAX_QUEUE_SIZE}).`);
        return;
      }
      sendToChannel(queue?.textChannel, `📃 Playlist hinzugefügt: **${escapeMarkdown(playlist.name)}** mit ${playlist.songs.length} Songs.`);
    })
    .on('error', (error, queue) => {
      console.error('Wiedergabefehler:', error);
      sendToChannel(queue?.textChannel, '❌ Fehler bei der Musikwiedergabe.');
    })
    .on('finish', queue => sendToChannel(queue?.textChannel, '✅ Wiedergabe beendet.'))
    .on('empty', queue => sendToChannel(queue?.textChannel, '📭 Sprachkanal leer, Verbindung wird getrennt...'))
    .on('disconnect', queue => sendToChannel(queue?.textChannel, '👋 Ich habe die Verbindung zum Kanal getrennt.'));
};
