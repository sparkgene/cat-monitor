#include <BLEDevice.h>
#include <BLEUtils.h>
#include <BLEAdvertising.h>
#include <M5Unified.h>

#define DEVICE_NAME "CatMon"
#define MANUFACTURER_ID 0xFFFF

// === 設定パラメータ ===
#define SLEEP_DURATION_SEC 45
#define ADVERTISE_DURATION_MS 15000
// デバッグ用で液晶に情報を表示
#define DISPLAY_ENABLED false

RTC_DATA_ATTR int bootCount = 0;

unsigned long startTime = 0;

struct SensorData {
  int battery;
};
SensorData sensorData;

void readSensors() {
  M5.update();
  delay(10);
  sensorData.battery = M5.Power.getBatteryLevel();
}

void updateDisplay(const char* status) {
  if (!DISPLAY_ENABLED) return;
  
  M5.Display.fillScreen(BLACK);
  M5.Display.setCursor(0, 0);
  M5.Display.printf("CatMon #%d\n", bootCount);
  M5.Display.printf("Bat: %d%%\n", sensorData.battery);
  M5.Display.printf("%s\n", status);
}

void goToSleep() {
  Serial.println("Preparing for sleep...");
  Serial.flush();
  
  BLEDevice::getAdvertising()->stop();
  delay(200);
  
  Serial.printf("Sleeping for %d sec...\n", SLEEP_DURATION_SEC);
  Serial.flush();
  
  if (DISPLAY_ENABLED) {
    updateDisplay("Sleeping...");
    delay(300);
  }
  M5.Display.sleep();
  M5.Display.setBrightness(0);
  
  delay(100);
  
  esp_sleep_enable_timer_wakeup(SLEEP_DURATION_SEC * 1000000ULL);
  esp_deep_sleep_start();
}

void setup() {
  Serial.begin(115200);
  delay(200);
  
  bootCount++;
  Serial.printf("\n\n===== Boot #%d =====\n", bootCount);
  
  auto cfg = M5.config();
  M5.begin(cfg);
  M5.Power.begin();
  
  if (DISPLAY_ENABLED) {
    M5.Display.wakeup();
    M5.Display.setBrightness(64);
    M5.Display.setTextSize(2);
    M5.Display.setTextColor(WHITE);
    M5.Display.fillScreen(BLACK);
  }
  
  delay(100);
  readSensors();
  
  Serial.printf("Battery: %d%%\n", sensorData.battery);
  updateDisplay("Init BLE...");
  
  BLEDevice::init(DEVICE_NAME);
  delay(100);
  
  // Manufacturer Dataを設定
  BLEAdvertising *pAdvertising = BLEDevice::getAdvertising();
  
  String manufacturerData = "";
  manufacturerData += (char)(MANUFACTURER_ID & 0xFF);
  manufacturerData += (char)((MANUFACTURER_ID >> 8) & 0xFF);
  manufacturerData += (char)sensorData.battery;
  
  BLEAdvertisementData advData;
  advData.setManufacturerData(manufacturerData);
  pAdvertising->setAdvertisementData(advData);
  
  pAdvertising->setScanResponse(false);
  pAdvertising->setMinPreferred(0x06);
  pAdvertising->setMaxPreferred(0x12);
  
  BLEDevice::startAdvertising();
  
  Serial.printf("Advertising with battery: %d%%\n", sensorData.battery);
  updateDisplay("Advertising");
  startTime = millis();
}

void loop() {
  unsigned long elapsed = millis() - startTime;
  
  if (elapsed >= ADVERTISE_DURATION_MS) {
    Serial.println("Advertise complete");
    updateDisplay("Done");
    delay(300);
    goToSleep();
    return;
  }
  
  static unsigned long lastUpdate = 0;
  if (millis() - lastUpdate >= 1000) {
    int remaining = (ADVERTISE_DURATION_MS - elapsed) / 1000;
    char buf[32];
    snprintf(buf, sizeof(buf), "Adv %ds", remaining);
    updateDisplay(buf);
    lastUpdate = millis();
  }
  
  delay(100);
}