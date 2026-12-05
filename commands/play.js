const { SlashCommandBuilder, escapeMarkdown } = require('discord.js');
const { MAX_QUEUE_SIZE, checkCooldown, cleanQuery, getQueryError, isPlaylistUrl } = require('../utils/helpers');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Spielt einen Song oder eine Playlist ab')
    .addStringOption(option =>
      option.setName('song')
        .setDescription('Name oder URL')
        .setRequired(true)
    ),
  async execute(interaction, client) {
    const query = cleanQuery(interaction.options.getString('song'));
    // Schutz vor Remote Code Execution: Abfragen blockieren, die mit "-" beginnen
    // (Einschleusen von yt-dlp-Flags) oder nicht-http(s)-Protokolle verwenden
    // (LFI über file://).
    const queryError = getQueryError(query);
    if (queryError) return interaction.reply({ content: queryError, ephemeral: true });
    const voiceChannel = interaction.member?.voice?.channel;
    // In DMs ist `interaction.member` null; eine klare Meldung statt eines TypeErrors ausgeben
    if (!interaction.member) return interaction.reply({ content: '❌ Dieser Befehl funktioniert nur auf Servern.', ephemeral: true });
    if (!voiceChannel) return interaction.reply({ content: '❌ Du musst dich in einem Sprachkanal befinden.', ephemeral: true });
    const key = `${interaction.guildId}:${interaction.user.id}`;
    if (checkCooldown(key, 5000)) {
      return interaction.reply({ content: '⏳ Bitte warte einige Sekunden, bevor du einen weiteren Song anforderst.', ephemeral: true });
    }

    const queue = client.distube.getQueue(interaction);
    if (queue && queue.songs.length >= MAX_QUEUE_SIZE) {
      return interaction.reply({ content: `❌ Die Warteschlange ist voll (maximal ${MAX_QUEUE_SIZE} Songs).`, ephemeral: true });
    }

    // Playlists/Alben benötigen Zeit, um Song für Song aufgelöst zu werden
    // (yt-dlp extrahiert sequenziell; getestet: ca. 1,5 Sekunden pro Song). Daher
    // "Playlist wird geladen" statt "Suche läuft" anzeigen, damit es nicht wie ein Hänger wirkt.
    const isPlaylist = isPlaylistUrl(query);
    await interaction.reply(
      isPlaylist
        ? `📃 Playlist wird geladen: \`${escapeMarkdown(query)}\`. Das dauert einige Sekunden...`
        : `🔍 Suche läuft: \`${escapeMarkdown(query)}\``
    );
    try {
      await client.distube.play(voiceChannel, query, {
        textChannel: interaction.channel,
        member: interaction.member,
      });
    } catch (error) {
      console.error('Fehler bei der Wiedergabe:', error);
      await interaction
        .editReply('❌ Die Wiedergabe war nicht möglich. Versuche es mit einem anderen Namen oder einer anderen URL.')
        .catch(() => {});
    }
  },
};
