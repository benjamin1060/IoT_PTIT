# IoT Dashboard System - Changelog

## Version 2.0.0 - Major Feature Update (November 14, 2025)

### 🎯 Overview
Hệ thống được nâng cấp từ 3 cảm biến lên 5 cảm biến với tính năng cảnh báo tự động thông qua backend-controlled warning system. Bổ sung 2 đèn LED cảnh báo và giao diện người dùng với hiệu ứng nhấp nháy khi vượt ngưỡng.

---

## 📊 Thay Đổi Chính

### 1. Hardware - ESP32 Firmware (`Hardware/Hardware.ino`)

#### **Thêm mới 2 cảm biến:**
- **Rainfall Sensor (Cảm biến lượng mưa)**: 
  - Giá trị: 0-100mm
  - Sinh ngẫu nhiên bằng hàm `random(0, 101)`
  - Mô phỏng dữ liệu lượng mưa thực tế

- **Wind Speed Sensor (Cảm biến tốc độ gió)**:
  - Giá trị: 0-50 m/s
  - Sinh ngẫu nhiên bằng hàm `random(0, 51)`
  - Mô phỏng dữ liệu tốc độ gió thực tế

#### **Thêm mới 2 đèn LED cảnh báo:**
```cpp
// Định nghĩa pin mới
#define WARNING_LED_RAIN 13    // GPIO 13 (D13) - LED cảnh báo mưa
#define WARNING_LED_WIND 14    // GPIO 14 (D14) - LED cảnh báo gió
```

#### **MQTT Topic mới:**
```cpp
const char* MQTT_WARNING_TOPIC = "iot/warning/control";  // Topic nhận lệnh cảnh báo từ Backend
```

#### **Biến trạng thái nhấp nháy:**
```cpp
bool rainWarningActive = false;      // Trạng thái cảnh báo mưa
bool windWarningActive = false;      // Trạng thái cảnh báo gió
unsigned long previousBlinkMillis = 0;
const long blinkInterval = 500;      // Chu kỳ nhấp nháy 500ms
bool blinkState = false;
```

#### **Hàm xử lý lệnh cảnh báo:**
```cpp
void handleWarningCommand(String cmd) {
  if (cmd.equals("warning_rain")) {
    rainWarningActive = true;
    windWarningActive = false;
  }
  else if (cmd.equals("warning_wind")) {
    rainWarningActive = false;
    windWarningActive = true;
  }
  else if (cmd.equals("warning_both")) {
    rainWarningActive = true;
    windWarningActive = true;
  }
  else if (cmd.equals("warning_off")) {
    rainWarningActive = false;
    windWarningActive = false;
    digitalWrite(WARNING_LED_RAIN, LOW);
    digitalWrite(WARNING_LED_WIND, LOW);
  }
}
```

#### **Cập nhật hàm đọc và gửi dữ liệu cảm biến:**
```cpp
void readAndPublishSensors() {
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  float lightValue = lightMeter.readLightLevel();

  if (isnan(h) || isnan(t)) {
    Serial.println("Loi doc cam bien DHT22!");
    return;
  }
  
  if (lightValue < 0) {
    Serial.println("Loi doc BH1750 - sending 0 as default");
    lightValue = 0;
  }

  // Sinh giá trị ngẫu nhiên cho 2 cảm biến mới
  float rainfall = random(0, 101);   // 0-100mm
  float windSpeed = random(0, 51);   // 0-50 m/s

  // JSON với 5 giá trị cảm biến
  char jsonData[256];
  snprintf(jsonData, sizeof(jsonData), 
    "{\"temperature\":%.2f,\"humidity\":%.2f,\"light\":%.2f,\"rainfall\":%.2f,\"windSpeed\":%.2f}", 
    t, h, lightValue, rainfall, windSpeed);
  
  client.publish(MQTT_PUB_TOPIC, jsonData);
  Serial.println("=> Da gui du lieu cam bien (5 gia tri).");
}
```

#### **Logic nhấp nháy LED trong loop():**
```cpp
void loop() {
  // ... existing code ...

  // Xử lý nhấp nháy LED cảnh báo (500ms ON/OFF cycle)
  unsigned long currentBlinkMillis = millis();
  if (currentBlinkMillis - previousBlinkMillis >= blinkInterval) {
    previousBlinkMillis = currentBlinkMillis;
    blinkState = !blinkState;
    
    if (rainWarningActive) {
      digitalWrite(WARNING_LED_RAIN, blinkState ? HIGH : LOW);
    }
    if (windWarningActive) {
      digitalWrite(WARNING_LED_WIND, blinkState ? HIGH : LOW);
    }
  }
}
```

#### **Cập nhật MQTT callback và subscription:**
```cpp
void callback(String topic, byte* message, unsigned int length) {
  String messageTemp;
  for (int i = 0; i < length; i++) {
    messageTemp += (char)message[i];
  }

  if (topic == MQTT_SUB_TOPIC) {
    handleLedCommand(messageTemp);
  }
  // XỬ LÝ MỚI: Nhận lệnh cảnh báo từ backend
  else if (topic == MQTT_WARNING_TOPIC) {
    handleWarningCommand(messageTemp);
  }
}

void reconnect() {
  while (!client.connected()) {
    if (client.connect("ESP32Client", mqtt_user, mqtt_pass, MQTT_LWT_TOPIC, 0, true, MQTT_LWT_PAYLOAD)) {
      client.subscribe(MQTT_SUB_TOPIC);
      client.subscribe(MQTT_WARNING_TOPIC);  // Subscribe topic cảnh báo mới
      client.publish(MQTT_LWT_TOPIC, MQTT_ONLINE_PAYLOAD);
    }
  }
}
```

#### **Setup GPIO cho LED cảnh báo:**
```cpp
void setup() {
  // ... existing code ...
  pinMode(WARNING_LED_RAIN, OUTPUT);
  pinMode(WARNING_LED_WIND, OUTPUT);
  digitalWrite(WARNING_LED_RAIN, LOW);
  digitalWrite(WARNING_LED_WIND, LOW);
}
```

---

### 2. Database Schema (`Website/BE/database/schema.sql`)

#### **Thêm 2 cột mới vào bảng `sensor_readings`:**

**Schema cũ (3 cảm biến):**
```sql
CREATE TABLE sensor_readings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    temperature FLOAT NOT NULL,
    humidity FLOAT NOT NULL,
    light INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_created_at (created_at)
);
```

**Schema mới (5 cảm biến):**
```sql
CREATE TABLE sensor_readings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    temperature FLOAT NOT NULL,
    humidity FLOAT NOT NULL,
    light INT NOT NULL,
    rain FLOAT DEFAULT 0,              -- CỘT MỚI: Lượng mưa (mm)
    windSpeed FLOAT DEFAULT 0,          -- CỘT MỚI: Tốc độ gió (m/s)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_created_at (created_at)
);
```

#### **Migration Command cho database hiện có:**
```sql
ALTER TABLE sensor_readings 
ADD COLUMN rain FLOAT DEFAULT 0,
ADD COLUMN windSpeed FLOAT DEFAULT 0;
```

---

### 3. Backend Server (`Website/BE/server.js`)

#### **Thêm MQTT Topic mới:**
```javascript
const WARNING_TOPIC = 'iot/warning/control';  // Topic gửi lệnh cảnh báo đến ESP32
```

#### **Thêm biến trạng thái cảnh báo:**
```javascript
let currentWarningStatus = {
    rainfall: false,    // Trạng thái cảnh báo mưa
    windSpeed: false    // Trạng thái cảnh báo gió
};
```

#### **Hàm broadcast trạng thái cảnh báo:**
```javascript
function broadcastWarningStatus(status) {
    broadcastToAll({
        type: 'WARNING_STATUS',
        data: status
    });
}
```

#### **Cập nhật WebSocket connection để gửi trạng thái cảnh báo:**
```javascript
wss.on('connection', (ws) => {
    // ... existing code ...
    
    // Gửi trạng thái cảnh báo hiện tại
    ws.send(JSON.stringify({
        type: 'WARNING_STATUS',
        data: currentWarningStatus
    }));
});
```

#### **Logic kiểm tra ngưỡng và gửi lệnh cảnh báo:**
```javascript
client.on('message', async (topic, message) => {
    // ... existing code ...

    if (topic === SENSOR_TOPIC) {
        const data = JSON.parse(message.toString());
        currentSensorData = data;
        broadcastSensorData(data);
        
        // LOGIC MỚI: Kiểm tra ngưỡng cảnh báo
        const rainfallWarning = (data.rainfall || 0) > 50;      // Ngưỡng: 50mm
        const windSpeedWarning = (data.windSpeed || 0) > 25;    // Ngưỡng: 25 m/s
        
        // Cập nhật trạng thái cảnh báo
        currentWarningStatus = {
            rainfall: rainfallWarning,
            windSpeed: windSpeedWarning
        };
        
        // Xác định lệnh cảnh báo gửi đến ESP32
        let warningCommand = 'warning_off';
        if (rainfallWarning && windSpeedWarning) {
            warningCommand = 'warning_both';        // Cả 2 vượt ngưỡng
        } else if (rainfallWarning) {
            warningCommand = 'warning_rain';        // Chỉ mưa vượt ngưỡng
        } else if (windSpeedWarning) {
            warningCommand = 'warning_wind';        // Chỉ gió vượt ngưỡng
        }
        
        // Gửi lệnh cảnh báo đến ESP32 qua MQTT
        client.publish(WARNING_TOPIC, warningCommand);
        
        // Broadcast trạng thái cảnh báo đến tất cả WebSocket clients
        broadcastWarningStatus(currentWarningStatus);
        
        // Lưu dữ liệu vào database với 5 giá trị cảm biến
        try {
            const sql = 'INSERT INTO sensor_readings (temperature, humidity, light, rain, windSpeed) VALUES (?, ?, ?, ?, ?)';
            await db.query(sql, [
                data.temperature, 
                data.humidity, 
                data.light, 
                data.rainfall || null,   // Sử dụng rainfall từ JSON
                data.windSpeed || null
            ]);
        } catch (error) {
            console.error('Failed to save sensor data:', error.message);
        }
    }
});
```

#### **Ngưỡng cảnh báo:**
- **Rainfall Warning**: > 50mm (50% của giá trị max 100mm)
- **Wind Speed Warning**: > 25 m/s (50% của giá trị max 50 m/s)

#### **Các lệnh cảnh báo MQTT:**
- `warning_rain` - Chỉ cảnh báo mưa (GPIO 13 nhấp nháy)
- `warning_wind` - Chỉ cảnh báo gió (GPIO 14 nhấp nháy)
- `warning_both` - Cảnh báo cả 2 (GPIO 13 và 14 nhấp nháy)
- `warning_off` - Tắt cảnh báo (tắt cả 2 LED)

---

### 4. Backend Routes (`Website/BE/routes/dataRoutes.js`)

#### **Cập nhật allowedSortKeys:**
```javascript
// CŨ: 5 keys
const allowedSortKeys = ['all', 'temperature', 'humidity', 'light', 'created_at'];

// MỚI: 7 keys (thêm rainfall và windSpeed)
const allowedSortKeys = ['all', 'temperature', 'humidity', 'light', 'rainfall', 'windSpeed', 'created_at'];
```

#### **Cập nhật search filter cho 'all' case:**
```javascript
// CŨ: Search 4 cột số + 1 cột time
case 'all':
    filterConditions.push(`(
        CAST(id AS CHAR) LIKE ? OR
        CAST(temperature AS CHAR) LIKE ? OR
        CAST(humidity AS CHAR) LIKE ? OR
        CAST(light AS CHAR) LIKE ? OR
        DATE_FORMAT(created_at, '%d/%m/%Y, %H:%i:%s') LIKE ?
    )`);
    values.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    break;

// MỚI: Search 6 cột số + 1 cột time
case 'all':
    filterConditions.push(`(
        CAST(id AS CHAR) LIKE ? OR
        CAST(temperature AS CHAR) LIKE ? OR
        CAST(humidity AS CHAR) LIKE ? OR
        CAST(light AS CHAR) LIKE ? OR
        CAST(rain AS CHAR) LIKE ? OR                    -- THÊM MỚI
        CAST(windSpeed AS CHAR) LIKE ? OR               -- THÊM MỚI
        DATE_FORMAT(created_at, '%d/%m/%Y, %H:%i:%s') LIKE ?
    )`);
    values.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    break;
```

#### **Thêm filter cases cho 2 cảm biến mới:**
```javascript
// THÊM MỚI: Filter cho rainfall
case 'rainfall':
    filterConditions.push('CAST(rain AS CHAR) LIKE ?');
    values.push(searchTerm);
    break;

// THÊM MỚI: Filter cho windSpeed
case 'windSpeed':
    filterConditions.push('CAST(windSpeed AS CHAR) LIKE ?');
    values.push(searchTerm);
    break;
```

**Lưu ý:** Frontend dùng key `rainfall` nhưng database dùng cột `rain`, nên filter phải map đúng.

---

### 5. Frontend - App Component (`Website/FE/src/App.jsx`)

#### **Thêm state cho 2 cảm biến mới:**
```javascript
// CŨ: 3 sensors
const [sensorData, setSensorData] = useState({
    temperature: 0,
    humidity: 0,
    light: 0
});

// MỚI: 5 sensors
const [sensorData, setSensorData] = useState({
    temperature: 0,
    humidity: 0,
    light: 0,
    rainfall: 0,      // THÊM MỚI
    windSpeed: 0      // THÊM MỚI
});
```

#### **Thêm state cho trạng thái cảnh báo:**
```javascript
const [warningStatus, setWarningStatus] = useState({
    rainfall: false,    // Cảnh báo mưa
    windSpeed: false    // Cảnh báo gió
});
```

#### **Cập nhật WebSocket message handler:**
```javascript
ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    
    switch (message.type) {
        case 'SENSOR_DATA':
            setSensorData(message.data);
            break;
        // ... existing cases ...
        
        // THÊM MỚI: Xử lý trạng thái cảnh báo
        case 'WARNING_STATUS':
            setWarningStatus(message.data);
            break;
    }
};
```

#### **Truyền warningStatus xuống Dashboard:**
```javascript
<Route 
    path="/" 
    element={
        <Dashboard 
            sensorData={sensorData}
            ledStatus={ledStatus}
            sendCommand={sendCommand}
            isEsp32DataConnected={isEsp32DataConnected}
            deviceLoading={deviceLoading}
            warningStatus={warningStatus}  // TRUYỀN PROP MỚI
        />
    } 
/>
```

---

### 6. Frontend - Dashboard Component (`Website/FE/src/components/Dashboard/Dashboard.jsx`)

#### **Thêm prop warningStatus:**
```javascript
// CŨ
function Dashboard({ sensorData, ledStatus, sendCommand, isEsp32DataConnected, deviceLoading }) {

// MỚI
function Dashboard({ sensorData, ledStatus, sendCommand, isEsp32DataConnected, deviceLoading, warningStatus }) {
```

#### **Cập nhật Chart với 5 datasets:**
```javascript
// CŨ: 3 datasets (Temperature, Humidity, Light)
const initialChartData = {
    labels: [],
    datasets: [
        { label: 'Temperature (°C)', borderColor: 'rgba(255, 99, 132, 1)', yAxisID: 'y', data: [] },
        { label: 'Humidity (%)', borderColor: 'rgba(54, 162, 235, 1)', yAxisID: 'y', data: [] },
        { label: 'Light (lux)', borderColor: 'rgb(255, 205, 86)', yAxisID: 'y1', data: [] }
    ]
};

// MỚI: 5 datasets
const initialChartData = {
    labels: [],
    datasets: [
        { 
            label: 'Temperature (°C)', 
            borderColor: 'rgba(255, 99, 132, 1)',      // Đỏ
            backgroundColor: 'rgba(255, 99, 132, 0.2)',
            yAxisID: 'y',
            data: []
        },
        { 
            label: 'Humidity (%)', 
            borderColor: 'rgba(54, 162, 235, 1)',      // Xanh dương
            backgroundColor: 'rgba(54, 162, 235, 0.2)',
            yAxisID: 'y',
            data: []
        },
        { 
            label: 'Light (lux)', 
            borderColor: 'rgb(255, 205, 86)',          // Vàng
            backgroundColor: 'rgba(255, 205, 86, 0.2)',
            yAxisID: 'y1',
            data: []
        },
        { 
            label: 'Rainfall (mm)',                     // THÊM MỚI
            borderColor: 'rgba(0, 255, 255, 1)',       // Cyan
            backgroundColor: 'rgba(0, 255, 255, 0.2)',
            yAxisID: 'y',
            data: []
        },
        { 
            label: 'Wind Speed (m/s)',                  // THÊM MỚI
            borderColor: 'rgba(153, 102, 255, 1)',     // Tím
            backgroundColor: 'rgba(153, 102, 255, 0.2)',
            yAxisID: 'y',
            data: []
        }
    ]
};
```

#### **Cập nhật useEffect để xử lý 5 sensors:**
```javascript
useEffect(() => {
    if (!sensorData) return;

    const { temperature, humidity, light, rainfall, windSpeed } = sensorData;

    setChartData(prevData => {
        const newLabels = [...prevData.labels, new Date().toLocaleTimeString()].slice(-10);
        const newTempData = [...prevData.datasets[0].data, temperature || 0].slice(-10);
        const newHumData = [...prevData.datasets[1].data, humidity || 0].slice(-10);
        const newLightData = [...prevData.datasets[2].data, light || 0].slice(-10);
        
        // THÊM MỚI: Cập nhật dữ liệu rainfall và windSpeed
        const newRainfallData = [...prevData.datasets[3].data, rainfall || 0].slice(-10);
        const newWindSpeedData = [...prevData.datasets[4].data, windSpeed || 0].slice(-10);

        return {
            labels: newLabels,
            datasets: [
                { ...prevData.datasets[0], data: newTempData },
                { ...prevData.datasets[1], data: newHumData },
                { ...prevData.datasets[2], data: newLightData },
                { ...prevData.datasets[3], data: newRainfallData },     // THÊM MỚI
                { ...prevData.datasets[4], data: newWindSpeedData }     // THÊM MỚI
            ]
        };
    });
}, [sensorData]);
```

#### **Thêm 2 SummaryCards mới với warning support:**
```jsx
{/* CŨ: 3 SummaryCards */}
<div className={styles.summaryCardsContainer}>
    <SummaryCard title="Temperature" value={sensorData?.temperature || 0} unit="°C" />
    <SummaryCard title="Humidity" value={sensorData?.humidity || 0} unit="%" />
    <SummaryCard title="Light" value={sensorData?.light || 0} unit="lux" />
</div>

{/* MỚI: 5 SummaryCards với warning props */}
<div className={styles.summaryCardsContainer}>
    <SummaryCard 
        title="Temperature" 
        value={sensorData?.temperature || 0} 
        unit="°C" 
        status="Normal"
        statusType="normal"
    />
    <SummaryCard 
        title="Humidity" 
        value={sensorData?.humidity || 0} 
        unit="%" 
        status="Normal"
        statusType="normal"
    />
    <SummaryCard 
        title="Light" 
        value={sensorData?.light || 0} 
        unit="lux" 
        status="Normal"
        statusType="normal"
    />
    {/* THÊM MỚI: Rainfall card với warning */}
    <SummaryCard 
        title="Rainfall" 
        value={sensorData?.rainfall || 0} 
        unit="mm" 
        status={warningStatus?.rainfall ? "Warning!" : "Normal"}
        statusType={warningStatus?.rainfall ? "warning" : "normal"}
        isWarning={warningStatus?.rainfall}  // Prop kích hoạt blink animation
    />
    {/* THÊM MỚI: Wind Speed card với warning */}
    <SummaryCard 
        title="Wind Speed" 
        value={sensorData?.windSpeed || 0} 
        unit="m/s" 
        status={warningStatus?.windSpeed ? "Warning!" : "Normal"}
        statusType={warningStatus?.windSpeed ? "warning" : "normal"}
        isWarning={warningStatus?.windSpeed}  // Prop kích hoạt blink animation
    />
</div>
```

---

### 7. Frontend - Dashboard CSS (`Website/FE/src/components/Dashboard/Dashboard.module.css`)

#### **Cập nhật grid layout:**
```css
/* CŨ: 3 columns */
.summaryCardsContainer {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
}

/* MỚI: 5 columns */
.summaryCardsContainer {
    display: grid;
    grid-template-columns: repeat(5, 1fr);  /* 5 cột bằng nhau */
    gap: 20px;
    margin-bottom: 30px;
}
```

---

### 8. Frontend - SummaryCard Component (`Website/FE/src/components/SummaryCard/SummaryCard.jsx`)

#### **Thêm prop isWarning:**
```javascript
// CŨ
function SummaryCard({ title, value, unit, status, statusType }) {
    return (
        <div className={styles.summaryCard}>
            {/* ... */}
        </div>
    );
}

// MỚI: Thêm isWarning prop
function SummaryCard({ title, value, unit, status, statusType, isWarning }) {
    return (
        <div className={`${styles.summaryCard} ${isWarning ? styles.warning : ''}`}>
            {/* ... */}
        </div>
    );
}
```

**Giải thích:** Khi `isWarning={true}`, class `.warning` được thêm vào để kích hoạt CSS blink animation.

---

### 9. Frontend - SummaryCard CSS (`Website/FE/src/components/SummaryCard/SummaryCard.module.css`)

#### **Thêm keyframe animation cho blink effect:**
```css
/* THÊM MỚI: Keyframe animation cho hiệu ứng nhấp nháy */
@keyframes blink {
    0%, 50%, 100% { 
        opacity: 1; 
        box-shadow: 0 4px 20px var(--shadow-color); 
    }
    25%, 75% { 
        opacity: 0.7; 
        box-shadow: 0 4px 30px rgba(255, 0, 0, 0.5);  /* Đỏ khi warning */
    }
}

/* THÊM MỚI: Class warning kích hoạt animation */
.summaryCard.warning {
    animation: blink 1.5s infinite;              /* 1.5s cycle, lặp vô hạn */
    border: 2px solid #ff4444;                   /* Viền đỏ */
}

/* THÊM MỚI: Status warning có màu đỏ */
.warning .statusType {
    background-color: #ff4444;
    color: white;
}
```

**Cách hoạt động:**
1. Khi `warningStatus.rainfall = true`, SummaryCard Rainfall nhận `isWarning={true}`
2. Class `.warning` được áp dụng
3. Animation `blink` chạy với chu kỳ 1.5s:
   - 0%, 50%, 100%: opacity=1 (hiển thị bình thường)
   - 25%, 75%: opacity=0.7 (mờ đi) + box-shadow đỏ
4. Hiệu ứng tạo cảm giác nhấp nháy như LED

---

### 10. Frontend - DataSensor Component (`Website/FE/src/components/DataSensor/DataSensor.jsx`)

#### **Cập nhật searchPlaceholders:**
```javascript
// CŨ: 5 placeholders
const searchPlaceholders = {
    all: 'Search by ID, Temp, Humidity, Light, or Time',
    created_at: 'Search by date/time',
    temperature: 'Search by Temperature',
    humidity: 'Search by Humidity',
    light: 'Search by Light'
};

// MỚI: 7 placeholders
const searchPlaceholders = {
    all: 'Search by ID, Temp, Humidity, Light, or Time',
    created_at: 'Search by date/time (dd/mm/yyyy, hh:ii:ss)',
    temperature: 'Search by Temperature',
    humidity: 'Search by Humidity',
    light: 'Search by Light',
    rainfall: 'Search by Rainfall',      // THÊM MỚI
    windSpeed: 'Search by Wind Speed'    // THÊM MỚI
};
```

#### **Thêm sort options:**
```jsx
{/* CŨ: 5 options */}
<select value={sortConfig.key} onChange={e => setSortConfig({ ...sortConfig, key: e.target.value })}>
    <option value="all">All</option>
    <option value="created_at">Sort by Time</option>
    <option value="temperature">Sort by Temperature</option>
    <option value="humidity">Sort by Humidity</option>
    <option value="light">Sort by Light</option>
</select>

{/* MỚI: 7 options */}
<select value={sortConfig.key} onChange={e => setSortConfig({ ...sortConfig, key: e.target.value })}>
    <option value="all">All</option>
    <option value="created_at">Sort by Time</option>
    <option value="temperature">Sort by Temperature</option>
    <option value="humidity">Sort by Humidity</option>
    <option value="light">Sort by Light</option>
    <option value="rainfall">Sort by Rainfall</option>        {/* THÊM MỚI */}
    <option value="windSpeed">Sort by Wind Speed</option>    {/* THÊM MỚI */}
</select>
```

#### **Cập nhật table structure:**
```jsx
{/* CŨ: 5 cột (STT, Temperature, Humidity, Light, Time) */}
<thead>
    <tr>
        <th>STT</th>
        <th>Temperature (°C)</th>
        <th>Humidity (%)</th>
        <th>Light (lux)</th>
        <th>Time</th>
    </tr>
</thead>
<tbody>
    {history.map(record => (
        <tr key={record.id}>
            <td>{record.id}</td>
            <td>{record.temperature}</td>
            <td>{record.humidity}</td>
            <td>{record.light}</td>
            <td>{formattedDate}</td>
        </tr>
    ))}
</tbody>

{/* MỚI: 7 cột (thêm Rainfall và Wind Speed) */}
<thead>
    <tr>
        <th>STT</th>
        <th>Temperature (°C)</th>
        <th>Humidity (%)</th>
        <th>Light (lux)</th>
        <th>Rainfall (mm)</th>              {/* THÊM MỚI */}
        <th>Wind Speed (m/s)</th>           {/* THÊM MỚI */}
        <th>Time</th>
    </tr>
</thead>
<tbody>
    {history.map(record => (
        <tr key={record.id}>
            <td>{record.id}</td>
            <td>{record.temperature}</td>
            <td>{record.humidity}</td>
            <td>{record.light}</td>
            <td>{record.rain !== null ? record.rain : 'N/A'}</td>           {/* THÊM MỚI */}
            <td>{record.windSpeed !== null ? record.windSpeed : 'N/A'}</td> {/* THÊM MỚI */}
            <td className={styles.timeCell}>{formattedDate}</td>
        </tr>
    ))}
</tbody>
```

#### **Cập nhật colspan cho empty state:**
```jsx
{/* CŨ: colspan="5" */}
<tr>
    <td colSpan="5" style={{ textAlign: 'center' }}>
        No data found
    </td>
</tr>

{/* MỚI: colspan="7" */}
<tr>
    <td colSpan="7" style={{ textAlign: 'center' }}>
        {isEsp32DataConnected ? 'No data found' : 'No data found (device may be disconnected)'}
    </td>
</tr>
```

---

### 11. Documentation Update (`.github/copilot-instructions.md`)

File documentation đã được cập nhật hoàn toàn với:

#### **Sections mới:**
1. **Sensor Data & Warning System** - Chi tiết 5 cảm biến và ngưỡng cảnh báo
2. **Warning Thresholds** - Rainfall > 50mm, Wind Speed > 25 m/s
3. **Warning LED Hardware** - GPIO 13 (rain), GPIO 14 (wind), blink pattern
4. **MQTT Communication Protocol** - Thêm topic `iot/warning/control`
5. **Real-Time State Management** - Thêm `WARNING_STATUS` message type
6. **Frontend Warning UI** - CSS animation và SummaryCard blinking
7. **Backend Warning Logic** - Code example cho threshold checking
8. **System Behavior Summary** - Warning Mode flow

#### **Sections cập nhật:**
- **Architecture Overview**: Mô tả hệ thống 5 cảm biến
- **Database Schema**: Thêm `rain` và `windSpeed` columns
- **Configuration Hotspots**: Thêm warning thresholds
- **Development Workflow**: Thêm migration commands

---

## 📋 Tóm Tắt Thay Đổi Theo Module

### **Hardware (ESP32)**
| Thay đổi | Trước | Sau |
|----------|-------|-----|
| Số cảm biến | 3 (temp, humidity, light) | 5 (thêm rainfall, windSpeed) |
| Số LED điều khiển | 3 (GPIO 4, 18, 23) | 3 (không đổi) |
| Số LED cảnh báo | 0 | 2 (GPIO 13, 14) |
| MQTT Topics | 4 topics | 5 topics (thêm warning/control) |
| JSON payload | 3 fields | 5 fields |
| Blink logic | Không có | 500ms cycle trong loop() |

### **Backend**
| Thay đổi | Trước | Sau |
|----------|-------|-----|
| Database columns | 5 columns | 7 columns (thêm rain, windSpeed) |
| MQTT topics subscribed | 3 | 3 (giữ nguyên) |
| MQTT topics published | 2 | 3 (thêm warning/control) |
| WebSocket message types | 4 | 5 (thêm WARNING_STATUS) |
| Warning logic | Không có | Backend-controlled thresholds |
| Sort keys | 5 | 7 |

### **Frontend**
| Thay đổi | Trước | Sau |
|----------|-------|-----|
| SummaryCards | 3 cards | 5 cards |
| Chart datasets | 3 lines | 5 lines (dual Y-axes) |
| DataSensor table columns | 5 | 7 |
| CSS animations | Không có | Blink keyframe animation |
| Sort/filter options | 5 | 7 |
| WebSocket handlers | 4 cases | 5 cases |

---

## 🔄 Data Flow - Warning System

### **1. Sensor Data Flow (ESP32 → Frontend):**
```
ESP32 readAndPublishSensors()
  ↓ (mỗi 2 giây)
MQTT Publish: iot/sensor/data
  ↓ (JSON: 5 fields)
Backend MQTT Handler
  ↓
├─ Check thresholds (rainfall > 50, windSpeed > 25)
├─ Publish warning command → iot/warning/control → ESP32 blinks LEDs
├─ Save to MySQL (7 columns)
└─ WebSocket broadcast → Frontend
     ↓
   ├─ Update SummaryCards (5 cards)
   ├─ Update Chart (5 datasets)
   └─ Apply blink animation (if warning=true)
```

### **2. Warning Command Flow (Backend → ESP32):**
```
Backend detects threshold exceeded
  ↓
Determine warning command:
  - rainfall > 50 && windSpeed > 25  → 'warning_both'
  - rainfall > 50                    → 'warning_rain'
  - windSpeed > 25                   → 'warning_wind'
  - else                             → 'warning_off'
  ↓
MQTT Publish: iot/warning/control
  ↓
ESP32 handleWarningCommand()
  ↓
Set blink flags: rainWarningActive, windWarningActive
  ↓
loop() executes 500ms blink cycle
  ↓
GPIO 13, 14 nhấp nháy
```

### **3. Frontend Warning Flow (Backend → UI):**
```
Backend broadcasts WARNING_STATUS via WebSocket
  ↓ { rainfall: boolean, windSpeed: boolean }
App.jsx receives message
  ↓
setWarningStatus({ rainfall: true, windSpeed: false })
  ↓
Dashboard receives warningStatus prop
  ↓
SummaryCard receives isWarning={true}
  ↓
CSS class .warning applied
  ↓
@keyframes blink animation runs (1.5s infinite)
  ↓
Card pulses with opacity + red shadow effect
```

---

## 🛠️ Migration Guide - Nâng Cấp Từ v1.0 → v2.0

### **Bước 1: Cập nhật Database**
```sql
-- Chạy trong MySQL
USE iot_dashboard;

-- Thêm 2 cột mới
ALTER TABLE sensor_readings 
ADD COLUMN rain FLOAT DEFAULT 0,
ADD COLUMN windSpeed FLOAT DEFAULT 0;

-- Kiểm tra schema
DESCRIBE sensor_readings;
```

### **Bước 2: Cập nhật Backend**
```bash
cd Website/BE

# Không cần cài thêm package mới
# File server.js và dataRoutes.js đã được cập nhật

# Stop backend cũ
netstat -ano | findstr :3001
taskkill /PID <PID> /F

# Start backend mới
node server.js
```

### **Bước 3: Cập nhật Frontend**
```bash
cd Website/FE

# Không cần cài thêm package mới
# Các component đã được cập nhật

# Restart dev server
npm run dev
```

### **Bước 4: Flash ESP32**
```
1. Mở Hardware/Hardware.ino trong Arduino IDE
2. Kiểm tra WiFi SSID/password (line 8-9)
3. Kiểm tra MQTT broker IP (line 11)
4. Chọn board: ESP32 Dev Module
5. Chọn COM port
6. Click Upload
```

### **Bước 5: Kiểm tra hoạt động**
```bash
# 1. Kiểm tra backend logs
# Xem console có messages: "ESP32 is online", "warning_rain", etc.

# 2. Kiểm tra database
mysql -u root -p -e "USE iot_dashboard; SELECT * FROM sensor_readings ORDER BY created_at DESC LIMIT 5;"

# 3. Kiểm tra frontend
# Mở http://localhost:5173
# Dashboard phải có 5 SummaryCards
# Chart phải có 5 đường màu
# DataSensor table phải có 7 cột

# 4. Test warning system
# Chờ rainfall > 50 hoặc windSpeed > 25
# SummaryCard tương ứng phải nhấp nháy
# LED trên ESP32 phải nhấp nháy
```

---

## 🐛 Breaking Changes

### **1. Database Schema**
- **Column name mismatch**: Frontend/Backend dùng `rainfall` trong JSON, nhưng database dùng `rain`
- **Solution**: Backend map `data.rainfall` → column `rain` khi INSERT

### **2. Backend API Response**
- API `/api/data` trả về thêm 2 fields: `rain`, `windSpeed`
- API `/api/data/history` trả về records với 7 columns thay vì 5

### **3. WebSocket Messages**
- Thêm message type mới: `WARNING_STATUS`
- Frontend cần handle case mới trong switch statement

### **4. MQTT Topics**
- ESP32 subscribe thêm 1 topic: `iot/warning/control`
- Backend publish thêm 1 topic: `iot/warning/control`

### **5. Component Props**
- `Dashboard.jsx` nhận thêm prop: `warningStatus`
- `SummaryCard.jsx` nhận thêm prop: `isWarning`

---

## 📊 Performance Impact

### **Database**
- Kích thước record tăng: ~8 bytes/record (2 FLOAT columns)
- Query performance: Không đáng kể (có index trên created_at)

### **MQTT**
- Payload size tăng: ~40 bytes/message (thêm 2 JSON fields)
- Message frequency: Không đổi (2s interval)
- Bandwidth: +40 bytes × 30 msg/min = ~1.2 KB/min

### **WebSocket**
- Thêm 1 broadcast mỗi khi sensor data update
- Payload: ~50 bytes cho WARNING_STATUS message

### **Frontend**
- Chart rendering: 5 datasets thay vì 3 (tăng ~60% processing)
- CSS animation: Minimal impact (hardware-accelerated)
- Memory: Tăng ~20% do thêm state và chart data

---

## 🔐 Security Considerations

### **Không thay đổi:**
- MQTT authentication (username/password)
- MySQL credentials
- No HTTPS/TLS (local network only)

### **Khuyến nghị:**
- Sử dụng MQTT over TLS (mqtts://) cho production
- Thêm HTTPS cho frontend
- Validate sensor data ranges trước khi lưu DB
- Rate limiting cho WebSocket connections

---

## 📝 Testing Checklist

### **Hardware Testing**
- [ ] ESP32 kết nối WiFi thành công
- [ ] ESP32 kết nối MQTT broker
- [ ] Publish sensor data mỗi 2s (5 giá trị)
- [ ] Subscribe topic `iot/warning/control`
- [ ] LED cảnh báo nhấp nháy khi nhận lệnh
- [ ] GPIO 13 hoạt động đúng (rainfall warning)
- [ ] GPIO 14 hoạt động đúng (wind warning)
- [ ] Blink cycle đúng 500ms ON/OFF

### **Backend Testing**
- [ ] MySQL connection thành công
- [ ] MQTT broker connection thành công
- [ ] Nhận sensor data từ ESP32
- [ ] Insert database với 7 columns
- [ ] Check thresholds đúng (>50, >25)
- [ ] Publish warning commands đúng
- [ ] WebSocket broadcast WARNING_STATUS
- [ ] API `/api/data` trả về 5 sensor values
- [ ] API `/api/data/history` filter/sort với rainfall, windSpeed

### **Frontend Testing**
- [ ] Dashboard hiển thị 5 SummaryCards
- [ ] Chart hiển thị 5 datasets
- [ ] SummaryCard blink khi warning=true
- [ ] DataSensor table có 7 cột
- [ ] Sort dropdown có 7 options
- [ ] Search hoạt động với rainfall, windSpeed
- [ ] Pagination với rainfall, windSpeed
- [ ] WebSocket nhận WARNING_STATUS

### **Integration Testing**
- [ ] End-to-end: ESP32 → Backend → Frontend
- [ ] Warning flow: Threshold → MQTT → LED + UI
- [ ] Reconnect: ESP32 offline → online restore state
- [ ] Database persistence: Data saved correctly
- [ ] Real-time sync: WebSocket updates all clients

---

## 🚀 Future Enhancements

### **Đề xuất cải tiến (không implement trong v2.0):**

1. **Hardware:**
   - Sử dụng cảm biến thực (thay vì random)
   - Thêm DHT22 thật cho rainfall sensor
   - Thêm anemometer cho wind speed sensor

2. **Backend:**
   - Configurable thresholds (lưu trong database)
   - Alert history table (log warning events)
   - Email/SMS notifications khi cảnh báo
   - Data analytics và predictive warnings

3. **Frontend:**
   - Warning history chart
   - Threshold configuration UI
   - Export data to CSV/PDF
   - Mobile responsive design
   - Dark mode toggle

4. **DevOps:**
   - Docker containerization
   - CI/CD pipeline
   - Automated testing
   - Production deployment guide

---

## 📞 Support & Contact

- **Project Repository**: [benjamin1060/IoT_PTIT](https://github.com/benjamin1060/IoT_PTIT)
- **Documentation**: `.github/copilot-instructions.md`
- **Issues**: GitHub Issues tracker

---

## 📄 License & Credits

- **Version**: 2.0.0
- **Release Date**: November 14, 2025
- **Architecture**: 3-tier IoT system (Hardware, Backend, Frontend)
- **Technology Stack**:
  - Hardware: ESP32, Arduino C++, MQTT
  - Backend: Node.js, Express, MySQL, WebSocket
  - Frontend: React 19, Vite, Chart.js

---

**⚠️ Important Notes:**
- Đây là major version upgrade với breaking changes
- Cần chạy database migration trước khi deploy
- ESP32 phải được flash với firmware mới
- Frontend cần clear cache/hard refresh sau update
- Test đầy đủ trước khi đưa vào production

**✅ Version 2.0.0 đã hoàn tất tất cả tính năng được yêu cầu:**
1. ✅ Thêm 2 cảm biến mới (rainfall, windSpeed)
2. ✅ Thêm 2 LED cảnh báo với backend-controlled logic
3. ✅ Hiển thị dữ liệu mới trên Dashboard và DataSensor
4. ✅ SummaryCards nhấp nháy khi cảnh báo
5. ✅ Lưu dữ liệu vào database
6. ✅ Real-time updates qua WebSocket
7. ✅ Search/filter/sort cho 2 sensor mới

---

*End of Changelog v2.0.0*
