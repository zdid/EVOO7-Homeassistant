const fs = require('fs');

// Lire le fichier de configuration
const configFile = 'evoo7-datas.json';
const rawData = fs.readFileSync(configFile, 'utf-8');
const config = JSON.parse(rawData);

console.log('📋 Mise à jour des formats avec des mappers Jinja2');
console.log('='.repeat(80));

let updatedCount = 0;

// Parcourir chaque entrée
for (const dataName in config) {
    if (dataName.startsWith('_metadata')) {
        continue;
    }
    
    const entry = config[dataName];
    
    // Vérifier si l'entrée a des possible_values sous forme d'objet avec plusieurs entrées
    if (entry.possible_values && 
        typeof entry.possible_values === 'object' && 
        !Array.isArray(entry.possible_values) &&
        Object.keys(entry.possible_values).length > 0) {
        
        // Générer le mapper pour format_sensor (numérique → libellé)
        const numericToLabel = {};
        const labelToNumeric = {};
        
        for (const [numericKey, labelValue] of Object.entries(entry.possible_values)) {
            numericToLabel[numericKey] = labelValue;
            labelToNumeric[labelValue] = numericKey;
        }
        
        // Générer format_sensor
        const formatSensor = `"{% set mapper = { ${Object.entries(numericToLabel).map(([k, v]) => `"${k}": "${v}"`).join(', ')} } %}{{ mapper[value] if value in mapper else value }}"`;
        entry.format_sensor = formatSensor;
        
        // Générer format_update si l'entrée est modifiable
        let formatUpdate;
        if (entry.update) {
            formatUpdate = `"{% set mapper = { ${Object.entries(labelToNumeric).map(([k, v]) => `"${k}": "${v}"`).join(', ')} } %}{{ mapper[value] if value in mapper else value }}"`;
            entry.format_update = formatUpdate;
        }
        
        updatedCount++;
        console.log(`✅ ${dataName}: Formats mis à jour`);
        console.log(`   format_sensor: ${formatSensor}`);
        if (entry.update) {
            console.log(`   format_update: ${formatUpdate}`);
        }
    }
}

// Écrire le fichier mis à jour
fs.writeFileSync(configFile, JSON.stringify(config, null, 2), 'utf-8');

console.log('\n✅ Mise à jour terminée !');
console.log(`📄 Fichier modifié : ${configFile}`);
console.log(`🔧 Entrées mises à jour : ${updatedCount}`);
console.log(`\n💡 Les formats utilisent maintenant des mappers Jinja2 pour la conversion bidirectionnelle`);