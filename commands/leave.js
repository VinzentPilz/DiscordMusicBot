const { SlashCommandBuilder } = require('discord.js');
const { assertControl } = require('../utils/helpers');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leave')
    .setDescription('Lässt den Bot den Sprachkanal verlassen'),
  async execute(interaction, client) {
    const connection = client.distube.voices.get(interaction.guild.id);
    if (!connection) return interaction.reply({ content: '❌ Der Bot befindet sich in keinem Sprachkanal.', ephemeral: true });

    const controlError = assertControl(interaction, connection.channel?.id);
    if (controlError) return interaction.reply({ content: controlError, ephemeral: true });

    try {
      connection.leave();
      await interaction.reply('👋 Der Bot hat den Sprachkanal verlassen.');
    } catch (error) {
      console.error('Fehler beim Verlassen des Kanals:', error);
      await interaction.reply('❌ Der Sprachkanal konnte nicht verlassen werden.').catch(() => {});
    }
  },
};
