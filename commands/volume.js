const { SlashCommandBuilder } = require('discord.js');
const { assertControl } = require('../utils/helpers');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('volume')
    .setDescription('Passt die Lautstärke an (1-100)')
    .addIntegerOption(option =>
      option.setName('percent')
        .setDescription('Gewünschte Lautstärke')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    ),
  async execute(interaction, client) {
    const volume = interaction.options.getInteger('percent');
    const queue = client.distube.getQueue(interaction);
    if (!queue) return interaction.reply({ content: '❌ Es wird gerade keine Musik abgespielt.', ephemeral: true });

    const controlError = assertControl(interaction, queue.voiceChannel?.id);
    if (controlError) return interaction.reply({ content: controlError, ephemeral: true });

    queue.setVolume(volume);
    await interaction.reply(`🔊 Lautstärke auf ${volume}% eingestellt`);
  },
};
