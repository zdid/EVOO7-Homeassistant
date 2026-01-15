
import { DataManager } from './dataManager';
import { ThermostatDiscovery } from './thermostatDiscovery';



export class ThermostatDiscoveryFactory {

    public static createThermostatDiscoveries(dataManager: DataManager): Array<{ message: any, topic: string }> {
        const thermostats = dataManager.getThermostats();
        const discoveries: Array<{ message: any, topic: string }> = [];
        
        if (!thermostats) {
            console.warn('🟡 Aucun thermostat trouvé dans la configuration');
            return discoveries;
        }
        
        console.log(`📊 ${Object.keys(thermostats).length} thermostat(s) trouvé(s)`);
        
        for (const thermostatName in thermostats) {
            console.info(`🔍 Création de la découverte pour le thermostat ${thermostatName}`);
            try {
                const thermostatDiscovery = new ThermostatDiscovery(dataManager, thermostatName);
                const discovery = thermostatDiscovery.getDiscovery();
                discoveries.push(discovery);
                console.debug(`✅ Découverte créée pour ${thermostatName}: ${discovery.topic}`);
            } catch (error) {
                console.error(`❌ Erreur lors de la création de la découverte pour ${thermostatName}:`, error);
            }
        }
        
        return discoveries;
    }
}