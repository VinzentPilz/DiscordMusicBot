const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Zeigt die Liste der verfügbaren Befehle an'),
  async execute(interaction) {
    const musicCommands = [
      '`/play [cancion]` - Spielt einen Song oder eine Playlist ab',
      '`/stop` - Stoppt die Musik und der Bot verlässt den Sprachkanal',
      '`/skip` - Springt zum nächsten Song',
      '`/pause` - Pausiert den aktuellen Song',
      '`/resume` - Setzt die pausierte Wiedergabe fort',
      '`/queue` - Zeigt die Songs in der Warteschlange an',
      '`/volume [1-100]` - Ändert die Lautstärke des Bots',
      '`/leave` - Lässt den Bot den Sprachkanal verlassen',
      '`/help` - Zeigt diese Liste an'
    ].join('\n');

    await interaction.reply({
      content: `🎵 **Verfügbare Befehle:**\n${musicCommands}`,
      flags: 64
    });
  }
};
