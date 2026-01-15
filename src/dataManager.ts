import fs from 'fs';
import path from 'path';
import { Logger } from './logger';

export interface DataConfig {
    [key: string]: {
        description?: string;
        min?: number | string | null;
        max?: number | string | null;
        possible_values?: string[];
        topic_sensor?: string;
        format_sensor?: string;
        format_sensor_complete?: {
            [key: string]: {
                description?: string;
                ha_type?: string;
                unit?: string;
                device_class?: string;
                [key: string]: any;
            }
        };
        ha_type?: string;
        unit?: string;
        consultation?: boolean;
        update?: boolean;
        topic_update?: string;
        format_update?: string;
        [key: string]: any;
    };
}

export class DataManager {
    private config: DataConfig = {};
    private configFile: string;
    private noFilterMode: boolean = false;
    private logger: Logger;

    constructor(configFile: string, noFilterMode: boolean = false) {
        this.configFile = configFile;
        this.noFilterMode = noFilterMode;
        this.logger = Logger.getGlobalLogger() || new Logger({
            level: 'info',
            file: 'evoo7_connector.log',
            max_size: '10m',
            max_files: 5
        });
        this.loadConfig();
    }

    private loadConfig(): void {
        try {
            const filePath = path.resolve(this.configFile);
            const rawData = fs.readFileSync(filePath, 'utf-8');
            this.config = JSON.parse(rawData);
        } catch (error) {
            throw new Error(`Erreur lors du chargement du fichier de configuration: ${error}`);
        }
    }

    public getDataConfig(): DataConfig {
        return this.config;
    }

    public isDataFiltered(dataName: string): boolean {
            
        const dataConfig = this.config[dataName];
        if (!dataConfig) return false;

        if (this.noFilterMode) {
            return true; // En mode sans filtre, toutes les données sont acceptées
        }

        
        // Toutes les données peuvent être consultées, donc toujours retourner true
        // Seule possible_update détermine si la mise à jour est possible
        return true;
    }

    public canUpdate(dataName: string): boolean {
        if (this.noFilterMode) {
            return true; // En mode sans filtre, toutes les données peuvent être mises à jour
        }
        
        const dataConfig = this.config[dataName];
        if (!dataConfig) return false;
        
        // Utiliser uniquement possible_update
        return !!dataConfig.possible_update;
    }

    public shouldSendDiscovery(dataName: string): boolean {
        if (this.noFilterMode) {
            return true; // En mode sans filtre, envoyer la découverte pour toutes les données
        }
        
        const dataConfig = this.config[dataName];
        if (!dataConfig) return false;
        
        // Toutes les données peuvent être consultées, donc toujours envoyer la découverte
        // Seule possible_update détermine si la mise à jour est possible (command_topic)
        return true;
    }

    public shouldSendEmptyDiscovery(dataName: string): boolean {
        if (this.noFilterMode) {
            return false; // En mode sans filtre, ne jamais envoyer de messages vides
        }
        
        const dataConfig = this.config[dataName];
        if (!dataConfig) return true; // Si la donnée n'existe pas dans la config, envoyer un message vide
        
        // Envoyer un message vide si possible_update est false ou undefined
        return !dataConfig.possible_update;
    }

    public getDataType(dataName: string): string | undefined {
        return this.config[dataName]?.ha_consultation_device_class || this.config[dataName]?.type;
    }

    public getDataProperties(dataName: string): any {
        return this.config[dataName] || {};
    }

    public getTopicUpdate(dataName: string): string | undefined {
        return this.config[dataName]?.topic_update;
    }

    public getFormatUpdate(dataName: string): string | undefined {
        return this.config[dataName]?.format_update;
    }

    public getTopicSensor(dataName: string): string | undefined {
        return this.config[dataName]?.topic_sensor;
    }

    public getFormatSensor(dataName: string): string | undefined {
        return this.config[dataName]?.format_sensor;
    }

    public getFormatSensorComplete(dataName: string): any | undefined {
        return this.config[dataName]?.format_sensor_complete;
    }

    public getFormatSensorCompleteKeys(dataName: string): string[] {
        const formatComplete = this.getFormatSensorComplete(dataName);
        return formatComplete ? Object.keys(formatComplete) : [];
    }

    public getFormatSensorCompleteConfig(dataName: string, key: string): any | undefined {
        const formatComplete = this.getFormatSensorComplete(dataName);
        return formatComplete?.[key];
    }
    
    public getChildDataConfig(dataName: string, childKey: string): any | undefined {
        const dataEntry = this.config[dataName];
        if (!dataEntry || !dataEntry.child_datas || !dataEntry.child_datas[childKey]) {
            return undefined;
        }
        return dataEntry.child_datas[childKey];
    }
    
    public getAllChildDataKeys(dataName: string): string[] {
        const dataEntry = this.config[dataName];
        if (!dataEntry || !dataEntry.child_datas) {
            return [];
        }
        return Object.keys(dataEntry.child_datas);
    }

    public getThermostats(): any | undefined {
        return this.config._metadata?.thermostats;
    }

    public getThermostatInfo(thermostatName: string): any | undefined {
        return this.config._metadata?.thermostats?.[thermostatName];
    }

    public getThermostatModeTopic(thermostatName: string): string | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        if (!thermostatInfo?.mode) return undefined;
        return this.config[thermostatInfo.mode]?.topic_sensor;
    }

    public getThermostatCurrentTempTopic(thermostatName: string): string | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        if (!thermostatInfo?.current_temperature) return undefined;
        return this.config[thermostatInfo.current_temperature]?.topic_sensor;
    }

    public getThermostatTempStateTopic(thermostatName: string): string | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        if (!thermostatInfo?.temperature) return undefined;
        return this.config[thermostatInfo.temperature]?.topic_sensor;
    }

    public getThermostatTempCommandTopic(thermostatName: string): string | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        if (!thermostatInfo?.temperature) return undefined;
        return this.config[thermostatInfo.temperature]?.topic_update;
    }

    public getThermostatModeCommandTopic(thermostatName: string): string | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        if (!thermostatInfo?.mode) return undefined;
        return this.config[thermostatInfo.mode]?.topic_update;
    }

    // public getThermostatTempCommandUpdateTopic(thermostatName: string): string | undefined {
    //     const thermostatInfo = this.getThermostatInfo(thermostatName);
    //     if (!thermostatInfo?.temperature_command) return undefined;
    //     return this.config[thermostatInfo.temperature_command]?.topic_update;
    // }

    public getThermostatModeOptions(thermostatName: string): string[] | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        if (!thermostatInfo?.mode) return undefined;
        return this.config[thermostatInfo.mode]?.possible_values;
    }

    public getThermostatTempStep(thermostatName: string): number | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        if (!thermostatInfo?.temperature_command) return undefined;
        return this.config[thermostatInfo.temperature_command]?.temp_step || 0.5;
    }

    public getThermostatTempMin(thermostatName: string): number | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        if (!thermostatInfo?.temperature_command) return undefined;
        return this.config[thermostatInfo.temperature_command]?.min ? Number(this.config[thermostatInfo.temperature_command]?.min) : undefined;
    }

    public getThermostatTempMax(thermostatName: string): number | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        if (!thermostatInfo?.temperature_command) return undefined;
        return this.config[thermostatInfo.temperature_command]?.max ? Number(this.config[thermostatInfo.temperature_command]?.max) : undefined;
    }

    public getThermostatModeStateTemplate(thermostatName: string): string | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        return thermostatInfo?.mode_state_template;
    }

    public getThermostatModeCommandTemplate(thermostatName: string): string | undefined {
        const thermostatInfo = this.getThermostatInfo(thermostatName);
        return thermostatInfo?.mode_command_template;
    }

    /**
     * Parse une valeur qui peut être une chaîne JSON ou une valeur brute
     * @param value La valeur à parser
     * @returns L'objet parsé ou la valeur originale si le parsing échoue
     */
    public safeParseValue(value: any): any {
        // Si c'est déjà un objet (et pas null), on le retourne tel quel
        if (typeof value === 'object' && value !== null) {
            return value;
        }

        // Si c'est une chaîne, on essaie de la parser
        if (typeof value === 'string') {
            try {
                return JSON.parse(value);
            } catch (error) {
                // Si le parsing échoue, on retourne la chaîne originale
                return value;
            }
        }

        // Pour les autres types (nombre, booléen, etc.), on retourne la valeur telle quelle
        return value;
    }

    public validateValue(dataName: string, value: any): boolean {
        const config = this.config[dataName];
        if (!config) return false;

        // D'abord, essayer de parser la valeur si c'est une chaîne JSON
        const parsedValue = this.safeParseValue(value);
        const valueToValidate = parsedValue !== value ? parsedValue : value;

        // Vérifier les valeurs possibles si définies
        if (config.possible_values && config.possible_values.length > 0) {
            // Pour les objets, vérifier si la valeur est dans les valeurs possibles
            // ou si une propriété de l'objet est dans les valeurs possibles
            if (typeof valueToValidate === 'object' && valueToValidate !== null) {
                // Vérifier si l'objet a une propriété qui correspond aux valeurs possibles
                return config.possible_values.some(possibleValue => {
                    return Object.values(valueToValidate).includes(possibleValue);
                });
            }
            return config.possible_values.includes(valueToValidate);
        }

        // Vérifier les plages min/max si définies
        if ((config.min !== undefined && config.min !== null) || 
            (config.max !== undefined && config.max !== null)) {
            
            // Extraire la valeur numérique de l'objet si nécessaire
            let numericValue: number;
            
            if (typeof valueToValidate === 'object' && valueToValidate !== null) {
                // Essayer de trouver une valeur numérique dans l'objet
                const numericValues = Object.values(valueToValidate).filter(v => typeof v === 'number');
                if (numericValues.length === 0) {
                    return false; // Pas de valeur numérique trouvée
                }
                numericValue = numericValues[0] as number;
            } else if (typeof valueToValidate === 'number') {
                numericValue = valueToValidate;
            } else {
                // Essayer de convertir en nombre
                const convertedValue = Number(valueToValidate);
                if (isNaN(convertedValue)) {
                    return false;
                }
                numericValue = convertedValue;
            }

            if (config.min !== undefined && config.min !== null && numericValue < Number(config.min)) {
                return false;
            }

            if (config.max !== undefined && config.max !== null && numericValue > Number(config.max)) {
                return false;
            }
        }

        return true;
    }

    public reloadConfig(): void {
        this.loadConfig();
    }
}