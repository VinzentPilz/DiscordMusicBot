const { SlashCommandBuilder } = require('discord.js');
const { assertControl } = require('../utils/helpers');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('skip')
    .setDescription('Springt zum nächsten Song'),
  async execute(interaction, client) {
    const queue = client.distube.getQueue(interaction);
    if (!queue) return interaction.reply({ content: '❌ Es wird gerade keine Musik abgespielt.', ephemeral: true });
    
    const controlError = assertControl(interaction, queue.voiceChannel?.id);
    if (controlError) return interaction.reply({ content: controlError, ephemeral: true });
    try {
      await queue.skip();
      await interaction.reply('⏭️ Song übersprungen.');
    } catch (error) {
      // "Kein nächster Song vorhanden" (erwarteter DisTubeError NO_UP_NEXT) von
      // tatsächlichen Fehlern (Netzwerk, Sprachverbindung) unterscheiden, für
      // die eine echte Meldung statt einer irreführenden Nachricht angezeigt werden soll.
      if (error?.errorCode === 'NO_UP_NEXT' || error?.errorCode === 'NO_SONG_POSITION') {
        return interaction.reply('⚠️ Es gibt keine weiteren Songs zum Überspringen.').catch(() => {});
      }
      console.error('Fehler beim Überspringen:', error);
      await interaction.reply('❌ Der Song konnte nicht übersprungen werden.').catch(() => {});
    }
  },
};