import { MqttClient } from 'mqtt';

import { Logger } from './logger';
export class SubscriptionManager {
    
    protected logger: Logger;

    constructor(
        private mqttClient: MqttClient,
        private onDataUpdate: (dataName: string, value: any) => void
    ) {
        this.logger = Logger.getGlobalLogger() || new Logger({
            level: 'info',
            file: 'evoo7_connector.log',
            max_size: '10m',
            max_files: 5
        });
    }
    
    public setupSubscriptions(): void {
        // Abonnement au topic de statut Home Assistant
        this.mqttClient.subscribe('homeassistant/status', { qos: 0 }, () => {
            this.logger!.debug('Abonné à homeassistant/status');
        });
        
        // Abonnement à tous les topics de commande EVOO7
        this.mqttClient.subscribe('evoo7/command/#', { qos: 0 }, () => {
            this.logger!.debug('Abonné à evoo7/command/#');
        });
    }
    
    public handleIncomingMessage(topic: string, message: Buffer, sendDiscoveryMessages?: () => void): void {
        try {
            const messageStr = message.toString();
            
            // Log du message reçu
            this.logger!.debug(`📩 Message MQTT reçu:`);
            this.logger!.debug(`   Topic: ${topic}`);
            this.logger!.debug(`   Contenu: ${messageStr}`);
            
            // Vérifier si c'est un message de statut Home Assistant
            if (topic === 'homeassistant/status') {
                if (messageStr === 'online') {
                    this.logger!.debug('🟢 Home Assistant est en ligne - Envoi des messages de découverte...');
                    // Déclencher l'envoi des messages de découverte
                    if (sendDiscoveryMessages) {
                        sendDiscoveryMessages();
                    }
                } else {
                    this.logger!.debug(`🟡 Statut Home Assistant: ${messageStr}`);
                }
                return;
            }
            
            // Vérifier si c'est un message de commande EVOO7
            if (topic.startsWith('evoo7/command/')) {
                this.handleEvoo7Command(topic, messageStr);
            }
            
        } catch (error) {
            this.logger!.error('❌ Erreur lors du traitement du message:', error);
        }
    }
    
    private handleEvoo7Command(topic: string, messageStr: string): void {
        // Extraire le nom de la donnée du topic
        // Format attendu: evoo7/command/<data_name>
        const topicParts = topic.split('/');
        if (topicParts.length < 3) {
            console.warn(`⚠️  Format de topic non reconnu: ${topic}`);
            return;
        }
        
        const dataName = topicParts[topicParts.length - 1];
        
        // Essayer de parser le message en JSON, sinon utiliser la valeur brute
        let parsedValue;
        try {
            parsedValue = JSON.parse(messageStr);
            this.logger!.debug(`📩 Message parsé en objet:`);
            this.logger!.debug(`   Donnée: ${dataName}`);
            this.logger!.debug(`   Valeur:`, parsedValue);
        } catch (e) {
            parsedValue = messageStr;
            this.logger!.debug(`📩 Message en valeur brute:`);
            this.logger!.debug(`   Donnée: ${dataName}`);
            this.logger!.debug(`   Valeur: ${parsedValue}`);
        }
        
        // Appeler le callback avec la valeur (objet ou brute)
        if (this.onDataUpdate) {
            this.onDataUpdate(dataName, parsedValue);
        }
    }
    
    public on(event: string, callback: (topic: string, message: Buffer) => void): void {
        this.mqttClient.on(event, callback);
    }
}