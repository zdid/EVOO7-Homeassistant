import * as socketIo from 'socket.io-client';
import { DataManager } from './dataManager';
import { NewMqttManager } from './newMqttManager';
import { Logger } from './logger';

export class Evoo7Connector {
    private socket: any | null = null;
    private dataManager: DataManager;
    private mqttManager: NewMqttManager;
    private logger: Logger;
    private isConnected: boolean = false;

    constructor(dataManager: DataManager, mqttManager: NewMqttManager, logger: Logger) {
        this.dataManager = dataManager;
        this.mqttManager = mqttManager;
        this.logger = logger;
    }

    public connect(socketUrl: string, user: string, password: string): void {
        this.logger.info(`Connexion à EVOO7 sur ${socketUrl}...`);
        this.logger.debug('Connexion ',user, password);
        
        this.socket = socketIo.connect(socketUrl, {
            reconnectionAttempts: 5,
            reconnectionDelay: 2000,
            timeout: 5000
        });

        this.socket!.on('connect', () => {
            this.logger.info('Connecté à EVOO7');
            this.isConnected = true;
            this.logger.debug('evoo7: envoi authentification');
            this.authenticate(user, password);

        });

        this.socket!.on('disconnect', (reason: any) => {
            this.logger.info(`Déconnecté de EVOO7: ${reason}`);
            this.isConnected = false;
        });

        this.socket!.on('connect_error', (error: any) => {
            this.logger.error(`Erreur de connexion à EVOO7: ${error.message}`, error);
        });

        this.socket!.on('authorized', (message: any) => {
            this.logger.info('Authentification réussie:', message);
        });

        this.socket!.on('unauthorized', (message: any) => {
            this.logger.error('Authentification échouée:', message);
        });

        this.socket!.on('datas', (datas: any) => {
            this.handleEvoo7Data(datas);
        });

        this.socket!.on('description', (data: any) => {
            this.logger.info('Description reçue de EVOO7:');
            this.logger.debug('Contenu:', data);
         });
         
    }

    private authenticate(user: string, password: string): void {
        this.logger.debug("evoo7 authenticate")
        if (this.socket) {
            this.logger.debug("evoo7 authenticate juste avant emit")
            this.socket.emit('identification', { user, passwd: password });
        }
    }

    private handleEvoo7Data(datas: { [key: string]: any }): void {
        if (!this.socket) return;
        
        for (const name in datas) {
            const value = datas[name];
            
            if (this.dataManager.isDataFiltered(name)) {
                this.logger.debug(`Donnée filtrée reçue: ${name} = `,value);
                this.mqttManager.publishData(name, value);
            }
        }
    }

    public updateData(name: string, value: any): void {
        if (!this.socket || !this.isConnected) {
            this.logger.error('Impossible de mettre à jour les données - non connecté à EVOO7');
            return;
        }
        
        if (!this.dataManager.canUpdate(name)) {
            this.logger.info(`La donnée ${name} n'est pas configurable pour mise à jour`);
            return;
        }
        
        this.logger.info(`Mise à jour de ${name} avec la valeur `,value);
        const data = { name, value };
        this.socket.emit('update', data);
    }

    public disconnect(): void {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
            this.isConnected = false;
        }
    }

    public isConnectedToEvoo7(): boolean {
        return this.isConnected;
    }

 
}