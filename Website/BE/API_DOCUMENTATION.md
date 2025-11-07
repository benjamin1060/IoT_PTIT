# IOT Dashboard API Documentation

Base URL: `http://localhost:3001`

## 📡 Status APIs

### Get MQTT Status
Kiểm tra trạng thái kết nối MQTT Broker và ESP32

**Endpoint:** `GET /api/mqtt-status`

**Response:**
```json
{
  "isConnected": true,
  "isEsp32DataConnected": true
}
```

---

## 📊 Sensor Data APIs

### Get Latest Sensor Data
Lấy dữ liệu cảm biến mới nhất và trạng thái LED

**Endpoint:** `GET /api/data`

**Response:**
```json
{
  "sensors": {
    "id": 123,
    "temperature": 25.5,
    "humidity": 80.3,
    "light": 0.0,
    "created_at": "2025-11-07T05:43:41.000Z"
  },
  "leds": {
    "led1": "off",
    "led2": "off",
    "led3": "on"
  }
}
```

### Get Sensor Data History
Lấy lịch sử dữ liệu cảm biến với phân trang, tìm kiếm và sắp xếp

**Endpoint:** `GET /api/data/history`

**Query Parameters:**
- `page` (integer, optional): Số trang (mặc định: 1)
- `search` (string, optional): Từ khóa tìm kiếm
- `sortKey` (string, optional): Cột sắp xếp - `all`, `temperature`, `humidity`, `light`, `created_at` (mặc định: `created_at`)
- `sortDirection` (string, optional): Hướng sắp xếp - `ascending` hoặc `descending` (mặc định: `descending`)

**Example Request:**
```
GET /api/data/history?page=1&search=25&sortKey=temperature&sortDirection=descending
```

**Response:**
```json
{
  "data": [
    {
      "id": 123,
      "temperature": 25.5,
      "humidity": 80.3,
      "light": 0.0,
      "created_at": "2025-11-07T05:43:41.000Z"
    }
  ],
  "total": 1500,
  "page": 1,
  "totalPages": 100
}
```

---

## 🎮 Device Control APIs

### Send Device Command
Gửi lệnh điều khiển thiết bị qua MQTT

**Endpoint:** `POST /api/command`

**Request Body:**
```json
{
  "command": "led1on"
}
```

**Available Commands:**
- `led1on` / `led1off` - Bật/tắt FAN (Quạt)
- `led2on` / `led2off` - Bật/tắt AIR_CONDITIONER (Điều hòa)
- `led3on` / `led3off` - Bật/tắt LED (Đèn)
- `allon` / `alloff` - Bật/tắt tất cả thiết bị

**Response (Success):**
```
Command sent successfully
```

**Response (Error - Device Disconnected):**
```json
{
  "error": "Device is disconnected. Cannot send command."
}
```

**Response (Error - Missing Command):**
```json
{
  "error": "Command is required"
}
```

### Example: Turn On FAN
```bash
curl -X POST http://localhost:3001/api/command \
  -H "Content-Type: application/json" \
  -d '{"command": "led1on"}'
```

### Example: Turn Off All Devices
```bash
curl -X POST http://localhost:3001/api/command \
  -H "Content-Type: application/json" \
  -d '{"command": "alloff"}'
```

---

## 📜 Action History APIs

### Get Action History
Lấy lịch sử các hành động điều khiển thiết bị

**Endpoint:** `GET /api/actions/history`

**Query Parameters:**
- `page` (integer, optional): Số trang (mặc định: 1)
- `search` (string, optional): Từ khóa tìm kiếm
- `device` (string, optional): Lọc theo thiết bị - `all`, `FAN`, `AIR_CONDITIONER`, `LED`, `ALL_DEVICES` (mặc định: `all`)
- `action` (string, optional): Lọc theo hành động - `all`, `ON`, `OFF` (mặc định: `all`)
- `sortKey` (string, optional): Cột sắp xếp - `created_at` (mặc định: `created_at`)
- `sortDirection` (string, optional): Hướng sắp xếp - `ascending` hoặc `descending` (mặc định: `descending`)

**Example Request:**
```
GET /api/actions/history?page=1&device=FAN&action=ON&sortKey=created_at&sortDirection=descending
```

**Response:**
```json
{
  "data": [
    {
      "id": 45,
      "device": "FAN",
      "action": "ON",
      "created_at": "2025-11-07T05:43:41.000Z"
    }
  ],
  "total": 250,
  "page": 1,
  "totalPages": 17
}
```

---

## 🔌 WebSocket Connection

Backend cung cấp WebSocket real-time updates tại: `ws://localhost:3001`

**Message Types:**
- `MQTT_STATUS` - Trạng thái kết nối MQTT Broker
- `DATA_STATUS` - Trạng thái kết nối ESP32
- `SENSOR_DATA` - Dữ liệu cảm biến real-time
- `LED_STATUS` - Trạng thái LED real-time

**Example WebSocket Message:**
```json
{
  "type": "SENSOR_DATA",
  "data": {
    "temperature": 25.5,
    "humidity": 80.3,
    "light": 0.0
  }
}
```

---

## 📦 Device Mapping

| Frontend Name   | Hardware | MQTT Command |
|----------------|----------|--------------|
| FAN            | LED1     | led1on/off   |
| AIR_CONDITIONER| LED2     | led2on/off   |
| LED            | LED3     | led3on/off   |
| ALL_DEVICES    | All LEDs | allon/alloff |

---

## 🧪 Testing với Postman

1. Import file `IOT_Dashboard_API.postman_collection.json` vào Postman
2. Collection đã bao gồm tất cả endpoints với ví dụ
3. Biến `baseUrl` được set mặc định là `http://localhost:3001`

### Hoặc test nhanh với cURL:

```bash
# Check MQTT status
curl http://localhost:3001/api/mqtt-status

# Get latest sensor data
curl http://localhost:3001/api/data

# Turn on FAN
curl -X POST http://localhost:3001/api/command \
  -H "Content-Type: application/json" \
  -d '{"command": "led1on"}'

# Get action history
curl "http://localhost:3001/api/actions/history?page=1"
```

---

## ⚠️ Error Codes

- **400 Bad Request**: Command hoặc parameter không hợp lệ
- **500 Internal Server Error**: Lỗi server hoặc database
- **503 Service Unavailable**: ESP32 disconnected, không thể gửi command
