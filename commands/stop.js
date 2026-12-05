const { SlashCommandBuilder } = require('discord.js');
const { assertControl } = require('../utils/helpers');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Stoppt die Musik und lässt den Bot den Sprachkanal verlassen'),
  async execute(interaction, client) {
    const queue = client.distube.getQueue(interaction);
    if (!queue) return interaction.reply({ content: '❌ Es wird gerade keine Musik abgespielt.', ephemeral: true });
    const controlError = assertControl(interaction, queue.voiceChannel?.id);
    if (controlError) return interaction.reply({ content: controlError, ephemeral: true });

    try {
      await queue.stop();
      const connection = client.distube.voices.get(interaction.guild.id);
      if (connection) connection.leave();
      await interaction.reply('🛑 Musik gestoppt und Bot vom Sprachkanal getrennt.');
    } catch (error) {
      console.error('Fehler beim Stoppen der Musik:', error);
      await interaction.reply('❌ Beim Stoppen der Musik ist ein Fehler aufgetreten.').catch(() => {});
    }
  },
};
