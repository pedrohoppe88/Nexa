const crypto = require("crypto");
const express = require("express");
const fs = require("fs");
const path = require("path");
const pino = require("pino");
const {
  default: makeWASocket,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} = require("@whiskeysockets/baileys");

function loadDotenvFile(dotenvPath) {
  if (!dotenvPath) return;
  let content = "";
  try {
    content = fs.readFileSync(dotenvPath, "utf8");
  } catch {
    return;
  }
  for (const rawLine of content.split(/\r?\n/)) {
    const line = String(rawLine || "").trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const value = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']/, "")
      .replace(/["']$/, "");
    if (!key) continue;
    if (process.env[key] == null) process.env[key] = value;
  }
}

loadDotenvFile(path.resolve(process.cwd(), ".env"));
loadDotenvFile(path.resolve(process.cwd(), "..", ".env"));

function digits(value) {
  return String(value || "").replace(/\D/g, "");
}

function hmacHex(secret, body) {
  return crypto.createHmac("sha256", String(secret)).update(body).digest("hex");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForAck(messageId, timeoutMs) {
  if (!sock || !messageId) return null;
  return await new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      try {
        sock.ev.off("messages.update", onUpdate);
      } catch {}
      resolve(null);
    }, Math.max(250, Number(timeoutMs || 0)));

    const onUpdate = (updates) => {
      if (done) return;
      const list = Array.isArray(updates) ? updates : [];
      for (const u of list) {
        const id = u?.key?.id;
        if (id && id === messageId) {
          const status = u?.update?.status;
          done = true;
          clearTimeout(timer);
          try {
            sock.ev.off("messages.update", onUpdate);
          } catch {}
          resolve(typeof status === "number" ? status : 1);
          return;
        }
      }
    };

    try {
      sock.ev.on("messages.update", onUpdate);
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

async function postJson(url, payload, secret) {
  const body = Buffer.from(JSON.stringify(payload));
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-nexa-signature": hmacHex(secret, body),
    },
    body,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data };
}

const logger = pino({ level: process.env.LOG_LEVEL || "info" });

const PORT = Number(process.env.WHATSAPP_PORT || "3001");
const SHARED_SECRET = String(process.env.WHATSAPP_SHARED_SECRET || "");
const DJANGO_INBOUND_URL = String(process.env.WHATSAPP_DJANGO_INBOUND_URL || "");
const AUTH_STATE_DIR = String(process.env.WHATSAPP_AUTH_STATE_DIR || "./auth_state");

if (!SHARED_SECRET) {
  logger.error("WHATSAPP_SHARED_SECRET is required");
  process.exit(1);
}
if (!DJANGO_INBOUND_URL) {
  logger.error("WHATSAPP_DJANGO_INBOUND_URL is required");
  process.exit(1);
}

let sock = null;
let lastQr = null;
let connectionState = "starting";

async function startSock() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_STATE_DIR);
  const { version } = await fetchLatestBaileysVersion();

  sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false,
    browser: ["Nexa", "Chrome", "1.0.0"],
    logger,
    generateHighQualityLinkPreview: false,
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      lastQr = qr;
      logger.info({ qr }, "whatsapp_qr");
    }
    if (connection) {
      connectionState = connection;
      logger.info({ connection }, "whatsapp_connection");
    }
    if (connection === "close") {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
      logger.warn({ statusCode, shouldReconnect }, "whatsapp_connection_closed");
      if (shouldReconnect) {
        startSock().catch((err) => logger.error({ err }, "whatsapp_reconnect_failed"));
      }
    }
  });

  sock.ev.on("messages.upsert", async (m) => {
    const messages = Array.isArray(m.messages) ? m.messages : [];
    for (const msg of messages) {
      if (!msg || !msg.message || msg.key?.fromMe) continue;
      const remoteJid = msg.key?.remoteJid || "";
      if (!remoteJid || remoteJid.endsWith("@g.us")) continue;

      const text =
        msg.message.conversation ||
        msg.message.extendedTextMessage?.text ||
        msg.message.imageMessage?.caption ||
        msg.message.videoMessage?.caption ||
        "";
      const trimmed = String(text || "").trim();
      if (!trimmed) continue;

      const fromDigits = digits(remoteJid.split("@")[0]);
      if (!fromDigits) continue;

      const payload = {
        from: fromDigits,
        text: trimmed,
        messageId: String(msg.key?.id || ""),
        timestamp: Number(msg.messageTimestamp || Date.now() / 1000),
      };

      try {
        const result = await postJson(DJANGO_INBOUND_URL, payload, SHARED_SECRET);
        const replyText = result?.data?.replyText;
        if (result.ok && replyText && sock) {
          await sock.sendMessage(remoteJid, { text: String(replyText) });
        }
      } catch (err) {
        logger.error({ err }, "inbound_forward_failed");
      }
    }
  });
}

const app = express();

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    logger.info(
      {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        latency: `${duration}ms`,
        agent: req.headers["user-agent"],
      },
      "api_access"
    );

    if (res.statusCode === 401 || res.statusCode === 403) {
      logger.warn(
        {
          type: "unauthorized_access",
          method: req.method,
          path: req.path,
          status: res.statusCode,
          ip: req.ip || req.connection.remoteAddress,
          agent: req.headers["user-agent"],
        },
        "security_alert"
      );
    }
  });
  next();
});

app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.get("/health", (_req, res) => {
  res.json({ ok: true, state: connectionState });
});

app.get("/qr", (_req, res) => {
  res.json({ qr: lastQr });
});

app.post("/send", async (req, res) => {
  const signature = String(req.headers["x-nexa-signature"] || "").trim();
  const rawBody = req.rawBody || Buffer.from("");
  const expected = hmacHex(SHARED_SECRET, rawBody);
  if (!signature || signature.length > 128 || signature !== expected) {
    return res.status(401).json({ error: "unauthorized" });
  }

  if (!sock || connectionState !== "open") {
    return res.status(503).json({ error: "not_connected" });
  }

  const toDigits = digits(req.body?.to);
  const text = String(req.body?.text || "").trim();
  if (!toDigits || toDigits.length < 8 || toDigits.length > 15) {
    return res.status(400).json({ error: "invalid_payload" });
  }
  if (!text || text.length > 2000) {
    return res.status(400).json({ error: "invalid_payload" });
  }

  const jid = `${toDigits}@s.whatsapp.net`;
  try {
    let exists = true;
    try {
      const check = await sock.onWhatsApp(jid);
      exists = Array.isArray(check) ? check[0]?.exists !== false : true;
    } catch {
      exists = true;
    }
    if (!exists) {
      return res.status(400).json({ error: "not_on_whatsapp" });
    }

    const result = await sock.sendMessage(jid, { text });
    const messageId = String(result?.key?.id || "");
    const ack = await waitForAck(messageId, 4000);
    const delivery = typeof ack === "number" && ack >= 2 ? "sent" : "queued";
    return res.json({ ok: true, delivery, messageId: messageId || null, ack });
  } catch (err) {
    logger.error({ err }, "send_failed");
    return res.status(502).json({ error: "send_failed" });
  }
});

startSock()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      logger.info({ port: PORT }, "whatsapp_service_listening");
    });
  })
  .catch((err) => {
    logger.error({ err }, "startup_failed");
    process.exit(1);
  });
