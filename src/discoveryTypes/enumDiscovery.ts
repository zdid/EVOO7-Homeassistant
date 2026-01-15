import { Discovery, DiscoveryResult, DiscoveryFilterResult } from '../discovery';
import { DataManager } from '../dataManager';

import { Logger } from '../logger';
export class EnumDiscovery extends Discovery {
    
    protected logger: Logger;

    constructor(dataManager: DataManager, dataName: string, noFilterMode: boolean = false) {
        super(dataManager, dataName, noFilterMode);
    
        this.logger = Logger.getGlobalLogger() || new Logger({
            level: 'info',
            file: 'evoo7_connector.log',
            max_size: '10m',
            max_files: 5
        });
    }
    
    public getDiscoveries(): DiscoveryResult {
        const filterResult = this.applyFilter();
        const { consultationTopic, updateTopic } = this.getDiscoveryTopics();
        
        let consultationConfig: any = null;
        let updateConfig: any = null;
        
        // Créer les configurations selon le résultat du filtre
        switch (filterResult) {
            case DiscoveryFilterResult.NONE2:
                // Les deux messages doivent être vides
                this.addResult(consultationTopic, '');
                this.addResult(updateTopic, '');
                break;
                
            case DiscoveryFilterResult.NONE:
                // Seul le message de consultation doit être vide
                this.addResult(consultationTopic, '');
                break;
                
            case DiscoveryFilterResult.CONSULTATION_ONLY:
                // Créer un message de découverte pour un capteur enum
                consultationConfig = {
                    ...this.createBaseConfig(),
                    device_class: this.getConsultationDeviceClass() || 'enum',
                    unit_of_measurement: this.config.unit || '',
                    // Utiliser format_sensor pour le template de valeur
                    value_template: this.config.format_sensor || '{{ value }}'
                };
                this.addResult(consultationTopic, consultationConfig);
                
                // Le message d'update doit être vide
                this.addResult(updateTopic, '');
                break;
                
            case DiscoveryFilterResult.UPDATE:
                // Créer un message de découverte pour un capteur enum avec commande
                updateConfig = {
                    ...this.createBaseConfig(),
                    device_class: this.getUpdateDeviceClass() || 'enum',
                    unit_of_measurement: this.config.unit || '',
                    command_topic: this.config.topic_update,
                    options: this.config.possible_values ? Object.values(this.config.possible_values) : [],
                    // Utiliser format_update pour le template de valeur
                    value_template: this.config.format_sensor || '{{ value }}',
                    command_template: this.config.format_update || '{{ value }}'
                };
                this.addResult(updateTopic, updateConfig);
                
                // Le message de consultation doit être vide
                this.addResult(consultationTopic, '');
                break;
        }
        
        // Appliquer les règles de suppression des messages vides
        this.applyEmptyMessageRules(filterResult, this.results, consultationTopic, updateTopic);
        
        return super.getDiscoveries();
    }
}