import { loadConfig } from './config';
import { DataManager } from './dataManager';
import { Evoo7Connector } from './evoo7Connector';
import { NewMqttManager } from './newMqttManager';
import { Logger } from './logger';

async function main() {
    try {
        // Charger la configuration et le logger
        const { config, logger } = loadConfig();
        logger.info('Démarrage du connecteur EVOO7 - Home Assistant...');
        
        // Configuration déjà loguée via le logger
        logger.info('Configuration chargée:', {
            evoo7: { socketUrl: config.evoo7.socketUrl },
            mqtt: { broker: config.mqtt.broker },
            dataConfigFile: config.dataConfigFile,
            testMode: config.testMode,
            debug: config.debug
        });
        
        if (config.debug) {
            logger.info('🔍 Mode debug activé - logs détaillés');
        }
        
        // Créer le gestionnaire de données
        const dataManager = new DataManager(config.dataConfigFile, config.noFilterMode);
        logger.info('Gestionnaire de données initialisé');
        
        if (config.noFilterMode) {
            logger.warn('⚠️  MODE SANS FILTRE ACTIF - Toutes les données seront traitées');
        }
        
        // Créer le gestionnaire MQTT
        const mqttManager = new NewMqttManager(
            dataManager,
            config.mqtt,
            config.testMode,
            config.debug,
            logger
        );
        
        // Créer le connecteur EVOO7
        const evoo7Connector = new Evoo7Connector(dataManager, mqttManager, logger);
        
        // Configurer le callback pour les mises à jour
        mqttManager.onUpdateRequest((dataName: string, value: any) => {
            logger.info(`Reçu demande de mise à jour pour ${dataName}: ${value}`);
            evoo7Connector.updateData(dataName, value);
        });
        
        // Se connecter à EVOO7
        evoo7Connector.connect(
            config.evoo7.socketUrl,
            config.evoo7.user,
            config.evoo7.password
        );
        
        // Se connecter à MQTT
        mqttManager.connect();
        
        // Gérer les signaux de terminaison
        process.on('SIGINT', () => {
            logger.info('\nArrêt du connecteur...');
            evoo7Connector.disconnect();
            mqttManager.disconnect();
            process.exit(0);
        });
        
        process.on('SIGTERM', () => {
            logger.info('\nArrêt du connecteur...');
            evoo7Connector.disconnect();
            mqttManager.disconnect();
            process.exit(0);
        });
        
    } catch (error) {
        console.error('Erreur lors du démarrage:', error);
        process.exit(1);
    }
}

// Démarrer l'application
main();