import { DataManager } from './dataManager';

import { Logger } from './logger';
export type ThermostatDiscoveryMessage = {
    [key: string]: any;
};

export class ThermostatDiscovery {
    private dataManager: DataManager;
    private thermostatName: string;
    private thermostatConfig: any;
    protected logger: Logger|undefined;
    
    constructor(dataManager: DataManager, thermostatName: string) {
        this.dataManager = dataManager;
        this.thermostatName = thermostatName;
        this.thermostatConfig = this.dataManager.getThermostatInfo(thermostatName);

        this.logger = Logger.getGlobalLogger();
    }
    
    public getDiscovery(): { message: ThermostatDiscoveryMessage, topic: string } {
        const modeTopic = this.dataManager.getThermostatModeTopic(this.thermostatName);
        const currentTempTopic = this.dataManager.getThermostatCurrentTempTopic(this.thermostatName);

        const tempStateTopic   = this.dataManager.getThermostatTempStateTopic(this.thermostatName);
        const tempCommandTopic = this.dataManager.getThermostatTempCommandTopic(this.thermostatName);
//        const tempCommandUpdateTopic = this.dataManager.getThermostatTempCommandUpdateTopic(this.thermostatName);
        const modeCommandTopic = this.dataManager.getThermostatModeCommandTopic(this.thermostatName);
        const modeOptions = this.dataManager.getThermostatModeOptions(this.thermostatName);
        const tempStep = this.dataManager.getThermostatTempStep(this.thermostatName);
        const tempMin = this.dataManager.getThermostatTempMin(this.thermostatName);
        const tempMax = this.dataManager.getThermostatTempMax(this.thermostatName);
        const modeStateTemplate = this.dataManager.getThermostatModeStateTemplate(this.thermostatName);
        const modeCommandTemplate = this.dataManager.getThermostatModeCommandTemplate(this.thermostatName);
        const normalizedDataName = this.removeAccents(this.thermostatName).toLowerCase();
        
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
        
        const discoveryMessage: ThermostatDiscoveryMessage = {
            name: `EVOO7 ${this.thermostatName} Thermostat`,
            unique_id: `evoo7_${normalizedDataName}_climate`,
            mode_state_topic: modeTopic,
            mode_state_template: modeStateTemplate || "{% set m = {'1':'heat', '2':'cool', '0':'off'} %}{{ m[value] if value in m else 'off' }}",
            mode_command_topic: modeCommandTopic,
            mode_command_template: modeCommandTemplate || "{% set m = {'heat':'1', 'cool':'2', 'off':'0'} %}{{ m[value] if value in m else 'Arrêt' }}",
            current_temperature_topic: currentTempTopic,
            temperature_command_topic: tempCommandTopic,
            temperature_state_topic: tempStateTopic,
            temperature_command_template: '{{ value }}',
            modes: ['heat', 'cool', 'off'],
            min_temp: tempMin || 10,
            max_temp: tempMax || 30,
            temp_step: tempStep || 0.5,
            availability_topic: 'evoo7/status',
            device: deviceInfo
        };
        

        const discoveryTopic = `homeassistant/climate/evoo7_${normalizedDataName}_climate/config`;
        
        return {
            message: discoveryMessage,
            topic: discoveryTopic
        };
    }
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
            .replace(/[\u00E7]/g, 'c')
            .replace(/\s/g,'_');
    }
}