import { Discovery, DiscoveryResult, DiscoveryFilterResult } from '../discovery';
import { DataManager } from '../dataManager';
import { DiscoveryFactory } from '../discoveryFactory';

import { Logger } from '../logger';
export class ObjectDiscovery extends Discovery {
    
    protected logger: Logger;

    constructor(dataManager: DataManager, dataName: string, noFilterMode: boolean = false) {
        super(dataManager, dataName, noFilterMode);
    
        this.logger = Logger.getGlobalLogger() || new Logger({
            level: 'info',
            file: 'evoo7_connector.log',
            max_size: '10m',
            max_files: 5
        });}
    
    public getDiscoveries(): DiscoveryResult {
        // Vérifier si cet objet a des enfants
        const hasChildren = this.dataManager.getAllChildDataKeys(this.dataName).length > 0;
        
        // Si l'objet a des enfants, ne pas générer de découverte pour le parent
        // Seuls les enfants auront des messages de découverte
        if (hasChildren) {
            // Générer uniquement des messages de découverte pour les enfants
            this.generateChildDiscoveries();
            return super.getDiscoveries();
        }
        
        // Si l'objet n'a pas d'enfants, ne pas générer de message du tout
        // Les objets sans enfants ne sont pas supportés dans cette implémentation
        return super.getDiscoveries();
    }
    
    private generateChildDiscoveries(): void {
        const childKeys = this.dataManager.getAllChildDataKeys(this.dataName);
        
        if (childKeys.length === 0) {
            return;
        }
        
        // Pour chaque enfant, créer une découverte spécifique
        for (const childKey of childKeys) {
            const childConfig = this.dataManager.getChildDataConfig(this.dataName, childKey);
            console.log(`generateChildDiscoveries`, childConfig)
            if (!childConfig) {
                continue;
            }
            
            // Créer un nom de donnée fictif pour l'enfant
            const childDataName = `${this.dataName}_${childKey}`;
            
            // Créer une entrée temporaire dans la configuration pour cet enfant
            // Utiliser le format personnalisé avec from_json pour parser le JSON
            const tempConfig = {
                ...childConfig,
                description: childConfig.description || `${this.config.description} - ${childKey}`,
                topic_sensor: this.config.topic_sensor,
                format_sensor: `{{ value_json|from_json|attr('${childKey}') }}`,
                ha_consultation_device_class: childConfig.ha_consultation_device_class || 'text',
                ha_consultation_platform: childConfig.ha_consultation_platform || 'sensor',
                ha_update_device_class: childConfig.ha_update_device_class || childConfig.ha_consultation_device_class || 'text',
                ha_update_platform: childConfig.ha_update_platform || childConfig.ha_consultation_platform || 'sensor'
            };
            
            // Créer une découverte pour cet enfant
            try {
                // Créer un DataManager temporaire avec cet enfant
                // Cette approche est simplifiée - dans une implémentation complète,
                // il faudrait une meilleure façon de gérer les enfants
                const childDiscovery = DiscoveryFactory.createDiscovery(
                    this.dataManager, 
                    childDataName, 
                    this.noFilterMode
                );
                
                // Remplacer la configuration temporairement pour cet enfant
                const originalConfig = this.dataManager.getDataProperties(childDataName);
                
                // Stocker l'original si il existe
                const configBackup = {...this.config};
                
                // Mettre à jour la configuration avec les données de l'enfant
                this.config = {
                    ...this.config,
                    ...tempConfig,
                    description: tempConfig.description,
                    ha_consultation_device_class: tempConfig.ha_consultation_device_class,
                    ha_update_device_class: tempConfig.ha_update_device_class
                };
                console.log(`🔧 Config pour ${childDataName}: format_sensor = ${this.config.format_sensor}`);
                
                // Générer les découvertes pour cet enfant
                const childDiscoveries = childDiscovery.getDiscoveries();
                
                // Ajouter les résultats au résultat global
                for (const [topic, message] of Object.entries(childDiscoveries)) {
                    console.log("add child",topic, message)
                    this.addResult(topic, message);
                }
                
                // Restaurer la configuration originale
                this.config = configBackup;
                
            } catch (error) {
                this.logger!.error(`Erreur lors de la génération de la découverte pour l'enfant ${childKey}:`, error);
            }
        }
    }
}