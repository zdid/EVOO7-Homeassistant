import mqtt, { MqttClient, IClientOptions } from 'mqtt';
import { DataManager } from './dataManager';
import { DiscoveryFactory } from './discoveryFactory';
import { ThermostatDiscoveryFactory } from './thermostatDiscoveryFactory';
import { DiscoveryResult } from './discovery';
import fs from 'fs';
import path from 'path';
import { Logger } from './logger';

export class NewMqttManager {
    private client: MqttClient | null = null;
    private dataManager: DataManager;
    private config: {
        broker: string;
        user: string;
        password: string;
        qos: number;
    };
    private testMode: boolean;
    private debug: boolean;
    private logger: Logger;
    private discoveryMessages: Record<string, any> = {};
    private discoveryTimeout: NodeJS.Timeout | null = null;
    private updateCallback: ((dataName: string, value: any) => void) | null = null;

    constructor(
        dataManager: DataManager,
        config: {
            broker: string;
            user: string;
            password: string;
            qos: number;
        },
        testMode: boolean,
        debug?: boolean,
        logger?: Logger
    ) {
        this.dataManager = dataManager;
        this.config = config;
        this.testMode = testMode;
        this.debug = debug || false;
        this.logger = logger || new Logger({
            level: 'info',
            file: 'evoo7_connector.log',
            max_size: '10m',
            max_files: 5
        });
    }

    /**
     * Supprime les accents d'une chaîne
     * @param str La chaîne à traiter
     * @returns La chaîne sans accents
     */
    private removeAccents(str: string): string {
        return str.normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[\u00C0-\u00C5]/g, 'A')
            .replace(/[\u00C8-\u00CB]/g, 'E')
            .replace(/[\u00CC-\u00CF]/g, 'I')
            .replace(/[\u00D2-\u00D6]/g, 'O')
            .replace(/[\u00D9-\u00DC]/g, 'U')
            .replace(/[\u00E0-\u00E5]/g, 'a')
            .replace(/[\u00E8-\u00EB]/g, 'e')
            .replace(/[\u00EC-\u00EF]/g, 'i')
            .replace(/[\u00F2-\u00F6]/g, 'o')
            .replace(/[\u00F9-\u00FC]/g, 'u')
            .replace(/[\u00C7]/g, 'C')
            .replace(/[\u00E7]/g, 'c');
    }
    
    /**
     * Supprime les accents et les caractères spéciaux d'un nom de topic
     * @param str La chaîne à traiter
     * @returns La chaîne normalisée pour les topics
     */
    private removeAccentsFromTopic(str: string): string {
        return str.normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9_]/g, '_');
    }

    public connect(): void {
        this.logger.info(`Connexion au broker MQTT ${this.config.broker}...`);
        
        if (this.testMode) {
            this.logger.warn('⚠️  MODE TEST ACTIF - Pas de connexion MQTT réelle, messages écrits dans un fichier');
            this.logger.info('📝 Génération des messages de découverte...');
            this.sendDiscoveryMessages();
            return;
        }
        
        const options: IClientOptions = {
            clientId: 'evoo7_homeassistant_connector',
            clean: true,
            reconnectPeriod: 1000,
            connectTimeout: 30 * 1000,
            // Configuration du Last Will and Testament (LWT)
            will: {
                topic: 'evoo7/status',
                payload: 'offline',
                qos: this.config.qos as mqtt.QoS,
                retain: true
            }
        };

        if (this.config.user) {
            options.username = this.config.user;
            options.password = this.config.password;
        }

        this.client = mqtt.connect(this.config.broker, options);

        this.client.on('connect', () => {
            this.logger.info('🟢 Connecté au broker MQTT');
            
            // Publier le statut "online"
            this.publishStatus('online');
            
            this.setupSubscriptions();
            
            // Planifier l'envoi des messages de découverte après un délai
            this.logger.info('📝 Planification de l\'envoi des messages de découverte dans 5 secondes...');
            this.discoveryTimeout = setTimeout(() => {
                this.logger.info('⏰ Délai écoulé - envoi des messages de découverte');
                this.sendDiscoveryMessages();
            }, 5000); // 5 secondes de délai
        });

        this.client.on('error', (error) => {
            this.logger.error('Erreur MQTT:', error.message);
        });

        this.client.on('message', (topic, message) => {
            this.handleMqttMessage(topic, message);
        });

        this.client.on('close', () => {
            this.logger.info('Connexion MQTT fermée');
        });
    }

    private setupSubscriptions(): void {
        if (!this.client) return;
        
        // S'abonner au topic de statut Home Assistant
        this.client.subscribe('homeassistant/status', { qos: this.config.qos as mqtt.QoS });
        this.logger.info('Abonné à homeassistant/status pour détecter la connexion de Home Assistant');
        
        const commandTopic = 'evoo7/command/#';
        this.client.subscribe(commandTopic, { qos: this.config.qos as mqtt.QoS });
        this.logger.info(`Abonné à ${commandTopic} pour les mises à jour`);
    }

    private handleMqttMessage(topic: string, message: Buffer): void {
        const messageStr = message.toString();
        this.logger.info(`Message MQTT reçu sur ${topic}: ${messageStr}`);
        
        if (topic === 'homeassistant/status') {
            if (messageStr === 'online') {
                // Si le timeout est toujours en cours, l'annuler
                if (this.discoveryTimeout) {
                    clearTimeout(this.discoveryTimeout);
                    this.discoveryTimeout = null;
                    this.logger.info('⏹️  Timeout annulé - Home Assistant est en ligne');
                }
                
                // Envoyer les messages de découverte seulement si pas déjà envoyés
                this.logger.info('🔵 Home Assistant est en ligne - envoi des messages de découverte');
                this.sendDiscoveryMessages();
            } else {
                this.logger.info(`🟡 Statut Home Assistant reçu: ${messageStr} (en attente de "online")`);
            }
            return;
        }
        
        // Extraire le nom de la donnée du topic
        let dataName: string | null = null;
        
        if (topic.startsWith('evoo7/command/')) {
            const topicParts = topic.split('/');
            if (topicParts.length >= 3) {
                dataName = topicParts[topicParts.length - 1];
                this.logger.info(`📩 Message de commande reçu pour ${dataName}`);
            }
        }
        
        if (!dataName) {
            this.logger.warn(`⚠️  Format de topic non reconnu: ${topic}`);
            return;
        }
        
        if (dataName) {
            try {
                const parsedValue = this.dataManager.safeParseValue(messageStr);
                const value = parsedValue !== messageStr ? parsedValue : messageStr;
                
                if (this.dataManager.validateValue(dataName, value)) {
                    this.logger.info(`Mise à jour demandée pour ${dataName}:`, value);
                    
                    if (this.updateCallback) {
                        this.updateCallback(dataName, value);
                    }
                } else {
                    this.logger.error(`❌ Valeur invalide pour ${dataName}:`, value, '- Valeur rejetée');
                    
                    const errorTopic = `evoo7/${dataName}/error`;
                    const errorMessage = JSON.stringify({
                        error: 'Invalid value',
                        received: value,
                        valid_range: this.getValidRangeDescription(dataName)
                    });
                    
                    this.client?.publish(errorTopic, errorMessage, { qos: this.config.qos as mqtt.QoS });
                }
            } catch (error) {
                this.logger.error(`Erreur lors du traitement du message pour ${dataName}:`, error);
            }
        }
    }

    private getValidRangeDescription(dataName: string): string {
        const config = this.dataManager.getDataProperties(dataName);
        
        if (config.possible_values && config.possible_values.length > 0) {
            return `Possible values: ${config.possible_values.join(', ')}`;
        }
        
        let description = '';
        if (config.min !== undefined && config.min !== null) {
            description += `min: ${config.min}`;
        }
        
        if (config.max !== undefined && config.max !== null) {
            if (description) description += ', ';
            description += `max: ${config.max}`;
        }
        
        return description || 'No specific range defined';
    }

    private prepareValueForMqtt(value: any): string {
        if (typeof value === 'object' && value !== null) {
            try {
                return JSON.stringify(value);
            } catch (error) {
                this.logger.error('Erreur lors de la stringification JSON:', error);
                return String(value);
            }
        }
        
        return String(value);
    }

    public publishData(dataName: string, value: any): void {
        if (this.testMode) {
            this.logger.info(`[TEST MODE] Publication de ${dataName}:`, value);
            return;
        }
        
        if (!this.client) {
            this.logger.error('Impossible de publier - client MQTT non connecté');
            return;
        }
        
        // Récupérer le topic depuis la configuration ou en générer un
        let topic = this.dataManager.getTopicSensor(dataName);
        if (!topic) {
            // Générer le topic en supprimant les accents du dataName
            const normalizedDataName = this.removeAccentsFromTopic(dataName);
            topic = `evoo7/${normalizedDataName}/state`;
        }
        
        // Transmettre les données telles quelles sans utiliser formatSensor
        // Si c'est un objet, le convertir en JSON, sinon le convertir en chaîne
        let payload: string;
        if (typeof value === 'object' && value !== null) {
            // C'est un objet, le convertir en JSON
            payload = JSON.stringify(value);
        } else {
            // C'est une valeur simple, la convertir en chaîne et supprimer les accents
            payload = this.removeAccents(String(value));
        }
        
        this.client.publish(topic, payload, { qos: this.config.qos as mqtt.QoS , retain:true}, (error) => {
            if (error) {
                this.logger.error(`Erreur lors de la publication sur ${topic}:`, error.message);
            } else {
                this.logger.info(`Publié ${topic}:`, typeof value === 'object' ? 'object' : value);
            }
        });
    }

    /**
     * Publie un message de statut sur le topic evoo7/status
     * @param status Le statut à publier ('online' ou 'offline')
     */
    private publishStatus(status: string): void {
        const statusTopic = 'evoo7/status';
        
        if (this.testMode) {
            this.logger.info(`[TEST MODE] Publication du statut ${status} sur ${statusTopic}`);
            return;
        }
        
        if (!this.client) {
            this.logger.error('❌ Impossible de publier le statut - client MQTT non connecté');
            return;
        }
        
        this.client.publish(statusTopic, status, { 
            qos: this.config.qos as mqtt.QoS, 
            retain: true 
        }, (error) => {
            if (error) {
                this.logger.error(`❌ Erreur de publication du statut sur ${statusTopic}: ${error.message}`);
            } else {
                this.logger.info(`🟢 Statut publié sur ${statusTopic}: ${status}`);
            }
        });
    }

    public sendDiscoveryMessages(): void {
        this.logger.info('📋 Début de la génération des messages de découverte');
        this.discoveryMessages = {};
        
        const dataConfig = this.dataManager.getDataConfig();
        this.logger.info(`📊 Configuration chargée avec ${Object.keys(dataConfig).length} entrées`);
        
        let discoveryCount = 0;
        let emptyDiscoveryCount = 0;
        let skippedCount = 0;
        
        for (const dataName in dataConfig) {
            // Ignorer les données metadata
            if (dataName.startsWith('_metadata')) {
                this.logger.info(`🚫 ${dataName} ignoré (donnée système exclue)`);
                skippedCount++;
                continue;
            }
            
            try {
                const discovery = DiscoveryFactory.createDiscovery(this.dataManager, dataName, this.dataManager['noFilterMode']);
                const discoveries = discovery.getDiscoveries();
                
                // Ne pas ignorer les discoveries même si elles sont vides
                // Les messages vides sont importants pour indiquer à Home Assistant
                // de supprimer les entités obsolètes
                
                // Ajouter les messages de découverte au résultat global
                for (const [topic, message] of Object.entries(discoveries)) {
                    this.discoveryMessages[topic] = message;
                    
                    // Compter seulement les messages non vides
                    if (typeof message !== 'string' || message !== '') {
                        discoveryCount++;
                    }
                    
                    this.logger.info(`✅ Message de découverte généré pour ${dataName} sur ${topic}`);
                }
                
            } catch (error) {
                this.logger.error(`❌ Erreur lors de la génération des messages pour ${dataName}:`, error);
                skippedCount++;
            }
        }
        
        // Générer les messages de découverte pour les thermostats
        this.sendThermostatDiscoveryMessages();
        
        this.logger.info(`📈 Résumé de la génération des messages de découverte:`);
        this.logger.info(`   ✅ Messages de découverte générés: ${discoveryCount}`);
        this.logger.info(`   ⏭️  Entités ignorées: ${skippedCount}`);
        this.logger.info(`   📋 Total traité: ${Object.keys(dataConfig).length}`);
        
        if (this.testMode) {
            this.logger.info('📝 Écriture des messages de découverte dans un fichier (mode test)');
            this.writeDiscoveryMessagesToFile();
        } else {
            this.logger.info('📤 Messages de découverte envoyés via MQTT (mode normal)');
            this.sendAllDiscoveryMessages();
        }
    }

    private sendThermostatDiscoveryMessages(): void {
        this.logger.info('🔥 Début de la génération des messages de découverte pour les thermostats');
        
        // Utiliser la factory pour créer les découvertes de thermostats
        const thermostatDiscoveries = ThermostatDiscoveryFactory.createThermostatDiscoveries(this.dataManager);
        
        // Ajouter les découvertes de thermostats aux messages globaux
        for (const discovery of thermostatDiscoveries) {
            this.discoveryMessages[discovery.topic] = discovery.message;
            this.logger.info(`✅ Message de découverte de thermostat ajouté: ${discovery.topic}`);
        }
    }

    private sendAllDiscoveryMessages(): void {
        for (const [topic, message] of Object.entries(this.discoveryMessages)) {
            this.sendDiscoveryMessage(message, topic);
        }
    }

    private sendDiscoveryMessage(message: string | object, discoveryTopic?: string): void {
        try {
            let finalDiscoveryTopic = discoveryTopic;
            
            if (!finalDiscoveryTopic) {
                const messageObj = typeof message === 'object' ? message : JSON.parse(message);
                const entityType = messageObj.device_class || messageObj.type || 'sensor';
                const objectId = messageObj.unique_id || 'evoo7_unknown';
                finalDiscoveryTopic = `homeassistant/${entityType}/${objectId}/config`;
            }
            
            const finalMessage = typeof message === 'object' ? JSON.stringify(message, null, 2) : message;
            
            if (this.testMode) {
                this.discoveryMessages[finalDiscoveryTopic] = message;
                this.logger.info(`📝 Message de découverte stocké (mode test):`);
                this.logger.info(`   Topic: ${finalDiscoveryTopic}`);
                this.logger.info(`   Message:`, typeof message === 'object' ? message : JSON.parse(finalMessage));
                return;
            }
        
            if (!this.client) {
                this.logger.error("❌ Impossible d'envoyer le message de découverte - client MQTT non connecté");
                return;
            }
        
            this.logger.info(`📤 Envoi du message de découverte:`);
            this.logger.info(`   Topic: ${finalDiscoveryTopic}`);
            if (typeof message === 'object') {
                this.logger.info(`   Message:`, message);
            } else if (finalMessage !== '') {
                try {
                    this.logger.info(`   Message:`, JSON.parse(finalMessage));
                } catch (e) {
                    this.logger.info(`   Message:`, finalMessage);
                }
            } else {
                this.logger.info(`   Message: (vide - suppression de l'entité)`);
            }
        
            this.client.publish(finalDiscoveryTopic, finalMessage, { 
                qos: this.config.qos as mqtt.QoS, 
                retain: true 
            }, (error) => {
                if (error) {
                    this.logger.error(`❌ Erreur lors de l'envoi du message de découverte sur ${finalDiscoveryTopic}:`, error.message);
                } else {
                    if (finalMessage !== '') {
                        try {
                            const messageObj = JSON.parse(finalMessage);
                            this.logger.info(`✅ Message de découverte envoyé avec succès:`);
                            this.logger.info(`   Topic: ${finalDiscoveryTopic}`);
                            this.logger.info(`   State topic: ${messageObj.state_topic || 'inconnu'}`);
                            
                            if (messageObj.command_topic) {
                                this.logger.info(`   Command topic: ${messageObj.command_topic}`);
                            }
                        } catch (e) {
                            this.logger.info(`✅ Message de découverte envoyé avec succès:`);
                            this.logger.info(`   Topic: ${finalDiscoveryTopic}`);
                            this.logger.info(`   Message: ${finalMessage}`);
                        }
                    } else {
                        this.logger.info(`✅ Message de découverte vide envoyé avec succès (suppression de l'entité):`);
                        this.logger.info(`   Topic: ${finalDiscoveryTopic}`);
                    }
                }
            });
        
        } catch (error) {
            this.logger.error('❌ Erreur lors du traitement du message de découverte:', error);
            const messageStr = typeof message === 'object' ? JSON.stringify(message) : message;
            
            // Pour les messages vides, c'est normal, ne pas afficher d'erreur
            if (messageStr !== '') {
                this.logger.info('📄 Message non envoyé:', messageStr.substring(0, 200) + '...');
            }
        }
    }

    private writeDiscoveryMessagesToFile(): void {
        const outputPath = path.join(__dirname, '../discovery_messages.json');
        const outputContent = JSON.stringify(this.discoveryMessages, null, 2);
        
        try {
            fs.writeFileSync(outputPath, outputContent, 'utf-8');
            this.logger.info(`Messages de découverte écrits dans ${outputPath}`);
        } catch (error) {
            this.logger.error("Erreur lors de l'écriture des messages de découverte:", error);
        }
    }

    public disconnect(): void {
        if (this.discoveryTimeout) {
            clearTimeout(this.discoveryTimeout);
            this.discoveryTimeout = null;
        }
        
        if (this.client) {
            // Publier le statut "offline" avant de se déconnecter
            // Note: Le LWT gérera automatiquement les déconnexions inattendues
            this.publishStatus('offline');
            this.client.end();
            this.client = null;
        }
    }

    public isConnected(): boolean {
        return this.client !== null;
    }

    public onUpdateRequest(callback: (dataName: string, value: any) => void): void {
        this.updateCallback = callback;
    }
}