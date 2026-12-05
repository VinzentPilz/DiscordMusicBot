const { SlashCommandBuilder, escapeMarkdown } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('queue')
    .setDescription('Zeigt die Wiedergabewarteschlange an'),
  async execute(interaction, client) {
    const queue = client.distube.getQueue(interaction);
    if (!queue) return interaction.reply({ content: '📭 Die Warteschlange ist leer.', ephemeral: true });

    const songs = queue.songs
      .map((song, i) => `${i === 0 ? '🎶' : `${i}.`} ${escapeMarkdown(song.name)}`)
      .join('\n');
    await interaction.reply(`📀 **Aktuelle Warteschlange:**\n${songs}`);
  },
};
