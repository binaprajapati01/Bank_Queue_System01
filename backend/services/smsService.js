import { Buffer } from "node:buffer";
import { env } from "../config/env.js";

const TURN_MESSAGE = "Your turn is now. Please proceed to counter.";
let configWarningShown = false;

function normalizeMobile(value = "") {
  const trimmed = String(value).trim();

  if (!trimmed) {
    return "";
  }

  const hasPlusPrefix = trimmed.startsWith("+");
  const digits = trimmed.replace(/[^\d]/g, "");

  if (!digits) {
    return "";
  }

  return hasPlusPrefix ? `+${digits}` : digits;
}

function hasTwilioConfig() {
  return Boolean(
    env.twilioAccountSid
      && env.twilioAuthToken
      && (env.twilioFromNumber || env.twilioMessagingServiceSid),
  );
}

function hasTextbeltConfig() {
  return Boolean(env.textbeltApiKey);
}

function resolveProvider() {
  if (!env.smsEnabled) {
    return "";
  }

  if (env.smsProvider) {
    return env.smsProvider;
  }

  if (hasTwilioConfig()) {
    return "twilio";
  }

  if (hasTextbeltConfig()) {
    return "textbelt";
  }

  return "";
}

function warnMissingConfig(message) {
  if (configWarningShown) {
    return;
  }

  configWarningShown = true;
  console.warn(message);
}

async function sendWithTwilio({ to, body }) {
  const payload = new URLSearchParams({
    To: to,
    Body: body,
  });

  if (env.twilioMessagingServiceSid) {
    payload.set("MessagingServiceSid", env.twilioMessagingServiceSid);
  } else {
    payload.set("From", env.twilioFromNumber);
  }

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: payload.toString(),
    },
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || `Twilio SMS failed with status ${response.status}`);
  }

  return {
    delivered: true,
    provider: "twilio",
    sid: data.sid || null,
    status: data.status || "queued",
  };
}

async function sendWithTextbelt({ to, body }) {
  const response = await fetch(env.textbeltApiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      phone: to,
      message: body,
      key: env.textbeltApiKey,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new Error(data.error || `Textbelt SMS failed with status ${response.status}`);
  }

  return {
    delivered: true,
    provider: "textbelt",
    textId: data.textId || null,
    quotaRemaining: data.quotaRemaining ?? null,
  };
}

export async function sendSms({ to, body }) {
  const normalizedBody = String(body || "").trim();
  const normalizedMobile = normalizeMobile(to);

  if (!normalizedBody) {
    return { delivered: false, skipped: true, reason: "missing-body" };
  }

  if (!normalizedMobile) {
    return { delivered: false, skipped: true, reason: "missing-recipient" };
  }

  const provider = resolveProvider();

  if (!provider) {
    warnMissingConfig("SMS delivery is disabled because no SMS provider is configured.");
    return { delivered: false, skipped: true, reason: "missing-config" };
  }

  if (provider === "twilio") {
    if (!hasTwilioConfig()) {
      warnMissingConfig("SMS delivery is disabled because Twilio environment variables are incomplete.");
      return { delivered: false, skipped: true, reason: "missing-config", provider };
    }

    return sendWithTwilio({ to: normalizedMobile, body: normalizedBody });
  }

  if (provider === "textbelt") {
    if (!hasTextbeltConfig()) {
      warnMissingConfig("SMS delivery is disabled because Textbelt environment variables are incomplete.");
      return { delivered: false, skipped: true, reason: "missing-config", provider };
    }

    return sendWithTextbelt({ to: normalizedMobile, body: normalizedBody });
  }

  warnMissingConfig(`SMS delivery is disabled because SMS_PROVIDER="${provider}" is not supported.`);
  return { delivered: false, skipped: true, reason: "unsupported-provider", provider };
}

export async function sendQueueTurnSms(token) {
  return sendSms({
    to: token?.mobile,
    body: TURN_MESSAGE,
  });
}
