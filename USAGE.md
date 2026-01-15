# Guide d'utilisation du connecteur EVOO7 - Home Assistant

## Table des matières

1. [Configuration](#configuration)
2. [Démarrage](#démarrage)
3. [Fonctionnement](#fonctionnement)
4. [Dépannage](#dépannage)
5. [Exemples de configuration](#exemples-de-configuration)

## Configuration

### Fichier `.env`

Copiez le fichier `.env.example` en `.env` et modifiez-le selon votre configuration :

```bash
cp .env.example .env
```

Éditez le fichier `.env` avec vos paramètres :

```env
# Configuration Socket.IO (connexion à EVOO7)
EVOO7_SOCKET_URL=http://localhost:80  # URL de l'application EVOO7
EVOO7_USER=domotique                 # Nom d'utilisateur pour EVOO7
EVOO7_PASSWORD=                      # Mot de passe pour EVOO7

# Configuration MQTT (connexion à Home Assistant)
MQTT_BROKER=mqtt://192.168.1.1:1883  # URL du broker MQTT
MQTT_USER=                           # Nom d'utilisateur MQTT (laisser vide si non sécurisé)
MQTT_PASSWORD=                       # Mot de passe MQTT (laisser vide si non sécurisé)
MQTT_QOS=0                           # Qualité de service (0, 1 ou 2)

# Configuration des données
DATA_CONFIG_FILE=../evoo7_datas.json  # Chemin vers le fichier de configuration des données

# Mode test
TEST_MODE=false                      # true pour activer le mode test

# Mode sans filtre (toutes les données sont traitées sans filtrage)
NOFILTER_MODE=false                  # true pour activer le mode sans filtre
```

### Mode sans filtre

Le mode sans filtre permet de traiter toutes les données sans appliquer les règles de filtrage définies dans le fichier de configuration. Cela est utile pour :

- **Développement** : Voir toutes les données disponibles
- **Débogage** : Identifier les données manquantes dans la configuration
- **Découverte complète** : Créer des entités pour toutes les données dans Home Assistant

**Activation :**
```bash
# Via ligne de commande
npm start -- --nofilter

# Via variable d'environnement
NOFILTER_MODE=true npm start

# Via fichier .env
NOFILTER_MODE=true
```

**Comportement en mode sans filtre :**
- Toutes les données reçues de EVOO7 sont transmises à MQTT
- Toutes les données peuvent être mises à jour depuis MQTT
- Des messages de découverte sont envoyés pour toutes les données
- Aucun message vide n'est envoyé

### Fichier de configuration des données

Le fichier `evoo7_datas.json` (par défaut) contient la configuration de toutes les données EVOO7. 

Chaque donnée peut avoir les propriétés suivantes :

- `consultation: true/false` - Si la donnée doit être lue et envoyée à Home Assistant
- `update: true/false` - Si la donnée peut être modifiée depuis Home Assistant
- `type` - Type de la donnée (temperature, number, switch, etc.)
- `unit` - Unité de mesure
- `device_class` - Classe de l'appareil pour Home Assistant
- `min`, `max`, `step` - Pour les données de type number

**Exemple :**
```json
{
  "consigne_normal": {
    "consultation": true,
    "update": true,
    "type": "number",
    "unit": "°C",
    "min": 5,
    "max": 30,
    "step": 0.5,
    "device_class": "temperature"
  }
}
```

## Démarrage

### Installation des dépendances

```bash
cd homeassistant
npm install
```

### Compilation

```bash
npm run build
```

### Exécution

#### Mode normal

```bash
npm start
```

#### Mode test

```bash
npm run test
```

#### Avec un fichier de configuration personnalisé

```bash
node dist/starter.js --config /chemin/vers/mon_config.json
```

#### Mode développement (avec recompilation automatique)

```bash
npm run dev
```

## Fonctionnement

### Processus de démarrage

1. **Chargement de la configuration** - Lecture du fichier `.env` et des arguments
2. **Initialisation du DataManager** - Chargement du fichier de configuration des données
3. **Connexion à EVOO7** - Connexion Socket.IO à l'application maître
4. **Authentification** - Envoi des identifiants à EVOO7
5. **Connexion MQTT** - Connexion au broker MQTT
6. **Abonnements MQTT** - Abonnement aux topics nécessaires
7. **Attente de Home Assistant** - Attente du message "online" sur `homeassistant/status`
8. **Envoi des découvertes** - Envoi des messages de découverte Home Assistant

### Flux de données

#### De EVOO7 vers Home Assistant

```
EVOO7 (Socket.IO) → Connecteur → Filtrage → MQTT → Home Assistant
```

1. Le connecteur reçoit les données de EVOO7 via l'événement `datas`
2. Chaque donnée est vérifiée pour voir si elle doit être transmise (`consultation: true`)
3. Les données filtrées sont publiées sur MQTT avec le topic `evoo7/{dataName}/state`
4. Home Assistant reçoit les mises à jour via les entités configurées

#### De Home Assistant vers EVOO7

```
Home Assistant → MQTT → Connecteur → Filtrage → EVOO7 (Socket.IO)
```

1. Home Assistant publie une commande sur `evoo7/{dataName}/set`
2. Le connecteur vérifie si la donnée est modifiable (`update: true`)
3. Si autorisée, la commande est envoyée à EVOO7 via l'événement `update`
4. EVOO7 met à jour la valeur et renvoie la nouvelle valeur via `datas`

### Messages de découverte

Les messages de découverte sont envoyés automatiquement lorsque :

1. Le connecteur reçoit le message "online" de Home Assistant sur `homeassistant/status`
2. En mode test, les messages sont écrits dans `discovery_messages.json`

**Structure des messages de découverte :**

```json
{
  "name": "consigne_normal",
  "unique_id": "evoo7_consigne_normal",
  "state_topic": "evoo7/consigne_normal/state",
  "availability_topic": "evoo7/status",
  "device": {
    "identifiers": ["evoo7_domotique"],
    "name": "EVOO7 Domotique",
    "manufacturer": "EVOO7",
    "model": "Domotic System"
  },
  "device_class": "temperature",
  "unit_of_measurement": "°C",
  "value_template": "{{ value_json }}"
}
```

## Dépannage

### Problèmes de connexion à EVOO7

- **Vérifiez l'URL** dans `.env` - `EVOO7_SOCKET_URL`
- **Vérifiez les identifiants** - `EVOO7_USER` et `EVOO7_PASSWORD`
- **Vérifiez que EVOO7 est en cours d'exécution**
- **Vérifiez le port** - Par défaut, EVOO7 écoute sur le port 80

### Problèmes de connexion MQTT

- **Vérifiez l'URL du broker** dans `.env` - `MQTT_BROKER`
- **Vérifiez les identifiants MQTT** - `MQTT_USER` et `MQTT_PASSWORD`
- **Vérifiez que le broker MQTT est en cours d'exécution**
- **Vérifiez que Home Assistant est connecté au même broker**

### Problèmes de découverte

- **Vérifiez que Home Assistant envoie "online"** sur `homeassistant/status`
- **Vérifiez les logs** pour voir si les messages de découverte sont envoyés
- **Vérifiez la configuration des données** dans `evoo7_datas.json`
- **En mode test**, vérifiez le fichier `discovery_messages.json`

### Logs utiles

- `🟢 Connecté au broker MQTT` - Connexion MQTT réussie
- `🔍 En attente du message "online"` - Attente de Home Assistant
- `🔵 Home Assistant est en ligne` - Home Assistant est prêt
- `Messages de découverte écrits dans...` - Messages générés en mode test

## Exemples de configuration

### Configuration minimale

```env
EVOO7_SOCKET_URL=http://localhost:80
EVOO7_USER=domotique
EVOO7_PASSWORD=
MQTT_BROKER=mqtt://localhost:1883
DATA_CONFIG_FILE=../evoo7_datas.json
TEST_MODE=false
```

### Configuration avec authentification MQTT

```env
EVOO7_SOCKET_URL=http://192.168.1.10:80
EVOO7_USER=domotique
EVOO7_PASSWORD=monmotdepasse
MQTT_BROKER=mqtt://192.168.1.5:1883
MQTT_USER=mqtt_user
MQTT_PASSWORD=mqtt_password
MQTT_QOS=1
DATA_CONFIG_FILE=../evoo7_datas.json
TEST_MODE=false
```

### Configuration en mode test

```env
EVOO7_SOCKET_URL=http://localhost:80
EVOO7_USER=domotique
EVOO7_PASSWORD=
MQTT_BROKER=mqtt://localhost:1883
DATA_CONFIG_FILE=../evoo7_datas.json
TEST_MODE=true
```

### Configuration en mode sans filtre

```env
EVOO7_SOCKET_URL=http://localhost:80
EVOO7_USER=domotique
EVOO7_PASSWORD=
MQTT_BROKER=mqtt://localhost:1883
DATA_CONFIG_FILE=../evoo7_datas.json
NOFILTER_MODE=true
```

### Configuration en mode test + sans filtre

```env
EVOO7_SOCKET_URL=http://localhost:80
EVOO7_USER=domotique
EVOO7_PASSWORD=
MQTT_BROKER=mqtt://localhost:1883
DATA_CONFIG_FILE=../evoo7_datas.json
TEST_MODE=true
NOFILTER_MODE=true
```

## Commandes utiles

- **Démarrer en arrière-plan** : `npm start &`
- **Démarrer en mode sans filtre** : `npm start -- --nofilter`
- **Démarrer en mode test** : `npm run test`
- **Démarrer en mode test + sans filtre** : `npm run test -- --nofilter`
- **Voir les logs** : `tail -f nohup.out`
- **Arrêter** : `pkill -f "node dist/starter.js"`
- **Tester la connexion MQTT** : `mosquitto_sub -t "#" -v`
- **Tester la connexion Socket.IO** : Vérifier que EVOO7 est accessible
- **Tester le mode sans filtre** : `node test_nofilter.js`

## Intégration avec Home Assistant

### Configuration recommandée

Ajoutez ce qui suit à votre configuration Home Assistant :

```yaml
mqtt:
  broker: mqtt://192.168.1.5:1883
  username: mqtt_user
  password: mqtt_password
```

### Vérification

1. **Vérifiez les entités créées** dans Home Assistant
2. **Testez les mises à jour** depuis l'interface Home Assistant
3. **Surveillez les logs** du connecteur pour voir les échanges

## Support

Pour toute question ou problème, vérifiez :

1. Les logs de l'application
2. La configuration dans `.env` et `evoo7_datas.json`
3. Que EVOO7 et le broker MQTT sont accessibles
4. Que Home Assistant est bien connecté au même broker MQTT

Si le problème persiste, vous pouvez activer le mode debug en modifiant le code source ou en ajoutant des logs supplémentaires.