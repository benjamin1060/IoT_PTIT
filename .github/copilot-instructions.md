# IOT Dashboard - Copilot Instructions

## Architecture Overview

This is a **3-tier IoT system** for monitoring sensors and controlling devices with warning alerts:

1. **Hardware** (`Hardware/Hardware.ino`): ESP32 microcontroller running Arduino code
2. **Backend** (`Website/BE/`): Node.js Express server with MQTT broker integration + threshold monitoring
3. **Frontend** (`Website/FE/`): React + Vite SPA with real-time WebSocket updates + visual warnings

**Critical Data Flow**: 
- **Sensor Data**: ESP32 → MQTT (`iot/sensor/data`) → Backend → MySQL + WebSocket → Frontend
- **Warning Logic**: Backend monitors thresholds → MQTT (`iot/warning/control`) → ESP32 blinks warning LEDs
- **Visual Alerts**: Backend → WebSocket → Frontend blinks SummaryCards

## MQTT Communication Protocol

The backend acts as an MQTT client, not a broker. **External MQTT broker required** at `192.168.1.174:1883` (username: `benjamin`, password: `23082004`).

**Topic Structure**:
- `iot/sensor/data` - ESP32 publishes 5 sensor readings (temp, humidity, light, rainfall, windSpeed) every 2s
- `iot/led/control` - Backend publishes device commands (`led1on`, `led2off`, `led3on`, `allon`, `alloff`)
- `iot/led/status` - ESP32 publishes current control LED states after command execution
- `iot/warning/control` - **NEW**: Backend publishes warning commands (`warning_rain`, `warning_wind`, `warning_both`, `warning_off`)
- `iot/esp32/status` - ESP32 publishes `online`/`offline` (Last Will Testament)

**Command Mapping**: 
- Control LEDs: Frontend (FAN, AIR_CONDITIONER, LED) → Backend (`led1on`, `led2off`, `led3on`)
- Warning LEDs: Backend monitors thresholds → (`warning_rain`, `warning_wind`, `warning_both`, `warning_off`)

## Sensor Data & Warning System

### **Sensor Values** (ESP32 generates via random simulation):
1. **Temperature**: 0-50°C (DHT22 real sensor)
2. **Humidity**: 0-100% (DHT22 real sensor)
3. **Light**: 0-65535 lux (BH1750 I2C sensor)
4. **Rainfall**: 0-100mm (simulated via `random()`)
5. **Wind Speed**: 0-50 m/s (simulated via `random()`)

### **Warning Thresholds** (Backend logic):
- **Rainfall > 50mm**: Triggers warning LED on GPIO 13 (D13) + SummaryCard blink
- **Wind Speed > 25 m/s**: Triggers warning LED on GPIO 14 (D14) + SummaryCard blink
- **Both exceed**: Both LEDs blink simultaneously

### **Warning LED Hardware**:
- **GPIO 13 (D13)**: Rainfall warning LED (blinks when rainfall > 50mm)
- **GPIO 14 (D14)**: Wind speed warning LED (blinks when windSpeed > 25 m/s)
- **Blink Pattern**: 500ms ON / 500ms OFF cycle (handled in ESP32 loop)

**IMPORTANT**: Warning logic is **backend-controlled**, not hardware-controlled. ESP32 only receives commands and executes blink patterns.

## Database Schema

MySQL database `iot_dashboard` (credentials: `root`/`123456` @ `127.0.0.1`):

**Setup**: Run `Website/BE/database/schema.sql` to create database and tables:
```bash
mysql -u root -p < Website/BE/database/schema.sql
```

**Tables**:
- `sensor_readings` - columns: `id`, `temperature`, `humidity`, `light`, `rainfall`, `windSpeed`, `created_at`
- `action_logs` - columns: `id`, `device`, `action`, `created_at` (device: FAN|AIR_CONDITIONER|LED|ALL_DEVICES)

**Migration Notes**: 
- Added `rainfall FLOAT` and `windSpeed FLOAT` columns to `sensor_readings` table
- Existing records have NULL values for new columns (backward compatible)

## Real-Time State Management

**WebSocket Architecture** (`server.js`):
- Backend broadcasts 5 message types: 
  - `MQTT_STATUS` - MQTT broker connection status
  - `DATA_STATUS` - ESP32 data connection status
  - `SENSOR_DATA` - Real-time sensor readings (5 values)
  - `LED_STATUS` - Control LED states (led1, led2, led3)
  - `WARNING_STATUS` - **NEW**: Warning states (`{ rainfall: boolean, windSpeed: boolean }`)
- Frontend (`App.jsx`) maintains local state synchronized via WebSocket
- On ESP32 reconnect, backend auto-restores control LED states from `currentLedStatus` cache

**Warning State Flow**:
1. ESP32 sends sensor data → Backend receives via MQTT
2. Backend checks thresholds in `iot/sensor/data` handler
3. If threshold exceeded → Backend publishes to `iot/warning/control` + broadcasts `WARNING_STATUS` via WebSocket
4. ESP32 starts blinking warning LEDs
5. Frontend applies `.warning` CSS class to SummaryCards (blink animation)

**Loading State Pattern**: Frontend implements optimistic UI with loading spinners. Commands trigger 300ms delay + 3s timeout waiting for `LED_STATUS` WebSocket response (`App.jsx`).

## Frontend Warning UI

**SummaryCard Blinking** (`SummaryCard.module.css`):
```css
@keyframes blink {
    0%, 50%, 100% { opacity: 1; box-shadow: 0 4px 20px var(--shadow-color); }
    25%, 75% { opacity: 0.7; box-shadow: 0 4px 30px rgba(255, 0, 0, 0.5); }
}

.summaryCard.warning {
    animation: blink 1.5s infinite;
    border: 2px solid #ff4444;
}
```

**Dashboard Layout**:
- **5 SummaryCards** in single row (grid: `repeat(5, 1fr)`)
- **Environmental Chart**: Displays all 5 sensor values with dual Y-axes
- **DeviceControls**: Centered wrapper (max-width: 700px) for 3 control devices

**Chart Configuration**:
- Left Y-axis: Temperature, Humidity, Rainfall, Wind Speed
- Right Y-axis: Light (different scale)
- Color coding: Temp (red), Humidity (blue), Light (yellow), Rainfall (cyan), Wind (purple)

## Development Workflow

### Backend Setup & Run
```bash
cd Website/BE
npm install
node server.js  # Runs on port 3001
```

**API Documentation**: See `Website/BE/API_DOCUMENTATION.md` for all endpoints, or import `IOT_Dashboard_API.postman_collection.json` into Postman for testing.

**Backend Dependencies**:
- `express`: REST API server
- `mqtt`: MQTT client for broker communication
- `mysql2`: MySQL database driver
- `ws`: WebSocket server for real-time updates
- `cors`: Cross-origin resource sharing
- `axios`: HTTP client (used in frontend)

### Frontend Setup & Run
```bash
cd Website/FE
npm install
npm run dev  # Vite dev server (default port 5173)
```

**React Compiler Enabled**: Uses `babel-plugin-react-compiler` in `vite.config.js` for automatic memoization.

**Frontend Dependencies**:
- `react`: ^19.1.1
- `react-router-dom`: Client-side routing
- `chart.js` + `react-chartjs-2`: Real-time line charts
- `react-icons`: Icon library (Bootstrap icons)

### Hardware Setup
1. Configure WiFi SSID/password in `Hardware.ino:6-7`
2. Update MQTT broker IP in `Hardware.ino:9`
3. Flash to ESP32 via Arduino IDE (requires DHT, BH1750, PubSubClient, ArduinoJson libraries)

**Wiring**:
- **Sensors**: DHT22→GPIO18, BH1750 (I2C)→SDA/SCL, Light→GPIO33
- **Control LEDs**: LED1→GPIO4, LED2→GPIO18, LED3→GPIO23
- **Warning LEDs**: Rainfall→GPIO13 (D13), Wind→GPIO14 (D14)

**LED Behavior**:
- Control LEDs (GPIO 4, 18, 23): ON/OFF via frontend commands (steady state)
- Warning LEDs (GPIO 13, 14): Blink pattern (500ms cycle) when thresholds exceeded

## Development Workflow

### Backend Setup & Run
```bash
cd Website/BE
npm install
node server.js  # Runs on port 3001
```

**API Documentation**: See `Website/BE/API_DOCUMENTATION.md` for all endpoints, or import `IOT_Dashboard_API.postman_collection.json` into Postman for testing.

### Frontend Setup & Run
```bash
cd Website/FE
npm install
npm run dev  # Vite dev server (default port 5173)
```

**React Compiler Enabled**: Uses `babel-plugin-react-compiler` in `vite.config.js` for automatic memoization.

### Hardware Setup
1. Configure WiFi SSID/password in `Hardware.ino:6-7`
2. Update MQTT broker IP in `Hardware.ino:9`
3. Flash to ESP32 via Arduino IDE (requires DHT11 library, PubSubClient, ArduinoJson)

**Wiring**: DHT11→GPIO18, LED1→GPIO13, LED2→GPIO12, LED3→GPIO14, Light sensor→GPIO33

## Code Conventions

### Component Structure
- **CSS Modules**: All components use `*.module.css` for scoped styling
- **Route-based exports**: Backend routes are factory functions receiving dependencies:
  ```javascript
  export default (db, client, COMMAND_TOPIC, isEsp32DataConnected) => { ... }
  ```
- **Component props pattern**: Dashboard components receive `{ sensorData, ledStatus, sendCommand, isEsp32DataConnected, deviceLoading }`

### Error Handling
- Backend returns HTTP 503 when ESP32 is offline (`commandRoutes.js:35-37`)
- Frontend disables all controls when `isEsp32DataConnected === false`
- MQTT errors log to console but don't crash server

### Data Pagination
`dataRoutes.js` implements custom search/sort with SQL injection protection. Search filters differ per `sortKey`:
- `sortKey=all`: searches across all columns (temperature, humidity, light, rainfall, windSpeed) using `CAST` and date formatting
- `sortKey=temperature|humidity|light|rainfall|windSpeed`: filters specific numeric column
- Always uses parameterized queries (`?` placeholders)
- Supports `limit` query parameter for adjustable page sizes (10, 15, 20, 50, 100 rows)

## Key Integration Points

**WebSocket vs REST**:
- Control commands sent via POST `/api/command` (REST)
- State updates received via WebSocket (bidirectional)
- Warning states pushed via WebSocket only (no polling)
- Prevents polling overhead for real-time sensor data

**State Restoration**: When ESP32 reconnects (publishes `online` to LWT topic), backend:
1. Iterates `currentLedStatus` object and republishes control LED commands
2. Re-evaluates warning thresholds and republishes warning states
3. Broadcasts all states to connected WebSocket clients

**Backend Warning Logic** (`server.js` MQTT handler):
```javascript
client.on('message', (topic, message) => {
    if (topic === 'iot/sensor/data') {
        const data = JSON.parse(message.toString());
        
        // Check thresholds
        const rainfallWarning = data.rainfall > 50;
        const windWarning = data.windSpeed > 25;
        
        // Publish warning command to ESP32
        if (rainfallWarning && windWarning) {
            client.publish('iot/warning/control', 'warning_both');
        } else if (rainfallWarning) {
            client.publish('iot/warning/control', 'warning_rain');
        } else if (windWarning) {
            client.publish('iot/warning/control', 'warning_wind');
        } else {
            client.publish('iot/warning/control', 'warning_off');
        }
        
        // Broadcast to frontend
        broadcastToAll({
            type: 'WARNING_STATUS',
            data: { rainfall: rainfallWarning, windSpeed: windWarning }
        });
    }
});
```

## Common Pitfalls

1. **MySQL must be running** before starting backend (no graceful fallback) - run updated `schema.sql` to add new columns
2. **MQTT broker IP is hardcoded** - update both `server.js:67` and `Hardware.ino:9` together (currently `192.168.1.174`)
3. **Backend port hardcoded in 5 places** - changing from 3001 requires editing `server.js:16`, `App.jsx:12`, `DataSensor.jsx:24`, `ActionHistory.jsx:8`, `Profile.jsx:45`
4. **WebSocket URL** in `App.jsx:39` uses `window.location.hostname` - works for local dev but needs adjustment for production
5. **React 19** is used (not React 18) - check component lifecycle compatibility
6. **No TypeScript** - all files are `.js`/`.jsx` without type checking
7. **Warning LEDs are independent** - Rainfall (GPIO 13) and Wind (GPIO 14) operate separately, not synchronized
8. **Threshold values hardcoded** - Rainfall (50mm) and Wind (25 m/s) thresholds in backend code, not configurable UI

## Configuration Hotspots

When changing networks or deploying to different environments, update these hardcoded values:

**MQTT Broker** (must match for ESP32 and backend):
- `Website/BE/server.js:67` - `mqtt://192.168.1.174:1883`
- `Hardware/Hardware.ino:9` - `192.168.1.174`
- `Hardware/Hardware.ino:12-13` - MQTT credentials (`benjamin`/`23082004`)

**MySQL Database**:
- `Website/BE/server.js:61-64` - host, user, password, database name
- Run migration: `ALTER TABLE sensor_readings ADD rainfall FLOAT, ADD windSpeed FLOAT;`

**Backend Port** (if changing from 3001):
- `Website/BE/server.js:16`
- `Website/FE/src/App.jsx:12`
- `Website/FE/src/components/DataSensor/DataSensor.jsx:24`
- `Website/FE/src/components/ActionHistory/ActionHistory.jsx:8`
- `Website/FE/src/components/Profile/Profile.jsx:45`

**WiFi** (for ESP32):
- `Hardware/Hardware.ino:6-7` - SSID and password

**Warning Thresholds** (backend logic):
- `Website/BE/server.js` - MQTT message handler
- Rainfall: `data.rainfall > 50` (line ~145)
- Wind Speed: `data.windSpeed > 25` (line ~146)

## System Behavior Summary

### Normal Operation:
1. ESP32 sends sensor data every 2s (5 values: temp, humidity, light, rainfall, windSpeed)
2. Backend stores in MySQL and broadcasts via WebSocket
3. Frontend displays in SummaryCards (5 cards, equal width) and Chart (5 datasets)
4. User controls 3 devices (FAN, AC, LED) via frontend → backend → MQTT → ESP32

### Warning Mode:
1. Backend detects threshold exceeded (rainfall > 50 OR windSpeed > 25)
2. Backend publishes warning command to `iot/warning/control` topic
3. ESP32 receives command and starts blinking corresponding LED(s)
4. Backend broadcasts `WARNING_STATUS` via WebSocket
5. Frontend applies `.warning` CSS class to SummaryCard → blink animation starts
6. When values return to normal, backend sends `warning_off` command
7. ESP32 stops blinking, frontend removes `.warning` class

### Data Persistence:
- All sensor readings stored in MySQL with timestamp
- Action logs track device control commands (ON/OFF)
- Warning states are transient (not logged to database)
- Frontend fetches historical data with pagination (configurable page size)
