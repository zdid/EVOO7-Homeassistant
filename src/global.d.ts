// Déclaration de type pour le logger global
import { Logger } from './logger';

declare global {
    var evoo7Logger: Logger | undefined;
}

export {};