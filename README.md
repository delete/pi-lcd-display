# pi-lcd-display

Pi coding agent extension that displays aggregate session status on a 16x2 I2C LCD via Arduino USB serial.

## What it does

Shows real-time aggregate status across all Pi sessions on a physical LCD:

```
┌────────────────┐
│2 work | 1 done │
│Pi: 3 sessions  │
└────────────────┘
```

- Line 1: how many sessions are working vs done
- Line 2: total connected sessions

## Architecture

A shared broker daemon owns the serial port. Each Pi session connects as a thin client over a Unix socket.

```
┌────────────┐   ┌────────────┐   ┌────────────┐
│ Pi Session │   │ Pi Session │   │ Pi Session │
│  (client)  │   │  (client)  │   │  (client)  │
└─────┬──────┘   └─────┬──────┘   └─────┬──────┘
      │                │                │
      └────────┬───────┴────────┬───────┘
               │  Unix Socket   │
               │ /tmp/pi-lcd.sock
               ▼                ▼
      ┌────────────────────────────────┐
      │        LCD Broker Daemon       │
      │  Tracks session states,        │
      │  renders aggregate to LCD      │
      └───────────┬────────────────────┘
                  │ Serial
                  ▼
            ┌──────────┐
            │ Arduino  │
            │  + LCD   │
            └──────────┘
```

The broker starts automatically when the first session connects and shuts down 5 seconds after the last session disconnects.

## Hardware

- Arduino (Uno, Nano, etc.) with USB serial
- 16x2 I2C LCD module (address `0x27`)
- Wiring: LCD SDA → A4, SCL → A5, VCC → 5V, GND → GND

Flash `firmware/lcd_display/lcd_display.ino` to your Arduino.

## Installation

Clone into your Pi extensions directory:

```bash
cd ~/.pi/extensions
git clone git@github.com:delete/pi-lcd-display.git pi-lcd-display
cd pi-lcd-display
npm install
```

## Configuration

Edit `lcd-broker.js` to set your serial port path:

```js
const SERIAL_PATH = "/dev/cu.usbmodem1101";
```

## Display states

| Scenario | Line 1 | Line 2 |
|---|---|---|
| 1 session working | `1 work` | `Pi: 1 session` |
| 2 working, 1 done | `2 work \| 1 done` | `Pi: 3 sessions` |
| All sessions done | `all done` | `Pi: 2 sessions` |
| No sessions connected | *(display off)* | |

## Serial protocol

The Arduino firmware accepts newline-terminated commands:

- `L1:<text>` — Write to line 1 (max 16 chars)
- `L2:<text>` — Write to line 2 (max 16 chars)
- `CLR` — Clear display
- `BL:ON` / `BL:OFF` — Backlight control

## Files

| File | Role |
|---|---|
| `lcd-display.js` | Pi extension entry point (thin client) |
| `lcd-broker.js` | Broker daemon (owns serial port, aggregates state) |
| `firmware/lcd_display/lcd_display.ino` | Arduino firmware |
