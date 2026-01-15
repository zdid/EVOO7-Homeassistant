import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';

/**
 * Configuration du logger
 */
interface LoggerConfig {
    level: string;
    file: string;
    max_size: string;
    max_files: number;
    console_level?: string;
}

/**
 * Classe de gestion des logs avec Winston
 * 
 * Exemple d'utilisation :
 * ```typescript
 * // Création normale via injection de dépendances
 * const logger = new Logger(config);
 * logger.info('Message d\'information');
 * 
 * // Accès global (si nécessaire)
 * const globalLogger = Logger.getGlobalLogger();
 * if (globalLogger) {
 *     globalLogger.debug('Message de debug global');
 * }
 * 
 * // Vérification du mode debug
 * if (logger.isDebug()) {
 *     logger.debug('Information détaillée seulement en mode debug');
 * }
 * 
 * // Logging avec plusieurs paramètres
 * logger.info('Utilisateur', { id: 1, name: 'John' }, 'connecté');
 * ```
 */
let evoo7Logger : Logger; 
export class Logger {
    private logger: winston.Logger;
    private config: LoggerConfig;
    
    constructor(config: LoggerConfig) {
        this.config = config;
        this.logger = this.createLogger();
        
        // Stocker le logger dans globalThis pour un accès global
        if (!evoo7Logger) {
            evoo7Logger = this;
        }
    }
    
    /**
     * Crée et configure le logger Winston
     */
    private createLogger(): winston.Logger {
        // Convertir max_size en octets (ex: "10m" -> 10 * 1024 * 1024)
        const sizeMatch = this.config.max_size.match(/^(\d+)([kmg])?$/i);
        let maxSizeBytes = 10 * 1024 * 1024; // Valeur par défaut: 10MB
        
        if (sizeMatch) {
            const size = parseInt(sizeMatch[1]);
            const unit = sizeMatch[2]?.toLowerCase();
            
            switch (unit) {
                case 'k': maxSizeBytes = size * 1024; break;
                case 'm': maxSizeBytes = size * 1024 * 1024; break;
                case 'g': maxSizeBytes = size * 1024 * 1024 * 1024; break;
                default: maxSizeBytes = size; // octets
            }
        }
        
        // Configuration des transports
        const transports: winston.transport[] = [];
        
        // Transport console (pour le développement)
        transports.push(new winston.transports.Console({
            level: this.config.console_level || this.config.level,
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
                winston.format.printf(({ level, message, timestamp, ...meta }) => {
                    let logMessage = `${timestamp} [${level}]: ${message}`;
                    if (Object.keys(meta).length > 0) {
                        logMessage += ` ${JSON.stringify(meta)}`;
                    }
                    return logMessage;
                })
            )
        }));
        
        // Transport fichier avec rotation
        if (this.config.file) {
            const logDir = path.dirname(this.config.file);
            const logFile = path.basename(this.config.file);
            
            transports.push(new DailyRotateFile({
                level: this.config.level,
                filename: this.config.file,
                datePattern: 'YYYY-MM-DD',
                maxSize: maxSizeBytes,
                maxFiles: this.config.max_files || '14d', // Garder les fichiers pendant 14 jours par défaut
                format: winston.format.combine(
                    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
                    winston.format.json()
                )
            }));
        }
        
        // Créer le logger
        return winston.createLogger({
            level: this.config.level,
            levels: winston.config.npm.levels,
            transports: transports,
            exitOnError: false,
            silent: false
        });
    }
    
    /**
     * Méthodes de logging
     */
    
    /**
     * Vérifie si le niveau de logging est DEBUG ou plus détaillé
     */
    public isDebug(): boolean {
        return this.config.level === 'debug' || this.config.level === 'silly';
    }
    
    /**
     * Formate plusieurs arguments en une seule chaîne
     * Stringifie les objets automatiquement
     */
    private formatLogMessage(...args: any[]): string {
        return args.map(arg => {
            if (typeof arg === 'object' && arg !== null) {
                try {
                    return JSON.stringify(arg, null, 2);
                } catch (e) {
                    return '[Object]';
                }
            }
            return String(arg);
        }).join(' ');
    }
    
    public debug(...args: any[]): void {
        if (args.length === 0) return;
        const message = this.formatLogMessage(...args);
        this.logger.debug(message);
    }
    
    public info(...args: any[]): void {
        if (args.length === 0) return;
        const message = this.formatLogMessage(...args);
        this.logger.info(message);
    }
    
    public warn(...args: any[]): void {
        if (args.length === 0) return;
        const message = this.formatLogMessage(...args);
        this.logger.warn(message);
    }
    
    public error(...args: any[]): void {
        if (args.length === 0) return;
        const message = this.formatLogMessage(...args);
        this.logger.error(message);
    }
    
    public log(level: string, ...args: any[]): void {
        if (args.length === 0) return;
        const message = this.formatLogMessage(...args);
        this.logger.log(level, message);
    }
    
    /**
     * Méthode pour obtenir le logger Winston directement
     * (pour les cas d'utilisation avancés)
     */
    public getWinstonLogger(): winston.Logger {
        return this.logger;
    }
    
    /**
     * Méthode statique pour accéder au logger global
     * Utile pour les modules qui n'ont pas accès au logger via injection de dépendances
     */
    public static getGlobalLogger(): Logger  {
        return evoo7Logger as Logger ;
    }
    
    /**
     * Méthode pour mettre à jour la configuration du logger
     */
    public updateConfig(newConfig: Partial<LoggerConfig>): void {
        this.config = { ...this.config, ...newConfig };
        this.logger = this.createLogger();
        
        // Mettre à jour le logger global
        if (evoo7Logger === this) {
            evoo7Logger = this;
        }
    }
    
 
}