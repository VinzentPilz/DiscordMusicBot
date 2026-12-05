module.exports = {
  name: 'clientReady',
  once: true,
  execute(client) {
    const guilds = client.guilds.cache.size;
    const users = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
    
    console.log(`
    ╔═════════════════════════════════════════════════════════╗
    ║                                                         ║
    ║              ♪  GordoDJ v1.0.0  ♪                       ║
    ║                                                         ║
    ╠═════════════════════════════════════════════════════════╣
    ║                                                         ║
    ║  Bot verbunden als: ${client.user.tag.padEnd(25, ' ')}  ║
    ║  Server: ${String(guilds).padEnd(35, ' ')}              ║
    ║  Benutzer: ${String(users).padEnd(36, ' ')}             ║
    ║                                                         ║
    ║  https://github.com/santino-rosso/BotMusicaDiscord      ║
    ║                                                         ║
    ╚═════════════════════════════════════════════════════════╝
    `);
  },
};
