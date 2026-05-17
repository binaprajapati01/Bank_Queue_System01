import nodemailer from "nodemailer";
import { env } from "../config/env.js";

let transporter;
let transporterPromise;
let configWarningShown = false;

function hasEmailConfig() {
  return Boolean(env.emailHost && env.emailPort && env.emailUser && env.emailPass && env.emailFrom);
}

async function getTransporter() {
  if (transporter) {
    return transporter;
  }

  if (!hasEmailConfig()) {
    if (!configWarningShown) {
      configWarningShown = true;
      console.warn("Email delivery is disabled because SMTP environment variables are missing.");
    }
    return null;
  }

  if (!transporterPromise) {
    transporterPromise = nodemailer
      .createTransport({
        host: env.emailHost,
        port: env.emailPort,
        secure: env.emailSecure,
        auth: {
          user: env.emailUser,
          pass: env.emailPass,
        },
      })
      .verify()
      .then(() => {
        transporter = nodemailer.createTransport({
          host: env.emailHost,
          port: env.emailPort,
          secure: env.emailSecure,
          auth: {
            user: env.emailUser,
            pass: env.emailPass,
          },
        });
        return transporter;
      })
      .catch((error) => {
        transporterPromise = null;
        throw error;
      });
  }

  return transporterPromise;
}

export async function sendEmail({ to, subject, text, html }) {
  if (!to) {
    return { delivered: false, skipped: true, reason: "missing-recipient" };
  }

  const mailer = await getTransporter();

  if (!mailer) {
    return { delivered: false, skipped: true, reason: "missing-config" };
  }

  const info = await mailer.sendMail({
    from: env.emailFrom,
    replyTo: env.emailReplyTo,
    to,
    subject,
    text,
    html,
  });

  return {
    delivered: true,
    messageId: info.messageId,
  };
}

export async function sendRegistrationEmail(user) {
  return sendEmail({
    to: user.email,
    subject: "Welcome to Queue Management System",
    text: `Hello ${user.name}, your account has been created successfully. You can now log in and manage your queue requests.`,
    html: `
      <p>Hello ${user.name},</p>
      <p>Your Queue Management System account has been created successfully.</p>
      <p>You can now log in to book tokens and receive queue updates.</p>
    `,
  });
}

export async function sendQueueEventEmail({ user, token, event, message, actor }) {
  if (!user?.email || !token?.tokenNumber) {
    return { delivered: false, skipped: true, reason: "missing-user-email-or-token" };
  }

  const subject =
    event === "NEXT"
      ? `🔔 Your Turn Has Arrived — Token ${token.tokenNumber}`
      : `Queue Update — Token ${token.tokenNumber}`;

  const actorText = actor?.name ? `Staff: ${actor.name}` : "";

    //mail in well format
    
  return sendEmail({ 
    to: user.email,
    subject,
    text: `Hello ${user.name}, your token ${token.tokenNumber} is now being served. Please proceed to the counter immediately.`,
    html: `   
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
</head>
<body style="margin:0; padding:0; background-color:#f4f6f9; font-family: Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f9; padding: 40px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:12px; overflow:hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08);">
          <tr>
            <td style="background: #1a73e8; padding: 36px 40px; text-align:center;">
              <h1 style="margin:0; color:#ffffff; font-size:24px;">Queue Management System</h1>
              <p style="margin:8px 0 0; color:#bbdefb; font-size:13px;">Bank Branch — Token Notification</p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#e8f5e9; padding: 14px 40px; text-align:center; border-bottom: 1px solid #c8e6c9;">
              <p style="margin:0; color:#2e7d32; font-size:15px; font-weight:bold;">It's your turn now!</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 36px 40px;">
              <p style="margin:0 0 16px; color:#333; font-size:15px;">Dear <strong>${user.name}</strong>,</p>
              <p style="margin:0 0 28px; color:#555; font-size:14px; line-height:1.6;">Your token is now being called. Please proceed to the counter <strong>immediately</strong> to avoid losing your turn.</p>
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4ff; border-radius:10px; border: 1px solid #d0d9f5; margin-bottom:24px;">
                <tr>
                  <td style="padding:28px; text-align:center;">
                    <p style="margin:0 0 8px; color:#888; font-size:12px; text-transform:uppercase; letter-spacing:1px;">Your Token Number</p>
                    <h1 style="margin:0; color:#1a73e8; font-size:52px; font-weight:bold; letter-spacing:4px;">${token.tokenNumber}</h1>
                  </td>
                </tr>
              </table>
              <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:8px; overflow:hidden; border: 1px solid #e0e0e0;">
                <tr style="background:#f9f9f9;">
                  <td style="padding:12px 20px; color:#888; font-size:13px; width:40%;">Service</td>
                  <td style="padding:12px 20px; color:#333; font-size:14px; font-weight:bold;">${token.service || token.serviceType || "—"}</td>
                </tr>
                <tr>
                  <td style="padding:12px 20px; color:#888; font-size:13px; border-top:1px solid #eee;">Counter</td>
                  <td style="padding:12px 20px; color:#333; font-size:14px; font-weight:bold; border-top:1px solid #eee;">${token.counterName || "—"}</td>
                </tr>
                <tr style="background:#f9f9f9;">
                  <td style="padding:12px 20px; color:#888; font-size:13px; border-top:1px solid #eee;">Status</td>
                  <td style="padding:12px 20px; border-top:1px solid #eee;">
                    <span style="background:#e8f5e9; color:#2e7d32; padding:4px 12px; border-radius:20px; font-size:13px; font-weight:bold;">Now Serving</span>
                  </td>
                </tr>
                ${actorText ? `
                <tr>
                  <td style="padding:12px 20px; color:#888; font-size:13px; border-top:1px solid #eee;">Staff</td>
                  <td style="padding:12px 20px; color:#333; font-size:14px; border-top:1px solid #eee;">${actorText}</td>
                </tr>` : ""}
              </table>
              <p style="margin:24px 0 0; color:#999; font-size:12px; text-align:center;">Please do not delay — your token may be skipped if you are not present.</p>
            </td>
          </tr>
          <tr>
            <td style="background:#f4f6f9; padding:20px 40px; text-align:center; border-top:1px solid #e0e0e0;">
              <p style="margin:0; color:#aaa; font-size:12px;">This is an automated message from Queue Management System.</p>
              <p style="margin:6px 0 0; color:#aaa; font-size:12px;">Please do not reply to this email.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `,

    
  });
 
}


