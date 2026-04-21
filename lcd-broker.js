import net from "net";
import fs from "fs";
import { SerialPort } from "serialport";

const SOCKET_PATH = "/tmp/pi-lcd.sock";
const SERIAL_PATH = "/dev/cu.usbmodem1101";
const BAUD_RATE = 9600;
const GRACE_MS = 5000;

let port = null;
let graceTimer = null;
let nextId = 0;
const sessions = new Map();

function padOrTruncate(text, len = 16) {
  const s = String(text);
  return s.length > len ? s.slice(0, len) : s.padEnd(len);
}

function sendLine(row, text) {
  if (!port?.isOpen) return;
  port.write(`${row === 0 ? "L1" : "L2"}:${padOrTruncate(text)}\n`);
}

function sendBoth(l1, l2) {
  sendLine(0, l1);
  sendLine(1, l2);
}

function sendBacklight(on) {
  if (!port?.isOpen) return;
  port.write(`BL:${on ? "ON" : "OFF"}\n`);
}

function render() {
  const states = Array.from(sessions.values());
  const total = states.length;
  if (total === 0) return;

  const working = states.filter((s) => s === "working").length;
  const done = total - working;

  let line1;
  if (working === 0) line1 = "all done";
  else if (done === 0) line1 = `${working} work`;
  else line1 = `${working} work | ${done} done`;

  sendBoth(line1, `Pi: ${total} session${total > 1 ? "s" : ""}`);
}

function openSerial() {
  return new Promise((resolve) => {
    try {
      port = new SerialPort({ path: SERIAL_PATH, baudRate: BAUD_RATE });
      port.on("open", () => setTimeout(() => resolve(true), 2000));
      port.on("error", (err) => {
        console.error(`[lcd-broker] Serial error: ${err.message}`);
        port = null;
        resolve(false);
      });
    } catch (err) {
      console.error(`[lcd-broker] Failed to open serial: ${err.message}`);
      port = null;
      resolve(false);
    }
  });
}

function shutdown() {
  sendBacklight(false);
  const p = port;
  port = null;
  server.close();
  try {
    fs.unlinkSync(SOCKET_PATH);
  } catch {}
  setTimeout(() => {
    if (p?.isOpen) p.close();
    setTimeout(() => process.exit(0), 100);
  }, 500);
}

function startGrace() {
  if (graceTimer) return;
  graceTimer = setTimeout(shutdown, GRACE_MS);
}

function cancelGrace() {
  if (!graceTimer) return;
  clearTimeout(graceTimer);
  graceTimer = null;
}

try {
  fs.unlinkSync(SOCKET_PATH);
} catch {}

const server = net.createServer((conn) => {
  cancelGrace();
  const wasEmpty = sessions.size === 0;
  const id = nextId++;
  sessions.set(id, "ready");
  if (wasEmpty) sendBacklight(true);
  render();

  let buffer = "";

  conn.on("data", (chunk) => {
    buffer += chunk.toString();
    let idx;
    while ((idx = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 1);
      try {
        const msg = JSON.parse(line);
        if (msg.type === "state") {
          sessions.set(id, msg.value);
          render();
        }
      } catch {}
    }
  });

  conn.on("error", () => {});

  conn.on("close", () => {
    sessions.delete(id);
    if (sessions.size === 0) {
      sendBacklight(false);
      startGrace();
    }
    render();
  });
});

await openSerial();
sendBacklight(false);

server.listen(SOCKET_PATH, () => {
  console.log(`[lcd-broker] Listening on ${SOCKET_PATH}`);
});

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
