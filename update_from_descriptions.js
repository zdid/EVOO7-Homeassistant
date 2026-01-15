const fs = require('fs');

// Lire les fichiers
const descriptionsData = JSON.parse(fs.readFileSync('evoo7-descriptions.json', 'utf-8'));
const datasData = JSON.parse(fs.readFileSync('evoo7_datas.json', 'utf-8'));

console.log('📋 Mise à jour de EVOO7-datas.json depuis evoo7-descriptions.json');
console.log('='.repeat(80));

let updatedCount = 0;
let notFoundCount = 0;

// Créer un mapping des descriptions par nom
const descriptionsMap = {};
descriptionsData.forEach(desc => {
    descriptionsMap[desc.name] = desc;
});

// Parcourir chaque entrée dans EVOO7-datas.json
for (const dataName in datasData) {
    if (dataName.startsWith('_metadata')) {
        continue;
    }
    
    const entry = datasData[dataName];
    const description = descriptionsMap[dataName];
    
    if (description) {
        // Vérifier si des valeurs possibles sont définies dans le champ "list"
        if (description.list && Object.keys(description.list).length > 0) {
            // Supprimer les possible_values existants s'ils existent
            delete entry.possible_values;
            // Utiliser directement l'objet list comme possible_values
            entry.possible_values = description.list;
            updatedCount++;
            console.log(`✅ ${dataName}: ${Object.keys(description.list).length} valeurs possibles mises à jour`);
            console.log(`   Valeurs: ${Object.values(description.list).join(', ')}`);
        }
    } else {
        notFoundCount++;
        console.log(`⚠️  ${dataName}: Non trouvé dans evoo7-descriptions.json`);
    }
}

// Écrire le fichier mis à jour
fs.writeFileSync('EVOO7-datas.json', JSON.stringify(datasData, null, 2), 'utf-8');

console.log('\n✅ Mise à jour terminée !');
console.log(`📄 Fichier modifié : EVOO7-datas.json`);
console.log(`🔧 Entrées mises à jour : ${updatedCount}`);
console.log(`⚠️  Entrées non trouvées : ${notFoundCount}`);
console.log(`\n💡 Les valeurs possibles ont été ajoutées depuis evoo7-descriptions.json`);