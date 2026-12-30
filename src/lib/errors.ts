/** Error text that is safe to store and log: no credentials, bounded length. */
export function redact(error: unknown): string {
  let message = error instanceof Error ? error.message : String(error);
  message = message.replace(/(mongodb(?:\+srv)?:\/\/)[^@\s]+@/gi, "$1***@").replace(/Bearer\s+\S+/gi, "Bearer ***");
  for (const secret of [process.env.CRON_SECRET, process.env.MONGODB_URI]) {
    if (secret && secret.length >= 8) message = message.replaceAll(secret, "***");
  }
  return message.slice(0, 500);
}
