import express from 'express';
import mqtt from 'mqtt';
import cors from 'cors';
import mysql from 'mysql2/promise';
import http from 'http';
import { WebSocketServer } from 'ws';

import dataRoutes from './routes/dataRoutes.js';
import commandRoutes from './routes/commandRoutes.js';
import actionRoutes from './routes/actionRoutes.js';
import statusRoutes from './routes/statusRoutes.js';

// Global error handlers to prevent silent crashes
process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
    console.error(error.stack);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled Rejection at:', promise);
    console.error('Reason:', reason);
});

const app = express();
const port = 3001;

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

let isMqttConnected = false;
let isEsp32DataConnected = false;
let currentLedStatus = { led1: 'off', led2: 'off', led3: 'off' };
let currentSensorData = {};
let currentWarningStatus = { rainfall: false, windSpeed: false };

function broadcastToAll(message) {
    wss.clients.forEach((client) => {
        if (client.readyState === client.OPEN) {
            client.send(JSON.stringify(message));
        }
    });
}

function broadcastMqttStatus() {
    broadcastToAll({ type: 'MQTT_STATUS', isConnected: isMqttConnected });
}

function broadcastDataStatus() {
    broadcastToAll({ type: 'DATA_STATUS', isConnected: isEsp32DataConnected });
}

function broadcastSensorData(data) {
    broadcastToAll({ type: 'SENSOR_DATA', data });
}

function broadcastLedStatus(status) {
    broadcastToAll({ type: 'LED_STATUS', data: status });
}

function broadcastWarningStatus(status) {
    broadcastToAll({ type: 'WARNING_STATUS', data: status });
}

wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: 'MQTT_STATUS', isConnected: isMqttConnected }));
    ws.send(JSON.stringify({ type: 'DATA_STATUS', isConnected: isEsp32DataConnected }));
    ws.send(JSON.stringify({ type: 'LED_STATUS', data: currentLedStatus }));
    ws.send(JSON.stringify({ type: 'SENSOR_DATA', data: currentSensorData }));
    ws.send(JSON.stringify({ type: 'WARNING_STATUS', data: currentWarningStatus }));
});

app.use(cors());
app.use(express.json());

const dbConfig = {
    host: '127.0.0.1',
    user: 'root',
    password: 'Tuq58382004@',
    database: 'iot_dashboard',
};

const mqttBrokerUrl = 'mqtt://192.168.169.148:1883';
const SENSOR_TOPIC = 'iot/sensor/data';
const COMMAND_TOPIC = 'iot/led/control';
const STATUS_TOPIC = 'iot/led/status';
const ESP32_STATUS_TOPIC = 'iot/esp32/status';
const WARNING_TOPIC = 'iot/warning/control';

let client; // Declare but don't connect yet

async function startServer() {
    let db;
    try {
        db = await mysql.createConnection(dbConfig);
        console.log('Connected to MySQL Database');
    } catch (error) {
        console.error('DATABASE CONNECTION FAILED:', error);
        process.exit(1);
    }

    console.log('Attempting to connect to MQTT Broker at:', mqttBrokerUrl);
    
    // Connect to MQTT AFTER setting up event listeners
    client = mqtt.connect(mqttBrokerUrl, {
        username: 'benjamin',
        password: '23082004',
        keepalive: 10,
        reconnectPeriod: 1000,
        connectTimeout: 30 * 1000,
    });

    client.on('connect', () => {
        console.log('✅ Connected to MQTT Broker');
        isMqttConnected = true;
        broadcastMqttStatus();
        client.subscribe([SENSOR_TOPIC, STATUS_TOPIC, ESP32_STATUS_TOPIC], (err) => {
            if (!err) {
                console.log('Subscribed to topics:', SENSOR_TOPIC, STATUS_TOPIC, ESP32_STATUS_TOPIC);
            } else {
                console.error('Subscribe error:', err);
            }
        });
    });

    client.on('reconnect', () => {
        console.log('🔄 Reconnecting to MQTT Broker...');
        isMqttConnected = false;
        broadcastMqttStatus();
    });

    client.on('close', () => {
        console.log('❌ Disconnected from MQTT Broker');
        isMqttConnected = false;
        broadcastMqttStatus();
    });

    client.on('offline', () => {
        console.log('⚠️  MQTT client is offline');
        isMqttConnected = false;
        broadcastMqttStatus();
    });

    client.on('error', (error) => {
        console.error('🚨 MQTT Connection Error:', error.message);
        console.error('Full error:', error);
        isMqttConnected = false;
        broadcastMqttStatus();
    });

    client.on('message', async (topic, message) => {

        if (topic === ESP32_STATUS_TOPIC) {
            const status = message.toString();
            const newConnectionState = (status === 'online');

            if (isEsp32DataConnected !== newConnectionState) {
                isEsp32DataConnected = newConnectionState;
                console.log(`ESP32 Connection status changed: ${status}`);
                broadcastDataStatus();
            }
            if (newConnectionState) {
                console.log('ESP32 is online. Sending last known LED status...');

                Object.keys(currentLedStatus).forEach((led) => {
                    const state = currentLedStatus[led];
                    const command = `${led}${state}`;

                    console.log(`Sending command to restore state: ${command}`);
                    client.publish(COMMAND_TOPIC, command, (err) => {
                        if (err) {
                            console.error(`Failed to send restore command ${command}:`, err.message);
                        }
                    });
                });
            }
        }

        if (topic === SENSOR_TOPIC) {
            const data = JSON.parse(message.toString());
            currentSensorData = data;
            broadcastSensorData(data);
            
            // Check warning thresholds
            const rainfallWarning = (data.rainfall || 0) > 50;
            const windSpeedWarning = (data.windSpeed || 0) > 25;
            
            // Update warning status
            currentWarningStatus = {
                rainfall: rainfallWarning,
                windSpeed: windSpeedWarning
            };
            
            // Publish warning command to ESP32
            let warningCommand = 'warning_off';
            if (rainfallWarning && windSpeedWarning) {
                warningCommand = 'warning_both';
            } else if (rainfallWarning) {
                warningCommand = 'warning_rain';
            } else if (windSpeedWarning) {
                warningCommand = 'warning_wind';
            }
            
            client.publish(WARNING_TOPIC, warningCommand);
            broadcastWarningStatus(currentWarningStatus);
            
            try {
                const sql = 'INSERT INTO sensor_readings (temperature, humidity, light, rain, windSpeed) VALUES (?, ?, ?, ?, ?)';
                await db.query(sql, [data.temperature, data.humidity, data.light, data.rainfall || null, data.windSpeed || null]);
            } catch (error) {
                console.error('Failed to save sensor data:', error.message);
            }
        }

        if (topic === STATUS_TOPIC) {
            const data = JSON.parse(message.toString());
            currentLedStatus = { ...currentLedStatus, ...data };
            broadcastLedStatus(currentLedStatus);
        }
    });

    app.use('/api/data', dataRoutes(db, currentLedStatus));
    app.use('/api/command', commandRoutes(db, client, COMMAND_TOPIC, () => isEsp32DataConnected));
    app.use('/api/actions', actionRoutes(db));
    app.use('/api', statusRoutes(() => isMqttConnected, () => isEsp32DataConnected));

    server.listen(port, () => {
        console.log(`Backend server running at http://localhost:${port}`);
    });
}

startServer();