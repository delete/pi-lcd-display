import { SerialPort } from "serialport";

const SERIAL_PATH = "/dev/cu.usbmodem1101";
const BAUD_RATE = 9600;

let port = null;
let turnStart = null;
let toolCount = 0;

function padOrTruncate(text, len = 16) {
  const s = String(text);
  return s.length > len ? s.slice(0, len) : s.padEnd(len);
}

function sendLine(row, text) {
  if (!port?.isOpen) return;
  const prefix = row === 0 ? "L1:" : "L2:";
  port.write(`${prefix}${padOrTruncate(text)}\n`);
}

function sendBoth(line1, line2) {
  sendLine(0, line1);
  sendLine(1, line2);
}

function formatDuration(ms) {
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${min}m${rem}s`;
}


function openSerial() {
  return new Promise((resolve) => {
    try {
      port = new SerialPort({ path: SERIAL_PATH, baudRate: BAUD_RATE });
      port.on("open", () => {
        setTimeout(() => resolve(true), 2000);
      });
      port.on("error", (err) => {
        console.error(`[lcd-display] Serial error: ${err.message}`);
        port = null;
        resolve(false);
      });
    } catch (err) {
      console.error(`[lcd-display] Failed to open serial: ${err.message}`);
      port = null;
      resolve(false);
    }
  });
}

export default function lcdDisplayExtension(pi) {
  pi.on("session_start", async () => {
    const ok = await openSerial();
    if (ok) {
      sendBoth("Pi: Ready", "");
    }
  });

  pi.on("before_agent_start", () => {
    turnStart = Date.now();
    toolCount = 0;
    sendBoth("Pi: Working...", "");
  });

  pi.on("tool_call", (event) => {
    const name = String(event?.toolName ?? "?");
    sendLine(1, `Tool: ${name}`);
  });

  pi.on("tool_result", (event) => {
    const name = String(event?.toolName ?? event?.tool_name ?? "?");
    const failed = Boolean(event?.error || event?.isError);
    const suffix = failed ? " X" : " ok";
    sendLine(1, `Tool: ${name}${suffix}`);
    toolCount++;
  });

  pi.on("turn_end", () => {
    const elapsed = turnStart ? formatDuration(Date.now() - turnStart) : "0s";
    const tools = toolCount > 0 ? `${toolCount} tool${toolCount > 1 ? "s" : ""}` : "";
    sendBoth("Pi: Done", tools ? `${elapsed} | ${tools}` : elapsed);
    turnStart = null;
  });

  pi.on("session_shutdown", () => {
    sendBoth("Pi: Offline", "");
    if (port?.isOpen) {
      const p = port;
      port = null;
      setTimeout(() => {
        if (p.isOpen) p.close();
      }, 500);
    }
  });

  pi.registerCommand("lcd", {
    description: "Send custom text to the LCD display. Usage: /lcd <line1> | <line2>",
    handler: async (args) => {
      const text = String(args ?? "").trim();
      if (!text) return { text: "Usage: /lcd <line1> | <line2>" };
      const parts = text.split("|").map((s) => s.trim());
      sendLine(0, parts[0] || "");
      if (parts[1]) sendLine(1, parts[1]);
      return { text: `LCD updated: "${parts[0]}" / "${parts[1] || ""}"` };
    },
  });

  pi.registerCommand("lcd-test", {
    description: "Test the LCD connection",
    handler: async () => {
      if (!port?.isOpen) {
        const ok = await openSerial();
        if (!ok) return { text: "LCD: Serial port not available" };
      }
      sendBoth("LCD Test OK", "16 chars per row");
      return { text: "Test pattern sent to LCD" };
    },
  });
}
