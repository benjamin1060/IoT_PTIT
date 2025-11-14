#include <WiFi.h>
#include <PubSubClient.h>
#include "DHT.h"
#include <ArduinoJson.h>
#include <Wire.h>
#include <BH1750.h>

const char* ssid = "tired";
const char* password = "123123321";

const char* mqtt_server = "192.168.169.148";
const int mqtt_port = 1883;

const char* mqtt_user = "benjamin";
const char* mqtt_pass = "23082004";
const char* MQTT_SUB_TOPIC = "iot/led/control";
const char* MQTT_WARNING_TOPIC = "iot/warning/control";
const char* MQTT_PUB_TOPIC = "iot/sensor/data";
const char* MQTT_STATUS_TOPIC = "iot/led/status";
const char* MQTT_LWT_TOPIC = "iot/esp32/status";
const char* MQTT_LWT_PAYLOAD = "offline";
const char* MQTT_ONLINE_PAYLOAD = "online";

#define DHTPIN 15
#define DHTTYPE DHT22
#define LED1_PIN 4
#define LED2_PIN 18
#define LED3_PIN 23
#define WARNING_LED_RAIN 13
#define WARNING_LED_WIND 14

BH1750 lightMeter;
DHT dht(DHTPIN, DHTTYPE);
WiFiClient espClient;
PubSubClient client(espClient);

unsigned long previousSensorMillis = 0;
const long sensorInterval = 2000;

unsigned long previousMqttReconnectMillis = 0;
const long mqttReconnectInterval = 5000;

// Warning LED blink state
bool rainWarningActive = false;
bool windWarningActive = false;
unsigned long previousBlinkMillis = 0;
const long blinkInterval = 500;
bool blinkState = false;

void publishLedStatus() {
  StaticJsonDocument<128> doc;
  doc["led1"] = (digitalRead(LED1_PIN) == HIGH) ? "on" : "off";
  doc["led2"] = (digitalRead(LED2_PIN) == HIGH) ? "on" : "off";
  doc["led3"] = (digitalRead(LED3_PIN) == HIGH) ? "on" : "off";

  char jsonBuffer[128];
  serializeJson(doc, jsonBuffer);
  Serial.println("DEBUG: Chuan bi gui trang thai den: " + String(jsonBuffer));
  client.publish(MQTT_STATUS_TOPIC, jsonBuffer);
  Serial.println("=> Da gui trang thai den.");
}

void handleCommand(String cmd) {
  Serial.println("DEBUG: Bat dau xu ly lenh: " + cmd);
  if (cmd.equals("led1on")) digitalWrite(LED1_PIN, HIGH);
  else if (cmd.equals("led1off")) digitalWrite(LED1_PIN, LOW);
  else if (cmd.equals("led2on")) digitalWrite(LED2_PIN, HIGH);
  else if (cmd.equals("led2off")) digitalWrite(LED2_PIN, LOW);
  else if (cmd.equals("led3on")) digitalWrite(LED3_PIN, HIGH);
  else if (cmd.equals("led3off")) digitalWrite(LED3_PIN, LOW);
  else if (cmd.equals("allon")) {
    digitalWrite(LED1_PIN, HIGH);
    digitalWrite(LED2_PIN, HIGH);
    digitalWrite(LED3_PIN, HIGH);
  } else if (cmd.equals("alloff")) {
    digitalWrite(LED1_PIN, LOW);
    digitalWrite(LED2_PIN, LOW);
    digitalWrite(LED3_PIN, LOW);
  } else {
    Serial.println("=> Lenh khong hop le!");
    return;
  }
  Serial.println("=> Lenh da duoc thuc thi.");
  publishLedStatus();
}

void handleWarningCommand(String cmd) {
  Serial.println("DEBUG: Nhan lenh canh bao: " + cmd);
  
  if (cmd.equals("warning_rain")) {
    rainWarningActive = true;
    windWarningActive = false;
  } else if (cmd.equals("warning_wind")) {
    rainWarningActive = false;
    windWarningActive = true;
  } else if (cmd.equals("warning_both")) {
    rainWarningActive = true;
    windWarningActive = true;
  } else if (cmd.equals("warning_off")) {
    rainWarningActive = false;
    windWarningActive = false;
    digitalWrite(WARNING_LED_RAIN, LOW);
    digitalWrite(WARNING_LED_WIND, LOW);
  }
  
  Serial.println("=> Trang thai canh bao: Rain=" + String(rainWarningActive) + " Wind=" + String(windWarningActive));
}

void callback(char* topic, byte* payload, unsigned int length) {
  String message = "";
  for (int i = 0; i < length; i++) {
    message += (char)payload[i];
  }
  Serial.println("---------------------------------");
  Serial.print("Nhan lenh tu topic [");
  Serial.print(topic);
  Serial.print("]: ");
  Serial.println(message);

  if (String(topic) == MQTT_WARNING_TOPIC) {
    handleWarningCommand(message);
  } else {
    handleCommand(message);
  }
}

void setup_wifi() {
  delay(10);
  Serial.print("\nDang ket noi WiFi: ");
  Serial.println(ssid);
  WiFi.begin(ssid, password);

  int retries = 0;
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
    retries++;
    if (retries > 20) {
      Serial.println("\nKhong the ket noi WiFi, khoi dong lai...");
      ESP.restart();
    }
  }

  Serial.println("\nDa ket noi WiFi!");
  Serial.print("Dia chi IP cua ESP32: ");
  Serial.println(WiFi.localIP());
}

void reconnect() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Mat ket noi WiFi! Dang thu ket noi lai...");
    setup_wifi();
  }

  Serial.print("Dang ket noi den MQTT Broker...");
  String clientId = "ESP32_Client-";
  clientId += String(WiFi.macAddress());

  if (client.connect(clientId.c_str(), mqtt_user, mqtt_pass, MQTT_LWT_TOPIC, 0, true, MQTT_LWT_PAYLOAD)) {
    Serial.println("Da ket noi!");
    client.subscribe(MQTT_SUB_TOPIC);
    client.subscribe(MQTT_WARNING_TOPIC);
    client.publish(MQTT_LWT_TOPIC, MQTT_ONLINE_PAYLOAD, true);
  } else {
    Serial.print("Loi, rc=");
    Serial.print(client.state());
    Serial.println(" Thu lai sau 5 giay");
  }
}

void readAndPublishSensors() {
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  // int lightValue = analogRead(ANALOG_PIN);
  float lightValue = lightMeter.readLightLevel();

  if (isnan(h) || isnan(t)) {
    Serial.println("Loi doc cam bien DHT11!");
    return;
  }
  
  // Nếu BH1750 lỗi, dùng giá trị 0 thay vì return
  if (lightValue < 0) {
    Serial.println("Loi doc BH1750 - sending 0 as default");
    lightValue = 0;
  }

  // Generate random sensor values
  float rainfall = random(0, 101);  // 0-100mm
  float windSpeed = random(0, 51);  // 0-50 m/s

  char jsonData[256];
  snprintf(jsonData, sizeof(jsonData), 
    "{\"temperature\":%.2f,\"humidity\":%.2f,\"light\":%.2f,\"rainfall\":%.2f,\"windSpeed\":%.2f}", 
    t, h, lightValue, rainfall, windSpeed);
  Serial.println("Chuan bi gui du lieu: " + String(jsonData));
  client.publish(MQTT_PUB_TOPIC, jsonData);
  Serial.println("=> Da gui du lieu cam bien.");
}

void setup() {
  Serial.begin(115200);
  Serial.println("\n\nDEBUG: He thong khoi dong...");

  pinMode(LED1_PIN, OUTPUT);
  pinMode(LED2_PIN, OUTPUT);
  pinMode(LED3_PIN, OUTPUT);
  pinMode(WARNING_LED_RAIN, OUTPUT);
  pinMode(WARNING_LED_WIND, OUTPUT);
//  pinMode(ANALOG_PIN, INPUT);

  digitalWrite(LED1_PIN, LOW);
  digitalWrite(LED2_PIN, LOW);
  digitalWrite(LED3_PIN, LOW);
  digitalWrite(WARNING_LED_RAIN, LOW);
  digitalWrite(WARNING_LED_WIND, LOW);

  dht.begin();  
  // KHỞI TẠO I2C VÀ BH1750
  Wire.begin(21, 22); // Khởi tạo I2C với SDA=21, SCL=22
  if (lightMeter.begin(BH1750::CONTINUOUS_HIGH_RES_MODE)) {
    Serial.println(F("BH1750 da khoi dong xong."));
  } else {
    Serial.println(F("Loi khoi dong BH1750!"));
  }
  WiFi.mode(WIFI_STA);

  setup_wifi();

  client.setServer(mqtt_server, mqtt_port);
  client.setCallback(callback);
  client.setKeepAlive(5);
}

void loop() {
  unsigned long currentMillis = millis();

  if (!client.connected()) {
    if (currentMillis - previousMqttReconnectMillis >= mqttReconnectInterval) {
      previousMqttReconnectMillis = currentMillis;
      reconnect();
    }
  } else {
    client.loop();

    if (currentMillis - previousSensorMillis >= sensorInterval) {
      previousSensorMillis = currentMillis;
      readAndPublishSensors();
    }
  }

  // Handle warning LED blinking
  if (currentMillis - previousBlinkMillis >= blinkInterval) {
    previousBlinkMillis = currentMillis;
    blinkState = !blinkState;
    
    if (rainWarningActive) {
      digitalWrite(WARNING_LED_RAIN, blinkState ? HIGH : LOW);
    } else {
      digitalWrite(WARNING_LED_RAIN, LOW);
    }
    
    if (windWarningActive) {
      digitalWrite(WARNING_LED_WIND, blinkState ? HIGH : LOW);
    } else {
      digitalWrite(WARNING_LED_WIND, LOW);
    }
  }
}