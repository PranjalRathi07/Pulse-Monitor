import { z } from "zod";

function isAllowedMonitorUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);

    if (!["http:", "https:"].includes(parsed.protocol)) return false;

    //Block private address
    if (process.env.NODE_ENV === "production") {
      const host = parsed.hostname.toLowerCase();
      if (
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "::1" ||
        host.startsWith("10.") ||
        host.startsWith("192.168.") ||
        host.startsWith("169.254.") ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
      ) {
        return false;
      }
    }
    return true;
  } catch (err) {
    return false;
  }
}

export const createMonitorSchema = z.object({
  name: z.string().trim().min(1, "Name is require").max(120),
  url: z
    .string()
    .trim()
    .refine(isAllowedMonitorUrl, "Must be valid http:// or https:// URL"),
  method: z.enum(["GET", "HEAD", "POST"]).default("GET"),
  interval_seconds: z.coerce.number().int().min(30).max(86400).default(60),
  timeout_ms: z.coerce.number().int().min(1000).max(30000).default(5000),
  expected_status: z.coerce.number().int().min(100).max(599).default(200),
  alert_emails: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email())
    .optional()
    .nullable(),
  is_active: z.boolean().default(true),
});

export const updateMonitorSchema = createMonitorSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });
