import mqtt, { MqttClient, IClientOptions } from 'mqtt';
import fs from 'fs';
import path from 'path';
import { Logger } from './logger';

export class MqttTechnicalManager {
    private client: MqttClient | null = null;
    private discoveryMessages: Record<string, any> = {};
    private discoveryTimeout: NodeJS.Timeout | null = null;
    private logger = Logger.getGlobalLogger();
    
    constructor(
        private config: {
            broker: string;
            user: string;
            password: string;
            qos: number;
        },
        private testMode: boolean,
        private debug: boolean = false
    ) {}
    
    public connect(): void {
       this.logger!.info(`Connexion au broker MQTT ${this.config.broker}...`);
        
        if (this.testMode) {
           this.logger!.info('⚠️  MODE TEST ACTIF - Pas de connexion MQTT réelle');
            return;
        }
        
        const options: IClientOptions = {
            clientId: 'evoo7_homeassistant_connector',
            clean: true,
            reconnectPeriod: 1000,
            connectTimeout: 30 * 1000,
        };
        
        if (this.config.user) {
            options.username = this.config.user;
            options.password = this.config.password;
        }
        
        this.client = mqtt.connect(this.config.broker, options);
        
        this.client.on('connect', () => {
           this.logger!.info('🟢 Connecté au broker MQTT');
        });
        
        this.client.on('error', (error) => {
            this.logger!.error('Erreur MQTT:', error.message);
        });
        
        this.client.on('close', () => {
           this.logger!.info('Connexion MQTT fermée');
        });
    }
    
    public sendDiscoveryMessage(message: object | string, discoveryTopic?: string): void {
        try {
            // Déterminer le topic de découverte si non fourni
            let finalDiscoveryTopic = discoveryTopic;
            if (!finalDiscoveryTopic) {
                const messageObj = typeof message === 'object' ? message : JSON.parse(message);
                const entityType = messageObj.device_class || messageObj.type || 'sensor';
                const objectId = messageObj.unique_id || 'evoo7_unknown';
                finalDiscoveryTopic = `homeassistant/${entityType}/${objectId}/config`;
            }
            
            // Stringification si nécessaire
            const finalMessage = typeof message === 'object' ? JSON.stringify(message, null, 2) : message;
            
            // Mode test: stockage dans un fichier
            if (this.testMode) {
                this.discoveryMessages[finalDiscoveryTopic] = message; // Stocker l'objet original
               this.logger!.info(`📝 Message de découverte stocké (mode test):`);
               this.logger!.info(`   Topic: ${finalDiscoveryTopic}`);
               this.logger!.info(`   Message:`, message);
                return;
            }
            
            // Vérification de la connexion
            if (!this.client) {
                this.logger!.error('❌ Impossible d/envoyer - client MQTT non connecté');
                return;
            }
            
            // Log avant envoi
           this.logger!.info(`📤 Envoi du message de découverte:`);
           this.logger!.info(`   Topic: ${finalDiscoveryTopic}`);
           this.logger!.info(`   Message:`, typeof message === 'object' ? message : JSON.parse(finalMessage));
            
            // Envoi MQTT
            this.client.publish(finalDiscoveryTopic, finalMessage, {
                qos: this.config.qos as mqtt.QoS,
                retain: true
            }, (error) => {
                if (error) {
                    this.logger!.error(`❌ Erreur d'envoi sur ${finalDiscoveryTopic}:`, error.message);
                } else {
                   this.logger!.info(`✅ Message envoyé avec succès sur ${finalDiscoveryTopic}`);
                }
            });
            
        } catch (error) {
            this.logger!.error('❌ Erreur lors du traitement du message:', error);
        }
    }
    
    public publishData(topic: string, value: any): void {
        if (this.testMode) {
           this.logger!.info(`[TEST MODE] Publication sur ${topic}:`, value);
            return;
        }
        
        if (!this.client) {
            this.logger!.error('❌ Impossible de publier - client MQTT non connecté');
            return;
        }
        
        // Préparation de la valeur
        const payload = typeof value === 'object' ? JSON.stringify(value) : String(value);
        
        // Publication
        this.client.publish(topic, payload, {
            qos: this.config.qos as mqtt.QoS
        }, (error) => {
            if (error) {
                this.logger!.error(`❌ Erreur de publication sur ${topic}:`, error.message);
            } else {
               this.logger!.info(`✅ Publication réussie sur ${topic}:`, value);
            }
        });
    }
    
    public writeDiscoveryMessagesToFile(outputPath: string = path.join(__dirname, '../discovery_messages.json')): void {
        try {
            const outputContent = JSON.stringify(this.discoveryMessages, null, 2);
            fs.writeFileSync(outputPath, outputContent, 'utf-8');
           this.logger!.info(`📝 Messages de découverte écrits dans ${outputPath}`);
        } catch (error) {
            this.logger!.error('❌ Erreur d/écriture:', error);
        }
    }
    
    public disconnect(): void {
        if (this.discoveryTimeout) {
            clearTimeout(this.discoveryTimeout);
            this.discoveryTimeout = null;
        }
        
        if (this.client) {
            this.client.end();
            this.client = null;
        }
    }
    
    public isConnected(): boolean {
        return this.client !== null;
    }
}