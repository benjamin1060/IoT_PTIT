# IOT Dashboard - Copilot Instructions

## Architecture Overview

This is a **3-tier IoT system** for monitoring sensors and controlling devices:

1. **Hardware** (`Hardware/Hardware.ino`): ESP32 microcontroller running Arduino code
2. **Backend** (`Website/BE/`): Node.js Express server with MQTT broker integration
3. **Frontend** (`Website/FE/`): React + Vite SPA with real-time WebSocket updates

**Critical Data Flow**: ESP32 → MQTT Broker → Backend (subscribes) → MySQL + WebSocket → React Frontend

## MQTT Communication Protocol

The backend acts as an MQTT client, not a broker. **External MQTT broker required** at `172.20.10.2:1883` (username: `vui`, password: `12345`).

**Topic Structure**:
- `iot/sensor/data` - ESP32 publishes sensor readings (temp, humidity, light) every 2s
- `iot/led/control` - Backend publishes device commands (e.g., `led1on`, `alloff`)
- `iot/led/status` - ESP32 publishes current LED states after command execution
- `iot/esp32/status` - ESP32 publishes `online`/`offline` (Last Will Testament)

**Command Mapping**: Frontend uses logical names (FAN, AIR_CONDITIONER, LED) but backend sends hardware commands (`led1on`, `led2off`, `led3on`, `allon`, `alloff`) to MQTT topic.

## Database Schema

MySQL database `iot_dashboard` (credentials: `root`/`123456` @ `127.0.0.1`):

**Setup**: Run `Website/BE/database/schema.sql` to create database and tables:
```bash
mysql -u root -p < Website/BE/database/schema.sql
```

**Tables**:
- `sensor_readings` - columns: `id`, `temperature`, `humidity`, `light`, `created_at`
- `action_logs` - columns: `id`, `device`, `action`, `created_at` (device: FAN|AIR_CONDITIONER|LED|ALL_DEVICES)

## Real-Time State Management

**WebSocket Architecture** (`server.js:19-56`):
- Backend broadcasts 4 message types: `MQTT_STATUS`, `DATA_STATUS`, `SENSOR_DATA`, `LED_STATUS`
- Frontend (`App.jsx:36-59`) maintains local state synchronized via WebSocket
- On ESP32 reconnect, backend auto-restores LED states from `currentLedStatus` cache (`server.js:159-170`)

**Loading State Pattern**: Frontend implements optimistic UI with loading spinners. Commands trigger 300ms delay + 3s timeout waiting for `LED_STATUS` WebSocket response (`App.jsx:72-95`).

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
- `sortKey=all`: searches across all columns using `CAST` and date formatting
- `sortKey=temperature|humidity|light`: filters specific numeric column
- Always uses parameterized queries (`?` placeholders)

## Key Integration Points

**WebSocket vs REST**:
- Commands sent via POST `/api/command` (REST)
- State updates received via WebSocket (bidirectional)
- Prevents polling overhead for real-time sensor data

**State Restoration**: When ESP32 reconnects (publishes `online` to LWT topic), backend iterates `currentLedStatus` object and republishes each command to sync physical state with backend cache (`server.js:159-170`).

## Common Pitfalls

1. **MySQL must be running** before starting backend (no graceful fallback) - run `schema.sql` before first use
2. **MQTT broker IP is hardcoded** - update both `server.js:67` and `Hardware.ino:9` together
3. **Backend port hardcoded in 4+ places** - changing from 3001 requires editing `server.js:16`, `App.jsx:12`, `DataSensor.jsx:24`, `ActionHistory.jsx:8`, `Profile.jsx:45`
4. **WebSocket URL** in `App.jsx:39` uses `window.location.hostname` - works for local dev but needs adjustment for production
5. **React 19** is used (not React 18) - check component lifecycle compatibility
6. **No TypeScript** - all files are `.js`/`.jsx` without type checking

## Configuration Hotspots

When changing networks or deploying to different environments, update these hardcoded values:

**MQTT Broker** (must match for ESP32 and backend):
- `Website/BE/server.js:67` - `mqtt://172.20.10.2:1883`
- `Hardware/Hardware.ino:9` - `172.20.10.2`
- `Hardware/Hardware.ino:12-13` - MQTT credentials (`vui`/`12345`)

**MySQL Database**:
- `Website/BE/server.js:61-64` - host, user, password, database name

**Backend Port** (if changing from 3001):
- `Website/BE/server.js:16`
- `Website/FE/src/App.jsx:12`
- `Website/FE/src/components/DataSensor/DataSensor.jsx:24`
- `Website/FE/src/components/ActionHistory/ActionHistory.jsx:8`
- `Website/FE/src/components/Profile/Profile.jsx:45`

**WiFi** (for ESP32):
- `Hardware/Hardware.ino:6-7` - SSID and password
