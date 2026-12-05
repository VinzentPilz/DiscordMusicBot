const { SlashCommandBuilder } = require('discord.js');
const { assertControl } = require('../utils/helpers');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('resume')
    .setDescription('Setzt die pausierte Wiedergabe fort'),
  async execute(interaction, client) {
    const queue = client.distube.getQueue(interaction);
    if (!queue || queue.playing) {
      return interaction.reply({ content: '❌ Es ist keine Musik pausiert.', ephemeral: true });
    }

    const controlError = assertControl(interaction, queue.voiceChannel?.id);
    if (controlError) return interaction.reply({ content: controlError, ephemeral: true });

    try {
      await queue.resume();
    } catch (error) {
      console.error('Fehler beim Fortsetzen:', error);
      return interaction.reply('❌ Die Musikwiedergabe konnte nicht fortgesetzt werden.');
    }
    await interaction.reply('▶️ Musikwiedergabe fortgesetzt.');
  },
};
