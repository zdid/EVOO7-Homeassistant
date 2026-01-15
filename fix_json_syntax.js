const fs = require('fs');

// Lire le fichier
let data = fs.readFileSync('evoo7_datas.json', 'utf-8');

// Corriger le problème de syntaxe JSON à la ligne 650
// Remplacer { "timer":"{{ value }}", "mode":1 } par une version valide
data = data.replace(
    /\{ "timer":"{{\s*value\s*}}", "mode":1 \}/g,
    '"{ \"timer\":\"{{ value }}\", \"mode\":1 }"'
);

// Écrire le fichier corrigé
fs.writeFileSync('evoo7_datas.json', data, 'utf-8');

console.log('✅ Correction de la syntaxe JSON terminée');