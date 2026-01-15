const fs = require('fs');

// Lire le fichier de configuration
const configFile = 'evoo7_datas.json';
const rawData = fs.readFileSync(configFile, 'utf-8');
const config = JSON.parse(rawData);

let updatedCount = 0;

// Parcourir chaque entrée pour corriger les unités des gauges
for (const dataName in config) {
    if (dataName.includes('gauge_watt')) {
        // Puissance en Watts
        if (config[dataName].unit !== 'W') {
            config[dataName].unit = 'W';
            config[dataName].ha_consultation_device_class = 'power';
            config[dataName].ha_update_device_class = 'power';
            updatedCount++;
            console.log(`✅ Corrigé ${dataName}: puissance en Watts`);
        }
    } else if (dataName.includes('gauge_I1')) {
        // Intensité en Ampères
        if (config[dataName].unit !== 'A') {
            config[dataName].unit = 'A';
            config[dataName].ha_consultation_device_class = 'current';
            config[dataName].ha_update_device_class = 'current';
            updatedCount++;
            console.log(`✅ Corrigé ${dataName}: intensité en Ampères`);
        }
    }
}

// Écrire le fichier mis à jour
const updatedData = JSON.stringify(config, null, 2);
fs.writeFileSync(configFile, updatedData, 'utf-8');

console.log(`\n✅ Correction des unités terminée !`);
console.log(`📄 Fichier modifié : ${configFile}`);
console.log(`🔧 Nombre d'entrées corrigées : ${updatedCount}`);
console.log(`\n💡 Les entrées des gauges ont maintenant :`);
console.log(`   - gauge_watt: unité="W", device_class="power"`);
console.log(`   - gauge_I1: unité="A", device_class="current"`);