import path from 'path';
import fs from 'fs';
import { copyFileSync, existsSync, mkdirSync } from 'fs';
import { Logger } from './logger';

interface Config {
    mqtt: {
        broker: string;
        user: string;
        password: string;
        qos: number;
    };
    evoo7: {
        socketUrl: string;
        user: string;
        password: string;
        update_interval: number;
    };
    testMode: boolean;
    noFilterMode: boolean;
    debug: boolean;
    homeassistant: {
        discovery_prefix: string;
        device_info: {
            identifiers: string[];
            name: string;
            manufacturer: string;
            model: string;
            sw_version: string;
        };
    };
    logging: {
        level: string;
        file: string;
        max_size: string;
        max_files: number;
    };
    advanced: {
        auto_reconnect: boolean;
        reconnect_delay: number;
        message_timeout: number;
        validation_strict: boolean;
    };
    dataConfigFile: string;
}


const defaultConfig: Partial<Config> = {
    evoo7: {
        socketUrl: 'http://localhost:80',
        user: 'domotique',
        password: '',
        update_interval: 60000
    },
    mqtt: {
        broker: 'mqtt://192.168.1.1:1883',
        user: '',
        password: '',
        qos: 0
    },
    dataConfigFile: 'evoo7_datas.json',
    testMode: false,
    noFilterMode: true,
    debug: true,
    homeassistant: {
        discovery_prefix: 'homeassistant',
        device_info: {
            identifiers: ['evoo7_domotique'],
            name: 'EVOO7 Domotique',
            manufacturer: 'EVOO7',
            model: 'Domotic System',
            sw_version: '1.0.0'
        }
    },
    logging: {
        level: 'info',
        file: 'evoo7_connector.log',
        max_size: '10m',
        max_files: 5
    },
    advanced: {
        auto_reconnect: true,
        reconnect_delay: 5000,
        message_timeout: 30000,
        validation_strict: true
    }
};

export function loadConfig(): { config: Config, logger: Logger } {
    // Utiliser directement le répertoire config à la racine du projet
    const rootDir = path.resolve(__dirname, '..');
    const configDir = path.join(rootDir, 'config');

    console.log(`📍 Répertoire racine du projet: ${rootDir}`);
    console.log(`📁 Répertoire de configuration: ${configDir}`);

    // Créer le répertoire de configuration s'il n'existe pas
    if (!existsSync(configDir)) {
        try {
            mkdirSync(configDir, { recursive: true });
            console.log(`📁 Répertoire de configuration créé: ${configDir}`);
        } catch (error: any) {
            console.warn(`⚠️  Impossible de créer le répertoire de configuration: ${error.message}`);
        }
    }
   // Chemin vers le fichier de configuration
    const configFilePath = path.join(configDir, 'config.json');

 
    // Lire ou créer le fichier de configuration
    let fileConfig: Partial<Config> = {};
    if (! existsSync(configFilePath)) {
        // Créer le fichier de configuration à partir du template
        try {
            const templatePath = path.join(rootDir, 'config.json');
            if (existsSync(templatePath)) {
                copyFileSync(templatePath, configFilePath);
                console.log('📄 Fichier config.json créé à partir du template');
                //fileConfig = JSON.parse(fs.readFileSync(configFilePath, 'utf-8'));
            } else {
                fs.writeFileSync(configFilePath, JSON.stringify(defaultConfig, null, 2));
                console.log('📄 Fichier config.json créé avec les valeurs par défaut');
            }
        } catch (error: any) {
            console.warn(`⚠️  Impossible de créer config.json: ${error.message}`);
        }
    }
    try {
        const rawConfig = fs.readFileSync(configFilePath, 'utf-8');
        fileConfig = JSON.parse(rawConfig);
        console.log('✅ Configuration chargée depuis ',configFilePath);
    } catch (error: any) {
        console.warn(`⚠️  Erreur de lecture de config.json: ${error.message}`);
    }

    // Gérer le fichier de données EVOO7
    // Le fichier est maintenant directement utilisé depuis la racine du projet
    const dataFileName = path.join(rootDir, fileConfig.dataConfigFile || defaultConfig.dataConfigFile || 'evoo7_datas.json');

    // Vérifier que le fichier de données existe
    if (!existsSync(dataFileName)) {
        throw new Error(`Fichier de configuration des données introuvable: ${dataFileName}`);
    }

    console.log(`📄 Fichier de données utilisé: ${dataFileName}`);

    // Fusionner avec les valeurs par défaut
    const mc: any = Object.assign({}, defaultConfig, fileConfig);
    mc.evoo7 = Object.assign({}, defaultConfig.evoo7, fileConfig.evoo7);
    mc.mqtt  = Object.assign({}, defaultConfig.mqtt,fileConfig.mqtt);
    mc.homeassistant  = Object.assign({}, defaultConfig.homeassistant,fileConfig.homeassistant);
    mc.homeassistant.device_info =
        Object.assign({}, defaultConfig.homeassistant?.device_info,fileConfig.homeassistant?.device_info)
    mc.logging = Object.assign({}, defaultConfig.logging,fileConfig.logging);
    mc.advanced = Object.assign({}, defaultConfig.advanced,fileConfig.advanced);
    mc.dataConfigFile = dataFileName
    
    const mergedConfig = mc as Config;
    
    // Créer une instance du logger (sera automatiquement stockée)
    const logger = new Logger(mergedConfig.logging);
    
    // Afficher les informations de configuration via le logger
    logger.info('📋 Configuration finale:');
    logger.info(`   Mode test: ${mergedConfig.testMode ? '✅' : '❌'}`);
    logger.info(`   Mode sans filtre: ${mergedConfig.noFilterMode ? '✅' : '❌'}`);
    logger.info(`   Mode debug: ${mergedConfig.debug ? '✅' : '❌'}`);
    logger.info(`   Fichier de données: ${mergedConfig.dataConfigFile}`);
    logger.info(`   Broker MQTT: ${mergedConfig.mqtt.broker}`);
    logger.info(`   Socket EVOO7: ${mergedConfig.evoo7.socketUrl}`);
    
    return { config: mergedConfig, logger };
}

function setupConfigFiles(configDir: string, dataConfigFile: string, rootDir: string): void {
    // Liste des fichiers à copier depuis la racine vers le répertoire de configuration
    const filesToCopy = [
        { source: 'config.json', target: 'config.json' },
        { source: dataConfigFile, target: path.basename(dataConfigFile) }
    ];

    console.log(`🔍 Recherche des fichiers dans: ${rootDir}`);
    console.log(`📁 Répertoire de configuration: ${configDir}`);

    filesToCopy.forEach(file => {
        const sourcePath = path.join(rootDir, file.source);
        const targetPath = path.join(configDir, file.target);

        console.log(`📄 Vérification de ${sourcePath} → ${targetPath}`);

        // Vérifier si le fichier source existe
        if (fs.existsSync(sourcePath)) {
            console.log(`✅ Fichier source trouvé: ${sourcePath}`);
            // Vérifier si le fichier cible existe
            if (!fs.existsSync(targetPath)) {
                try {
                    copyFileSync(sourcePath, targetPath);
                    console.log(`📄 Fichier copié: ${file.source} → ${configDir}/`);
                } catch (error: any) {
                    console.warn(`⚠️  Impossible de copier ${file.source}: ${error.message}`);
                }
            } else {
                console.log(`ℹ️  Fichier déjà présent: ${targetPath}`);
            }
        } else {
            console.warn(`⚠️  Fichier source introuvable: ${sourcePath}`);
        }
    });
}