const { SlashCommandBuilder } = require('discord.js');
const { assertControl } = require('../utils/helpers');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pause')
    .setDescription('Pausiert den aktuellen Song'),
  async execute(interaction, client) {
    const queue = client.distube.getQueue(interaction);
    if (!queue || !queue.playing) {
      return interaction.reply({ content: '❌ Es wird gerade keine Musik abgespielt.', ephemeral: true });
    }

    const controlError = assertControl(interaction, queue.voiceChannel?.id);
    if (controlError) return interaction.reply({ content: controlError, ephemeral: true });

    try {
      await queue.pause();
    } catch (error) {
      console.error('Fehler beim Pausieren:', error);
      return interaction.reply('❌ Die Musik konnte nicht pausiert werden.');
    }
    await interaction.reply('⏸️ Musik pausiert.');
  },
};
