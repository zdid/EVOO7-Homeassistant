const fs = require('fs');

// Lire le fichier
const data = fs.readFileSync('evoo7_datas.json', 'utf-8');
const lines = data.split('\n');

// Corriger la ligne 650 (index 649 car on commence à 0)
if (lines[649].includes('format_update')) {
    lines[649] = '    "format_update": "{ \"timer\":\"{{ value }}\", \"mode\":1 }",';
    console.log('✅ Ligne 650 corrigée');
} else {
    console.log('⚠️  Ligne 650 non trouvée ou déjà corrigée');
}

// Réécrire le fichier
fs.writeFileSync('evoo7_datas.json', lines.join('\n'), 'utf-8');
console.log('📄 Fichier sauvegardé');