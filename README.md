# EVOO7 Home Assistant Connector

Ce projet est un connecteur entre l'application EVOO7 et Home Assistant, permettant d'intégrer les données de domotique EVOO7 dans un système Home Assistant via MQTT.

## Structure du projet

```
homeassistant/
├── src/                  # Code source TypeScript
│   ├── config.ts         # Gestion de la configuration
│   ├── dataManager.ts    # Gestion des données et filtrage
│   ├── evoo7Connector.ts # Connexion à EVOO7 via Socket.IO
│   ├── mqttManager.ts    # Connexion à MQTT et gestion des messages
│   └── starter.ts        # Point d'entrée principal
├── dist/                 # Code compilé (généré automatiquement)
├── package.json          # Configuration npm
├── tsconfig.json         # Configuration TypeScript
├── .env.example          # Exemple de fichier d'environnement
└── README.md             # Documentation
```

## Fonctionnalités

1. **Connexion bidirectionnelle** :
   - Socket.IO vers l'application maître EVOO7
   - MQTT vers Home Assistant

2. **Filtrage intelligent** :
   - Seules les données avec `consultation: true` ou `update: true` sont transmises
   - Gestion des messages de découverte Home Assistant
   - Envoi de messages vides pour supprimer les entités obsolètes

3. **Gestion des mises à jour** :
   - Les données avec `update: true` peuvent être modifiées via MQTT
   - Propagation des mises à jour vers EVOO7

4. **Mode test** :
   - Écriture des messages de découverte dans un fichier
   - Pas d'envoi réel via MQTT

5. **Mode sans filtre** :
   - Toutes les données sont traitées sans filtrage
   - Utile pour le développement et le débogage
   - Active l'envoi de messages de découverte pour toutes les données

## Configuration

### Fichier d'environnement

Copier `.env.example` vers `.env` et adapter les valeurs :

```env
# Configuration Socket.IO (EVOO7)
EVOO7_SOCKET_URL=http://localhost:80
EVOO7_USER=domotique
EVOO7_PASSWORD=

# Configuration MQTT (Home Assistant)
MQTT_BROKER=mqtt://192.168.1.1:1883
MQTT_USER=
MQTT_PASSWORD=
MQTT_QOS=0

# Configuration des données
DATA_CONFIG_FILE=../evoo7_datas.json

# Mode test
TEST_MODE=false
```

### Fichier de configuration des données

Le fichier `evoo7_datas.json` (par défaut) doit contenir la configuration des données :

```json
{
  "consigne_normal": {
    "consultation": true,
    "update": true,
    "type": "number",
    "unit": "°C",
    "min": 5,
    "max": 30,
    "step": 0.5
  },
  "temp_ext": {
    "consultation": true,
    "update": false,
    "type": "temperature",
    "unit": "°C",
    "device_class": "temperature"
  }
}
```

## Installation et exécution

### Prérequis

- Node.js v16 ou supérieur
- npm ou yarn
- TypeScript

### Installation

```bash
cd homeassistant
npm install
```

### Compilation

```bash
npm run build
```

### Exécution

```bash
# Mode normal
npm start

# Mode test (écrit les messages dans un fichier)
npm run test

# Mode sans filtre (toutes les données sont traitées)
npm start -- --nofilter

# Avec un fichier de configuration personnalisé
node dist/starter.js --config /chemin/vers/mon_config.json

# Mode sans filtre avec fichier de configuration personnalisé
node dist/starter.js --config /chemin/vers/mon_config.json --nofilter
```

## Architecture

```
┌─────────────┐    Socket.IO    ┌─────────────────┐    MQTT    ┌─────────────┐
│  EVOO7      │ ─────────────▶ │ EVOO7 Connector │ ──────────▶ │ Home Assistant │
│  (Maître)   │ ◀───────────── │ (Ce projet)     │ ◀────────── │               │
└─────────────┘    Mises à jour  └─────────────────┘  Commandes  └─────────────┘
```

## Développement

### Lancement en mode développement

```bash
npm run dev
```

### Structure des messages MQTT

- **Données** : `evoo7/{dataName}/state` - Valeurs des données
- **Commandes** : `evoo7/{dataName}/set` - Mises à jour des données
- **Découverte** : Messages de découverte Home Assistant envoyés au démarrage

### Gestion des erreurs

Le connecteur gère les erreurs de connexion et tente de se reconnecter automatiquement.

## Licence

Ce projet est sous licence MIT.