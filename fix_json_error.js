const fs = require('fs');

// Lire le fichier de configuration
const configFile = 'evoo7_datas.json';
const rawData = fs.readFileSync(configFile, 'utf-8');

// Remplacer la ligne problématique
const fixedData = rawData.replace(
    /"format_update": \{ "timer":"{{\s*value\s*}}", "mode":1 \}/,
    '"format_update": "{ \'timer\':\'{{ value }}\' }"'
);

// Écrire le fichier corrigé
fs.writeFileSync(configFile, fixedData, 'utf-8');

console.log('✅ Correction du JSON terminée !');