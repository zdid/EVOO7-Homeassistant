# EVOO7-Homeassistant Connector

A TypeScript-based connector that bridges between EVOO7 home automation system and Home Assistant via MQTT.

## 📚 Table of Contents

- [Architecture Overview](#-architecture-overview)
- [Configuration Guide](#-configuration-guide)
- [Installation & Setup](#-installation--setup)
- [Data Types & Discovery](#-data-types--discovery)
- [Usage & Examples](#-usage--examples)
- [Development Guide](#-development-guide)
- [API Reference](#-api-reference)

## 🏗️ Architecture Overview

### System Architecture

```
┌───────────────────────────────────────────────────────────────────────────────┐
│                                                                               │
│                        EVOO7-Homeassistant Connector                          │
│                                                                               │
├─────────────────┬─────────────────────────────┬─────────────────────────────┤
│                 │                             │                             │
│   EVOO7 System  │   EVOO7-Homeassistant       │   Home Assistant            │
│   (Socket.IO)   │   Connector (TypeScript)    │   (MQTT)                    │
│                 │                             │                             │
└─────────────────┴─────────────────────────────┴─────────────────────────────┘
                          │                             │
                          │                             │
                          ▼                             ▼
            ┌─────────────────────────────┐
            │                             │
            │        Data Configuration    │
            │        (evoo7_datas.json)    │
            │                             │
            └─────────────────────────────┘
```

### Core Components

#### 1. **Evoo7Connector**
- Manages connection to EVOO7 system via Socket.IO
- Handles authentication and data reception
- Processes incoming data and forwards to MQTT manager

#### 2. **NewMqttManager**
- Handles MQTT communication with Home Assistant
- Generates and sends discovery messages
- Manages data publication and command subscriptions
- Supports both test mode (file-based) and production mode

#### 3. **DataManager**
- Manages data configuration from `evoo7_datas.json`
- Provides filtering and validation capabilities
- Handles data type-specific configurations
- Supports noFilterMode for development/testing

#### 4. **Discovery System**
- **DiscoveryFactory**: Creates appropriate discovery handlers
- **Discovery Types**: BinarySensor, Enum, Number, Object, Select, Temperature, Text
- **ThermostatDiscovery**: Special handling for thermostat devices
- Dynamic discovery message generation based on configuration

### Data Flow

```
1. EVOO7 System → Socket.IO → Evoo7Connector → DataManager → NewMqttManager → Home Assistant
2. Home Assistant → MQTT → NewMqttManager → Evoo7Connector → EVOO7 System
```

## 📋 Configuration Guide

### evoo7_datas.json Structure

The `evoo7_datas.json` file contains the configuration for all data points. Each entry defines:

```json
{
  "data_name": {
    "description": "Human-readable description",
    "min": "minimum value",
    "max": "maximum value",
    "possible_values": {},
    "topic_sensor": "evoo7/result/data_name",
    "format_sensor": "{{ value }}",
    "unit": "unit of measurement",
    "consultation": true/false,
    "update": true/false,
    "topic_update": "evoo7/command/data_name",
    "format_update": "{{ value }}",
    "possible_update": true/false,
    "ha_consultation_device_class": "device class",
    "ha_update_device_class": "device class",
    "ha_consultation_platform": "platform",
    "ha_update_platform": "platform"
  }
}
```

### Configuration Options

#### Main Configuration (config.json)

```json
{
  "evoo7": {
    "socketUrl": "http://localhost:80",
    "user": "domotique",
    "password": "",
    "update_interval": 60000
  },
  "mqtt": {
    "broker": "mqtt://192.168.1.1:1883",
    "user": "",
    "password": "",
    "qos": 0
  },
  "testMode": false,
  "noFilterMode": true,
  "debug": true,
  "homeassistant": {
    "discovery_prefix": "homeassistant",
    "device_info": {
      "identifiers": ["evoo7_domotique"],
      "name": "EVOO7 Domotique",
      "manufacturer": "EVOO7",
      "model": "Domotic System",
      "sw_version": "1.0.0"
    }
  },
  "logging": {
    "level": "info",
    "file": "evoo7_connector.log",
    "max_size": "10m",
    "max_files": 5
  },
  "advanced": {
    "auto_reconnect": true,
    "reconnect_delay": 5000,
    "message_timeout": 30000,
    "validation_strict": true
  },
  "dataConfigFile": "evoo7_datas.json"
}
```

### Filtering Modes

#### noFilterMode
- When `true`: All data points are processed regardless of configuration
- When `false`: Only data points marked with `consultation: true` are processed
- Useful for development and testing

#### testMode
- When `true`: No actual MQTT connection is made
- Discovery messages are written to `discovery_messages.json`
- Useful for testing configuration without affecting Home Assistant

## 🛠️ Installation & Setup

### Prerequisites

- Node.js 14+ (recommended: Node.js 16+)
- npm or yarn
- MQTT broker (Mosquitto, etc.)
- EVOO7 system accessible via Socket.IO

### Installation

```bash
# Clone the repository
git clone https://github.com/your-repo/EVOO7-Homeassistant.git
cd EVOO7-Homeassistant

# Install dependencies
npm install

# Build the project
npm run build
```

### Configuration Setup

1. **Copy configuration files**:
```bash
cp config.json.example config.json
cp evoo7_datas.json.example evoo7_datas.json
```

2. **Edit configuration**:
- Update `config.json` with your EVOO7 and MQTT credentials
- Configure `evoo7_datas.json` with your specific data points

3. **Environment variables** (optional):
```bash
export EVOO7_SOCKET_URL=http://your-evoo7-server:80
export MQTT_BROKER=mqtt://your-mqtt-broker:1883
```

### Running the Connector

```bash
# Start in production mode
npm start

# Start in test mode (no MQTT connection)
npm run test

# Start with debug logging
DEBUG=true npm start
```

## 📊 Data Types & Discovery

### Supported Data Types

The system supports multiple data types, each with specific discovery handling:

#### 1. **Binary Sensor**
- For on/off or binary states
- Configuration: `ha_consultation_device_class: "binary_sensor"`
- Example: Presence detection, door sensors

#### 2. **Enum**
- For predefined value sets
- Configuration: `ha_consultation_device_class: "enum"`
- Requires `possible_values` array
- Example: Mode selection, status indicators

#### 3. **Number**
- For numeric values
- Configuration: `ha_consultation_device_class: "number"`
- Supports `min`, `max`, `step` parameters
- Example: Temperature readings, sensor values

#### 4. **Object**
- For complex JSON objects
- Configuration: `ha_consultation_device_class: "object"`
- Supports child data extraction
- Example: Multi-sensor data, complex states

#### 5. **Select**
- For selectable options
- Configuration: `ha_consultation_device_class: "select"`
- Requires `possible_values` array
- Example: Mode selection, configuration options

#### 6. **Temperature**
- For temperature values
- Configuration: `ha_consultation_device_class: "temperature"`
- Supports `min`, `max`, `step` parameters
- Example: Room temperature, outdoor temperature

#### 7. **Text**
- For text/string values
- Configuration: `ha_consultation_device_class: "text"`
- Example: Status messages, descriptions

### Discovery Message Generation

The system automatically generates Home Assistant discovery messages based on the configuration:

1. **Consultation-only**: Creates sensor entities for read-only data
2. **Update-capable**: Creates entities with command topics for writable data
3. **Thermostat-specific**: Creates climate entities for thermostat control

### Thermostat Discovery

Special handling for thermostat devices:

```json
{
  "_metadata": {
    "thermostats": {
      "thermostat_name": {
        "mode": "mode_data_name",
        "current_temperature": "current_temp_data_name",
        "temperature": "target_temp_data_name",
        "temperature_command": "temp_command_data_name"
      }
    }
  }
}
```

## 🚀 Usage & Examples

### Basic Usage

```bash
# Start the connector
npm start

# Monitor logs
tail -f evoo7_connector.log
```

### Common Scenarios

#### 1. Adding a New Data Point

1. Add to `evoo7_datas.json`:
```json
"new_sensor": {
  "description": "New Temperature Sensor",
  "min": "0",
  "max": "50",
  "topic_sensor": "evoo7/result/new_sensor",
  "format_sensor": "{{ value }}",
  "unit": "°C",
  "consultation": true,
  "update": false,
  "ha_consultation_device_class": "temperature"
}
```

2. Restart the connector

#### 2. Creating a Writable Data Point

```json
"target_temperature": {
  "description": "Target Temperature",
  "min": "10",
  "max": "30",
  "topic_sensor": "evoo7/result/target_temperature",
  "format_sensor": "{{ value }}",
  "topic_update": "evoo7/command/target_temperature",
  "format_update": "{{ value }}",
  "unit": "°C",
  "consultation": true,
  "update": true,
  "possible_update": true,
  "ha_consultation_device_class": "temperature",
  "ha_update_device_class": "temperature",
  "ha_update_platform": "number"
}
```

### Troubleshooting

#### Common Issues

1. **Connection Problems**:
   - Verify EVOO7 server is accessible
   - Check MQTT broker credentials
   - Verify network connectivity

2. **Discovery Messages Not Appearing**:
   - Check `testMode` setting
   - Verify MQTT broker connection
   - Check Home Assistant logs for errors

3. **Data Not Updating**:
   - Verify data point configuration
   - Check `consultation` and `update` flags
   - Review topic names and formats

#### Debugging

```bash
# Enable debug mode
npm config set debug true
npm start

# Check detailed logs
tail -f evoo7_connector.log | grep DEBUG
```

## 👨‍💻 Development Guide

### Extending the System

#### Adding New Data Types

1. Create a new discovery class in `src/discoveryTypes/`
2. Implement the `Discovery` interface
3. Add to `DiscoveryFactory.typeMap`

```typescript
// Example: New Custom Discovery Type
import { Discovery, DiscoveryResult, DiscoveryFilterResult } from '../discovery';
import { DataManager } from '../dataManager';

export class CustomDiscovery extends Discovery {
    public getDiscoveries(): DiscoveryResult {
        const filterResult = this.applyFilter();
        // Implement discovery logic
        return super.getDiscoveries();
    }
}
```

#### Custom Discovery Handlers

Override the `getDiscoveries()` method to implement custom behavior:

```typescript
public getDiscoveries(): DiscoveryResult {
    const filterResult = this.applyFilter();
    const { consultationTopic, updateTopic } = this.getDiscoveryTopics();
    
    // Custom logic based on filterResult
    switch (filterResult) {
        case DiscoveryFilterResult.UPDATE:
            // Create custom discovery message
            const customConfig = {
                ...this.createBaseConfig(),
                device_class: 'custom',
                // Custom properties
            };
            this.addResult(updateTopic, customConfig);
            break;
        // Handle other cases
    }
    
    return super.getDiscoveries();
}
```

### Testing Strategies

#### Unit Testing

```typescript
// Test data validation
const dataManager = new DataManager('test_config.json');
const isValid = dataManager.validateValue('temperature', 25);
```

#### Integration Testing

```bash
# Run in test mode
npm run test

# Verify discovery_messages.json
cat discovery_messages.json | jq .
```

## 📖 API Reference

### Public Interfaces

#### Evoo7Connector

```typescript
class Evoo7Connector {
    constructor(dataManager: DataManager, mqttManager: NewMqttManager, logger: Logger);
    
    connect(socketUrl: string, user: string, password: string): void;
    disconnect(): void;
    updateData(name: string, value: any): void;
    isConnectedToEvoo7(): boolean;
}
```

#### NewMqttManager

```typescript
class NewMqttManager {
    constructor(dataManager: DataManager, config: MqttConfig, testMode: boolean, debug?: boolean, logger?: Logger);
    
    connect(): void;
    disconnect(): void;
    publishData(dataName: string, value: any): void;
    sendDiscoveryMessages(): void;
    onUpdateRequest(callback: (dataName: string, value: any) => void): void;
    isConnected(): boolean;
}
```

#### DataManager

```typescript
class DataManager {
    constructor(configFile: string, noFilterMode: boolean = false);
    
    isDataFiltered(dataName: string): boolean;
    canUpdate(dataName: string): boolean;
    shouldSendDiscovery(dataName: string): boolean;
    validateValue(dataName: string, value: any): boolean;
    getDataConfig(): DataConfig;
    getDataProperties(dataName: string): any;
    // ... many more methods
}
```

### Discovery Classes

#### Base Discovery Class

```typescript
abstract class Discovery {
    protected applyFilter(): DiscoveryFilterResult;
    protected createBaseConfig(): any;
    protected getDiscoveryTopics(): { consultationTopic: string; updateTopic: string };
    public getDiscoveries(): DiscoveryResult;
}
```

#### DiscoveryFilterResult Enum

```typescript
enum DiscoveryFilterResult {
    NONE2 = 'none2',      // consultation: false, update: false
    NONE = 'none',        // consultation: false
    CONSULTATION_ONLY = 'consultation_only', // consultation: true, update: false
    UPDATE = 'update'     // consultation: true, update: true
}
```

### Error Handling

The system provides comprehensive error handling and logging:

```typescript
// Logger usage
logger.info('Information message');
logger.debug('Debug message');
logger.warn('Warning message');
logger.error('Error message', errorObject);

// Error topics
// When validation fails, error messages are published to:
// evoo7/{dataName}/error
```

## 📝 License

This project is licensed under the MIT License.

## 🤝 Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to your branch
5. Create a pull request

## 📧 Contact

For questions or support, please contact:
- Email: support@evoo7-homeassistant.com
- GitHub Issues: https://github.com/your-repo/EVOO7-Homeassistant/issues
