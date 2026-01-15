const fs = require('fs');

// Lire le fichier de configuration
const configFile = 'evoo7_datas.json';
const rawData = fs.readFileSync(configFile, 'utf-8');
const config = JSON.parse(rawData);

console.log('📋 Tableau des données EVOO7');
console.log('='.repeat(120));
console.log('| Nom de la donnée          | Description                          | Topic Sensor               | Format Sensor               | Device Class | Unit | Consult | Update |');
console.log('|---------------------------|--------------------------------------|----------------------------|-----------------------------|--------------|------|---------|-------|');

// Parcourir chaque entrée (sauf les métadonnées)
for (const dataName in config) {
    if (dataName.startsWith('_metadata')) {
        continue;
    }
    
    const entry = config[dataName];
    
    // Extraire les informations clés
    const name = dataName.padEnd(25, ' ').substring(0, 25);
    const description = (entry.description || '').padEnd(36, ' ').substring(0, 36);
    const topicSensor = (entry.topic_sensor || '').padEnd(26, ' ').substring(0, 26);
    const formatSensor = (entry.format_sensor || '').padEnd(27, ' ').substring(0, 27);
    const deviceClass = (entry.ha_consultation_device_class || '').padEnd(12, ' ').substring(0, 12);
    const unit = (entry.unit || '').padEnd(4, ' ').substring(0, 4);
    const consultation = entry.consultation ? '✓' : '✗';
    const update = entry.update ? '✓' : '✗';
    
    console.log(`| ${name} | ${description} | ${topicSensor} | ${formatSensor} | ${deviceClass} | ${unit} | ${consultation}     | ${update}     |`);
}

console.log('='.repeat(120));
console.log(`\n📊 Total: ${Object.keys(config).filter(k => !k.startsWith('_metadata')).length} entrées`);

// Afficher des statistiques
const stats = {
    byDeviceClass: {},
    byConsultation: { true: 0, false: 0 },
    byUpdate: { true: 0, false: 0 }
};

for (const dataName in config) {
    if (dataName.startsWith('_metadata')) continue;
    
    const entry = config[dataName];
    const deviceClass = entry.ha_consultation_device_class || 'unknown';
    stats.byDeviceClass[deviceClass] = (stats.byDeviceClass[deviceClass] || 0) + 1;
    stats.byConsultation[entry.consultation]++;
    stats.byUpdate[entry.update]++;
}

console.log('\n📈 Statistiques:');
console.log('- Par device class:');
for (const [deviceClass, count] of Object.entries(stats.byDeviceClass).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${deviceClass.padEnd(15)}: ${count}`);
}
console.log(`- Consultation: ✓=${stats.byConsultation.true}, ✗=${stats.byConsultation.false}`);
console.log(`- Update:       ✓=${stats.byUpdate.true}, ✗=${stats.byUpdate.false}`);