
import { DataManager } from './dataManager';
import { Discovery } from './discovery';
import { TemperatureDiscovery } from './discoveryTypes/temperatureDiscovery';
import { NumberDiscovery } from './discoveryTypes/numberDiscovery';
import { EnumDiscovery } from './discoveryTypes/enumDiscovery';
import { BinarySensorDiscovery } from './discoveryTypes/binarySensorDiscovery';
import { TextDiscovery } from './discoveryTypes/textDiscovery';
import { ObjectDiscovery } from './discoveryTypes/objectDiscovery';
import { SelectDiscovery } from './discoveryTypes/selectDiscovery';

import { Logger } from './logger';
export class DiscoveryFactory {
    private static typeMap: Record<string, new (dataManager: DataManager, dataName: string, noFilterMode: boolean) => Discovery> = {
        'temperature': TemperatureDiscovery,
        'number': NumberDiscovery,
        'enum': EnumDiscovery,
        'binary_sensor': BinarySensorDiscovery,
        'text': TextDiscovery,
        'object': ObjectDiscovery,
        'select': SelectDiscovery
    };
    
    public static createDiscovery(dataManager: DataManager, dataName: string, noFilterMode: boolean = false): Discovery {
        const config = dataManager.getDataProperties(dataName);
        const haType = config.ha_consultation_device_class || config.type || 'sensor';
        
        // Trouver la classe appropriée ou utiliser TextDiscovery par défaut
        console.log(`DiscoveryFactory hatype ${haType}`)
        const DiscoveryClass = this.typeMap[haType] || TextDiscovery;
        
        return new DiscoveryClass(dataManager, dataName, noFilterMode);
    }
}