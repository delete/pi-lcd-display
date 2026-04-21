#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);

String inputBuffer = "";

void setup() {
  Serial.begin(9600);
  lcd.init();
  lcd.backlight();
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("LCD Ready");
}

void loop() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') {
      processLine(inputBuffer);
      inputBuffer = "";
    } else {
      inputBuffer += c;
    }
  }
}

void processLine(String line) {
  line.trim();
  if (line.startsWith("L1:")) {
    writeLine(0, line.substring(3));
  } else if (line.startsWith("L2:")) {
    writeLine(1, line.substring(3));
  } else if (line == "CLR") {
    lcd.clear();
  } else if (line == "BL:ON") {
    lcd.backlight();
  } else if (line == "BL:OFF") {
    lcd.noBacklight();
  }
}

void writeLine(int row, String text) {
  lcd.setCursor(0, row);
  lcd.print("                ");
  lcd.setCursor(0, row);
  if (text.length() > 16) {
    text = text.substring(0, 16);
  }
  lcd.print(text);
}
