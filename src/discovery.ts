import { DEFAULT_CIPHERS } from 'tls';
import { DataManager } from './dataManager';
import { Logger } from './logger';

export type DiscoveryMessage = {
    [key: string]: any;
};

export type DiscoveryResult = Record<string, DiscoveryMessage | string>;

export enum DiscoveryFilterResult {
    NONE2 = 'none2',      // consultation: false, update: false
    NONE = 'none',        // consultation: false
    CONSULTATION_ONLY = 'consultation_only', // consultation: true, update: false
    UPDATE = 'update'     // consultation: true, update: true
}

export abstract class Discovery {
    protected dataManager: DataManager;
    protected dataName: string;
    protected config: any;
    protected noFilterMode: boolean;
    protected results: Record<string, string| object> = {};
    protected logger: Logger;
    
    constructor(dataManager: DataManager, dataName: string, noFilterMode: boolean = false) {
        this.dataManager = dataManager;
        this.dataName = dataName;
        this.noFilterMode = noFilterMode;
        this.logger = Logger.getGlobalLogger() || new Logger({
            level: 'info',
            file: 'evoo7_connector.log',
            max_size: '10m',
            max_files: 5
        });
        this.config = dataManager.getDataProperties(dataName);
    }
    
    protected applyFilter(): DiscoveryFilterResult {
        // Règle 1: noFilterMode force tout à true
        let update = false;
        let consultation = false;
        let ret = DiscoveryFilterResult.NONE2;
        update = this.config.update;
        consultation = this.config.update || this.config.consultation;

        if (this.noFilterMode) {
            consultation = true;
            update = true;
        }
        if(! this.config.possible_update) {
            update = false;
        }
        if (update === true) {
            consultation = true;
        }
        
        if(!consultation) {
             if(this.config.possible_update) {
               ret =  DiscoveryFilterResult.NONE2
             } else {
                ret = DiscoveryFilterResult.NONE
             } 
        } else { 
            if(update) {
                ret = DiscoveryFilterResult.UPDATE
            } else {
                ret = DiscoveryFilterResult.CONSULTATION_ONLY;
            }
        }
       console.log("applyFilter", this.dataName,ret)
       return ret;

    }
    protected addResult (topic:string , result: object | string) : void {
       
        if (! this.results[topic]) {
            this.results[topic] = result;
        } else { // result topic have content
            if(result){
               this.results[topic] = result;      
            } // else on n'ecarse pas avec un vide
        }
    }

    public getDiscoveries(): DiscoveryResult {
      return this.results;
    }
    protected getDiscoveryTopics(): { consultationTopic: string; updateTopic: string } {
        return {
            consultationTopic: this.getConsultationTopic(),
            updateTopic: this.getUpdateTopic()
        };
    }
    
    protected createBaseConfig(): any {
        // Récupérer la suggested_area depuis _metadata ou utiliser 'Evoo7' par défaut
        const metadata = this.dataManager.getDataConfig()['_metadata'];
        const suggestedArea = metadata?.suggested_area || 'Evoo7';
        
        const deviceInfo = {
            identifiers: ['evoo7_domotique'],
            name: 'EVOO7 Domotique',
            manufacturer: 'EVOO7',
            model: 'Domotic System',
            suggested_area: suggestedArea
        };
        
        const displayName = this.config.description || this.dataName;
        
        // Ne pas définir value_template ici - chaque classe de découverte le définira
        // en fonction de ses besoins spécifiques (format_sensor pour consultation, format_update pour mise à jour)
        
        return {
            name: displayName,
            unique_id: `evoo7_${this.dataName}`,
            state_topic: this.config.topic_sensor || `evoo7/${this.dataName}/state`,
            availability_topic: 'evoo7/status',
            device: deviceInfo
            // value_template sera ajouté par les classes spécifiques
        };
    }
    
    protected getConsultationPlatform(): string {
        return this.config.ha_consultation_platform || 'sensor';
    }
    
    protected getUpdatePlatform(): string {
        return this.config.ha_update_platform || this.getConsultationPlatform();
    }
    
    protected getConsultationDeviceClass(): string {
        return this.config.ha_consultation_device_class || '';
    }
    
    protected getUpdateDeviceClass(): string {
        return this.config.ha_update_device_class || this.getConsultationDeviceClass();
    }
    
    protected getDiscoveryTopic(entityType: string): string {
        // Supprimer les accents du nom pour le topic
        const normalizedDataName = this.removeAccentsFromTopic(this.dataName);
        return `homeassistant/${entityType}/evoo7_${normalizedDataName}/config`;
    }
    
    /**
     * Supprime les accents et les caractères spéciaux d'un nom de topic
     * @param str La chaîne à traiter
     * @returns La chaîne normalisée pour les topics
     */
    protected removeAccentsFromTopic(str: string): string {
        return str.normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9_]/g, '_');
    }
    
    protected getConsultationTopic(): string {
        return this.getDiscoveryTopic(this.getConsultationPlatform());
    }
    
    protected getUpdateTopic(): string {
        return this.getDiscoveryTopic(this.getUpdatePlatform());
    }
    
    protected applyEmptyMessageRules(
        filterResult: DiscoveryFilterResult,
        result: DiscoveryResult,
        consultationTopic: string,
        updateTopic: string
    ): void {
        const samePlatform = this.getConsultationPlatform() === this.getUpdatePlatform();
        
        if (samePlatform) {
            // Cas NONE2 : les deux messages sont vides, en garder un seul
            if (filterResult === DiscoveryFilterResult.NONE2) {
                // Vérifier que les deux sont bien des chaînes vides avant de supprimer
                if (typeof result[consultationTopic] === 'string' && result[consultationTopic] === '' &&
                    typeof result[updateTopic] === 'string' && result[updateTopic] === '') {
                    delete result[updateTopic]; // Garder seulement le message de consultation vide
                }
            }
            // Cas où un seul message est vide
            else if (filterResult === DiscoveryFilterResult.CONSULTATION_ONLY && 
                     typeof result[updateTopic] === 'string' && result[updateTopic] === '') {
                delete result[updateTopic];
            }
            else if (filterResult === DiscoveryFilterResult.UPDATE && 
                     typeof result[consultationTopic] === 'string' && result[consultationTopic] === '') {
                delete result[consultationTopic];
            }
            // Cas NONE : seul le message de consultation est vide
            else if (filterResult === DiscoveryFilterResult.NONE && 
                     typeof result[consultationTopic] === 'string' && result[consultationTopic] === '') {
                delete result[consultationTopic];
            }
        }
    }
}