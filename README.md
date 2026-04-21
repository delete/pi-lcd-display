# pi-lcd-display

Pi coding agent extension that displays agent status on a 16x2 I2C LCD via Arduino USB serial.

## What it does

Shows real-time agent activity on a physical LCD:
- Session start/stop status
- Current tool being executed
- Turn duration and tool count summary

## Hardware

- Arduino (Uno, Nano, etc.) with USB serial
- 16x2 I2C LCD module (address `0x27`)
- Wiring: LCD SDA → A4, SCL → A5, VCC → 5V, GND → GND

Flash `firmware/lcd_display/lcd_display.ino` to your Arduino.

## Installation

Clone into your Pi extensions directory:

```bash
cd ~/.pi/extensions
git clone git@github.com:delete/pi-lcd-display.git lcd-display
cd lcd-display
npm install
```

## Configuration

Edit `lcd-display.js` to set your serial port path:

```js
const SERIAL_PATH = "/dev/cu.usbmodem1101";
```

## Commands

- `/lcd <line1> | <line2>` — Send custom text to the LCD
- `/lcd-test` — Test the LCD connection

## Protocol

The Arduino firmware accepts newline-terminated commands:
- `L1:<text>` — Write to line 1 (max 16 chars)
- `L2:<text>` — Write to line 2 (max 16 chars)
- `CLR` — Clear display
- `BL:ON` / `BL:OFF` — Backlight control
