// Datei zur automatischen Aktualisierung der Befehle bei Änderungen
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { REST, Routes } = require('discord.js');

// Funktion zum Überprüfen und Aktualisieren der Befehle bei Bedarf
async function checkAndUpdateCommands() {
  try {
    console.log('🔍 Überprüfe Änderungen an den Befehlen...');

    // CLIENT_ID ist erforderlich: Dies ist die Application-ID DER ANWENDUNG DES BENUTZERS.
    // Ohne diese ID ist der Bot zwar online (gültiger TOKEN), aber seine Slash-Befehle
    // werden nirgendwo registriert. Es wird ein ausdrücklicher Fehler ausgegeben,
    // anstatt die Befehle versehentlich in einer anderen Anwendung zu registrieren.
    const clientId = (process.env.CLIENT_ID || '').trim();
    if (!clientId) {
      console.error("❌ CLIENT_ID fehlt in der .env-Datei. Dies ist deine Application-ID (Developer Portal > General Information). Ohne diese ID können keine Slash-Befehle registriert werden.");
      return false;
    }

    // GUILD_ID ist optional: Die Registrierung auf einem Server sorgt für eine sofortige Bereitstellung.
    // Ohne GUILD_ID werden globale Befehle verwendet (die Bereitstellung kann bis zu 1 Stunde dauern).
    const guildId = (process.env.GUILD_ID || '').trim();

    // Vorherigen Status laden, falls eine Statusdatei vorhanden ist
    let previousState = {};
    const stateFilePath = path.join(__dirname, 'commands-state.json');
    if (fs.existsSync(stateFilePath)) {
      try {
        previousState = JSON.parse(fs.readFileSync(stateFilePath, 'utf8'));
      } catch {
        previousState = {};
      }
    }

    // Aktuelle Befehle laden
    const commands = [];
    const commandFiles = fs.readdirSync(path.join(__dirname, 'commands'));

    for (const file of commandFiles) {
      if (!file.endsWith('.js')) continue;

      try {
        // Cache löschen, damit der Befehl neu geladen wird
        delete require.cache[require.resolve(`./commands/${file}`)];
        const command = require(`./commands/${file}`);
        if (command.data) {
          commands.push(command.data.toJSON());
        } else {
          console.warn(`⚠️ Der Befehl ${file} besitzt keine Eigenschaft 'data'.`);
        }
      } catch (error) {
        console.error(`❌ Fehler beim Laden des Befehls ${file}:`, error);
      }
    }

    // Hash der aktuellen Befehle und des Registrierungsziels erstellen.
    // Die Einbeziehung von clientId/guildId verhindert, dass die Aktualisierung
    // hängen bleibt: Wird die CLIENT_ID korrigiert, ändert sich der Hash und
    // eine erneute Registrierung in der richtigen Anwendung wird erzwungen,
    // selbst wenn die Befehlsliste unverändert geblieben ist.
    const currentCommandsJSON = JSON.stringify({ commands, clientId, guildId });
    const currentCommandsHash = require('crypto')
      .createHash('md5')
      .update(currentCommandsJSON)
      .digest('hex');

    // Status NUR speichern, wenn keine Änderungen vorliegen (Zeitstempel wird trotzdem aktualisiert)
    // oder NACH einer erfolgreichen Bereitstellung (siehe unten).
    // Schlägt die Bereitstellung fehl, bleibt der alte Hash erhalten und
    // beim nächsten Start wird ein erneuter Versuch unternommen.
    const saveState = () => fs.writeFileSync(stateFilePath, JSON.stringify({
      hash: currentCommandsHash,
      clientId,
      guildId: guildId || undefined,
      timestamp: new Date().toISOString(),
      count: commands.length
    }));

    // Wenn sich weder die Befehle NOCH das Registrierungsziel geändert haben, beenden.
    // Ein alter Status ohne clientId gilt als veraltet und erzwingt eine erneute Registrierung.
    if (previousState.hash === currentCommandsHash && previousState.clientId === clientId && (previousState.guildId || '') === guildId) {
      saveState();
      console.log('✅ Keine Änderungen an den Befehlen festgestellt. Eine Aktualisierung ist nicht erforderlich.');
      return false;
    }

    // Befehle bei Discord aktualisieren
    if ((previousState.clientId || '') !== '' && previousState.clientId !== clientId) {
      console.log(`🔄 Die CLIENT_ID hat sich geändert (${previousState.clientId} → ${clientId}). Die Befehle werden in der richtigen Anwendung erneut registriert...`);
    } else {
      console.log(`🔄 Änderungen an den Befehlen festgestellt. ${commands.length} Befehle werden aktualisiert...`);
    }

    const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

    if (guildId) {
      await rest.put(
        Routes.applicationGuildCommands(clientId, guildId),
        { body: commands }
      );
    } else {
      await rest.put(
        Routes.applicationCommands(clientId),
        { body: commands }
      );
    }

    // Den neuen Status NUR nach einer erfolgreichen Bereitstellung speichern
    saveState();
    if (guildId) {
      console.log('✅ Befehle erfolgreich aktualisiert (Server: sofort verfügbar).');
    } else {
      console.log('✅ Befehle erfolgreich aktualisiert. Globale Befehle können bis zu 1 Stunde benötigen, bis sie in Discord erscheinen.');
    }
    return true;
  } catch (error) {
    console.error('❌ Fehler beim Aktualisieren der Befehle:', error);
    return false;
  }
}

// Wenn die Datei direkt ausgeführt wird
if (require.main === module) {
  checkAndUpdateCommands();
} else {
  // Für die Verwendung in anderen Dateien exportieren
  module.exports = checkAndUpdateCommands;
}
