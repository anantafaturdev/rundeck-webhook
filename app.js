require("dotenv").config();
const express = require("express");
const fs = require("fs");
const path = require("path");
const nodemailer = require("nodemailer");

const app = express();
const PORT = process.env.PORT || 3005;

const logFile = path.join(__dirname, "logs", "access.log");

fs.mkdirSync(path.dirname(logFile), { recursive: true });

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: true,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

function formatHHMMGMT7(date = new Date()) {
  const gmt7 = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return `${String(gmt7.getHours()).padStart(2, "0")}.${String(
    gmt7.getMinutes()
  ).padStart(2, "0")} GMT+7`;
}

async function logAndEmail(type, message) {
  const now = new Date();
  const timestamp = now.toISOString();

  fs.appendFileSync(logFile, `[${timestamp}] ${type}: ${message}\n`);

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: process.env.SMTP_TO,
    subject: `[Rundeck] ${type} - ${formatHHMMGMT7(now)}`,
    text: `${message}\nTimestamp: ${timestamp}`,
  });
}

app.post("/webhook/rundeck/healthcheck", async (_, res) => {
  await logAndEmail("HEALTHCHECK HEALTHY", "Rundeck reported healthy status.");
  res.json({ ok: true });
});

app.post("/webhook/rundeck/failed/:code", async (req, res) => {
  const { code } = req.params;
  await logAndEmail(
    `JOB FAILED - ${code}`,
    `Failure webhook for code: ${code}`
  );
  res.json({ ok: true });
});

app.post("/webhook/rundeck/success/:code?", async (req, res) => {
  const code = req.params.code || "NO-CODE";
  await logAndEmail(
    `JOB SUCCESS - ${code}`,
    `Success webhook for code: ${code}`
  );
  res.json({ ok: true });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
