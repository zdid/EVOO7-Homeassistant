#!/usr/bin/env node

const mqtt = require('mqtt');
const readline = require('readline');

console.log('🔧 Programme de nettoyage des messages MQTT EVOO7\n');

// Parser les arguments de ligne de commande
const args = require('minimist')(process.argv.slice(2));

// Configuration MQTT avec paramètres par défaut
const mqttConfig = {
    broker: args.broker || args.b || 'mqtt://localhost:1883',
    user: args.user || args.u || '',
    password: args.password || args.p || '',
    qos: args.qos || args.q || 0,
    clientId: 'evoo7_mqtt_cleaner_' + Math.random().toString(16).substring(2, 8)
};

// Afficher l'aide si demandé
if (args.help || args.h) {
    console.log('Utilisation: node clear_evoo7_mqtt_messages.js [options]');
    console.log('');
    console.log('Options:');
    console.log('  -b, --broker <url>    URL du broker MQTT (défaut: mqtt://localhost:1883)');
    console.log('  -u, --user <user>     Nom d\'utilisateur MQTT');
    console.log('  -p, --password <pwd>  Mot de passe MQTT');
    console.log('  -q, --qos <level>     Niveau QoS (0, 1 ou 2, défaut: 0)');
    console.log('  -h, --help            Afficher cette aide');
    console.log('');
    console.log('Exemples:');
    console.log('  node clear_evoo7_mqtt_messages.js');
    console.log('  node clear_evoo7_mqtt_messages.js -b mqtt://192.168.1.100:1883');
    console.log('  node clear_evoo7_mqtt_messages.js -b mqtt://broker.example.com -u user -p password');
    process.exit(0);
}

// Interface de lecture pour l'entrée utilisateur
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function askQuestion(question) {
    return new Promise(resolve => {
        rl.question(question, resolve);
    });
}

async function main() {
    try {
        console.log('⚠️  Ce programme va:');
        console.log('   1. Se connecter au broker MQTT');
        console.log('   2. Écouter TOUS les topics MQTT');
        console.log('   3. Envoyer un message VIDE persistant pour chaque topic contenant "evoo7"');
        console.log('   4. Cela supprimera effectivement ces messages du broker\n');
        
        console.log('ℹ️  Configuration MQTT:');
        console.log(`   Broker: ${mqttConfig.broker}`);
        console.log(`   Client ID: ${mqttConfig.clientId}`);
        console.log(`   QoS: ${mqttConfig.qos}`);
        if (mqttConfig.user) {
            console.log(`   Utilisateur: ${mqttConfig.user}`);
            console.log(`   Mot de passe: ********`);
        } else {
            console.log(`   Authentification: Aucune`);
        }
        console.log('');
        
        const confirm = await askQuestion('❓ Voulez-vous continuer ? (o/n): ');
        
        if (confirm.toLowerCase() !== 'o') {
            console.log('🔴 Opération annulée par l\'utilisateur.');
            rl.close();
            return;
        }
        
        console.log('\n🔌 Connexion au broker MQTT...');
        
        const client = mqtt.connect(mqttConfig.broker, {
            clientId: mqttConfig.clientId,
            clean: true,
            reconnectPeriod: 1000,
        });
        
        if (mqttConfig.user) {
            client.options.username = mqttConfig.user;
            client.options.password = mqttConfig.password;
        }
        
        let messageCount = 0;
        let evoo7MessageCount = 0;
        let clearedCount = 0;
        let emptyMessageCount = 0;
        
        client.on('connect', () => {
            console.log('🟢 Connecté au broker MQTT');
            
            // S'abonner à tous les topics
            client.subscribe('#', { qos: mqttConfig.qos }, (err) => {
                if (err) {
                    console.error('❌ Erreur lors de l\'abonnement:', err.message);
                    client.end();
                    rl.close();
                    return;
                }
                
                console.log('📡 Abonné à tous les topics (#)');
                console.log('🔍 Écoute des messages en cours...\n');
                console.log('Appuyez sur Ctrl+C pour arrêter le programme\n');
            });
        });
        
        client.on('message', (topic, message) => {
            messageCount++;
            
            // Vérifier si le topic contient "evoo7" (insensible à la casse)
            if (topic.toLowerCase().includes('evoo7')) {
                // Convertir le message en chaîne et vérifier s'il est vide
                const messageStr = message.toString();
                
                // Ignorer les messages vides
                if (messageStr.trim() === '') {
                    emptyMessageCount++;
                    console.log(`📩 Message EVOO7 VIDE ignoré:`);
                    console.log(`   Topic: ${topic}`);
                    console.log(`   Message: (vide)\n`);
                    return;
                }
                
                evoo7MessageCount++;
                
                console.log(`📩 Message EVOO7 reçu:`);
                console.log(`   Topic: ${topic}`);
                console.log(`   Message: ${messageStr}`);
                
                // Envoyer un message vide persistant pour supprimer le message
                client.publish(topic, '', { 
                    qos: mqttConfig.qos, 
                    retain: true 
                }, (err) => {
                    if (err) {
                        console.error(`   ❌ Erreur lors de l\'envoi du message vide persistant: ${err.message}`);
                    } else {
                        clearedCount++;
                        console.log(`   ✅ Message vide persistant envoyé (retain=true)`);
                        console.log(`   🗑️  Message original supprimé du broker`);
                        
                        // Programmer l'envoi d'un message vide non persistant après 3 secondes
                        console.log(`   ⏳ Planification de l\'envoi d\'un message vide non persistant dans 3 secondes...`);
                        
                        setTimeout(() => {
                            client.publish(topic, '', { 
                                qos: mqttConfig.qos, 
                                retain: false 
                            }, (err) => {
                                if (err) {
                                    console.error(`   ❌ Erreur lors de l\'envoi du message vide non persistant: ${err.message}`);
                                } else {
                                    console.log(`   ✅ Message vide non persistant envoyé (retain=false)`);
                                    console.log(`   📤 Message de contrôle envoyé\n`);
                                }
                            });
                        }, 3000); // 3 secondes
                    }
                });
            }
        });
        
        client.on('error', (error) => {
            console.error('❌ Erreur MQTT:', error.message);
        });
        
        // Afficher les statistiques périodiquement
        const statsInterval = setInterval(() => {
            console.log(`📊 Statistiques:`);
            console.log(`   Messages totaux reçus: ${messageCount}`);
            console.log(`   Messages EVOO7 reçus: ${evoo7MessageCount}`);
            console.log(`   Messages EVOO7 vides ignorés: ${emptyMessageCount}`);
            console.log(`   Messages EVOO7 nettoyés: ${clearedCount}\n`);
        }, 30000); // Toutes les 30 secondes
        
        // Gérer l'arrêt propre
        process.on('SIGINT', () => {
            clearInterval(statsInterval);
            
            console.log('\n🔴 Arrêt du programme demandé par l\'utilisateur...');
            
            client.end(() => {
                console.log('🔌 Déconnecté du broker MQTT');
                
                console.log('\n📈 Statistiques finales:');
                console.log(`   📩 Messages totaux reçus: ${messageCount}`);
                console.log(`   📩 Messages EVOO7 reçus: ${evoo7MessageCount}`);
                console.log(`   📩 Messages EVOO7 vides ignorés: ${emptyMessageCount}`);
                console.log(`   🗑️  Messages EVOO7 nettoyés: ${clearedCount}`);
                console.log('\n✅ Programme terminé.');
                
                rl.close();
                process.exit(0);
            });
        });
        
        // Arrêt automatique après 2 secondes
        setTimeout(() => {
            clearInterval(statsInterval);
            
            console.log('\n⏰ Temps écoulé (2 secondes) - Arrêt automatique...');
            
            client.end(() => {
                console.log('🔌 Déconnecté du broker MQTT');
                
                console.log('\n📈 Statistiques finales:');
                console.log(`   📩 Messages totaux reçus: ${messageCount}`);
                console.log(`   📩 Messages EVOO7 reçus: ${evoo7MessageCount}`);
                console.log(`   📩 Messages EVOO7 vides ignorés: ${emptyMessageCount}`);
                console.log(`   🗑️  Messages EVOO7 nettoyés: ${clearedCount}`);
                console.log('\n✅ Programme terminé après 2 secondes.');
                
                rl.close();
                process.exit(0);
            });
        }, 2000); // 2000 ms = 2 secondes
        
    } catch (error) {
        console.error('❌ Erreur dans le programme principal:', error.message);
        rl.close();
        process.exit(1);
    }
}

// Démarrer le programme
main();