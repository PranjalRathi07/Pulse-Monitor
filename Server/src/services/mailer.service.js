import nodemailer from "nodemailer";

const hasSmtpConfig =
  process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;

const transporter = hasSmtpConfig
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })
  : null;

function formatDuration(ms) {
  const totalSec = Math.max(1, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export async function sendDownAlert({
  to,
  monitorName,
  url,
  cause,
  startedAt,
}) {
  if (!transporter || !to) {
    console.warn(`[Mailer skipped] DOWN alert for ${monitorName} (${cause})`);
    return false;
  }

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: `[DOWN] ${monitorName} is unreachable`,
    text: [
      `Monitor: ${monitorName}`,
      `URL: ${url}`,
      `Status: DOWN`,
      `Cause: ${cause}`,
      `Started At: ${new Date(startedAt).toISOString()}`,
    ].join("\n"),
  });
  return true;
}

export async function sendRecoveryAlert({
  to,
  monitorName,
  url,
  startedAt,
  resolvedAt,
}) {
  if (!transporter || !to) {
    console.warn(`[Mailer skipped] Recovery alert for ${monitorName}`);
    return false;
  }

  const duration = formatDuration(
    new Date(resolvedAt).getTime() - new Date(startedAt).getTime(),
  );

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: `[UP] ${monitorName} has recovered`,
    text: [
      `Monitor: ${monitorName}`,
      `URL: ${url}`,
      `Status: UP`,
      `Total Downtime: ${duration}`,
      `Recovered At: ${new Date(resolvedAt).toISOString()}`,
    ].join("\n"),
  });
  return true;
}
