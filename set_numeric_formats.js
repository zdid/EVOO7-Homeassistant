const fs = require('fs');

// Lire le fichier de configuration
const configFile = 'evoo7_datas.json';
const rawData = fs.readFileSync(configFile, 'utf-8');
const config = JSON.parse(rawData);

let updatedCount = 0;

// Parcourir chaque entrée
for (const dataName in config) {
    if (dataName.startsWith('_metadata')) {
        continue;
    }
    
    const entry = config[dataName];
    
    // Vérifier si c'est une donnée numérique (device_class number, power, current, temperature, etc.)
    const isNumeric = ['number', 'power', 'current', 'temperature'].includes(entry.ha_consultation_device_class);
    
    if (isNumeric && entry.format_sensor && entry.format_sensor.includes('{{ value }}')) {
        // Remplacer le format par {{ value | float }}
        entry.format_sensor = '{{ value | float }}';
        updatedCount++;
        console.log(`✅ Mis à jour ${dataName}: ${entry.format_sensor}`);
    }
}

// Écrire le fichier mis à jour
const updatedData = JSON.stringify(config, null, 2);
fs.writeFileSync(configFile, updatedData, 'utf-8');

console.log(`\n✅ Mise à jour des formats numériques terminée !`);
console.log(`📄 Fichier modifié : ${configFile}`);
console.log(`🔧 Nombre d'entrées mises à jour : ${updatedCount}`);
console.log(`\n💡 Toutes les données numériques utilisent maintenant: {{ value | float }}`);