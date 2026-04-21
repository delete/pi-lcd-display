import net from "net";
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import path from "path";

const SOCKET_PATH = "/tmp/pi-lcd.sock";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BROKER_PATH = path.join(__dirname, "lcd-broker.js");

const SOCK_KEY = Symbol.for("pi-lcd-display-sock");

function getSock() {
  return globalThis[SOCK_KEY] || null;
}

function setSock(s) {
  globalThis[SOCK_KEY] = s;
}

function send(msg) {
  const s = getSock();
  if (!s || s.destroyed) return;
  s.write(JSON.stringify(msg) + "\n");
}

function closeExisting() {
  const s = getSock();
  if (s && !s.destroyed) s.end();
  setSock(null);
}

function tryConnect() {
  return new Promise((resolve) => {
    const s = net.createConnection(SOCKET_PATH);
    s.on("error", () => {
      setSock(null);
      resolve(false);
    });
    s.on("connect", () => {
      setSock(s);
      resolve(true);
    });
  });
}

function spawnBroker() {
  const child = spawn(process.execPath, [BROKER_PATH], {
    detached: true,
    stdio: "ignore",
  });
  child.unref();
}

async function ensureConnected() {
  closeExisting();
  if (await tryConnect()) return;
  spawnBroker();
  await new Promise((r) => setTimeout(r, 3000));
  await tryConnect();
}

export default function lcdDisplayExtension(pi) {
  pi.on("session_start", () => ensureConnected());

  pi.on("before_agent_start", () => {
    send({ type: "state", value: "working" });
  });

  pi.on("turn_end", () => {
    send({ type: "state", value: "done" });
  });

  pi.on("session_shutdown", () => {
    closeExisting();
  });
}
