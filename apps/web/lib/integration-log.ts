type T = (key: string, vars?: Record<string, string | number>) => string;

// Integration activity rows are stored as English text by the backend, so known messages are matched here and shown in the active locale.
const EXACT: Record<string, string> = {
  "Credentials saved": "settings.integrations.log.credentialsSaved",
  "Enabled - run a connection test": "settings.integrations.log.enabled",
  Disabled: "settings.integrations.log.disabled",
  "Signed test event received": "settings.integrations.log.pingReceived",
  "A delivery was refused: signature did not match the saved secret": "settings.integrations.log.refusedSignature",
  "A delivery was refused: timestamp outside the 5 minute window": "settings.integrations.log.refusedTimestamp",
  "The connection test failed unexpectedly.": "errors.HUB_TEST_FAILED_UNEXPECTEDLY",
  "The saved credentials can no longer be read (the server key changed). Enter them again.": "errors.HUB_CREDENTIALS_UNREADABLE",
};

const PATTERNS: { re: RegExp; key: string; vars: string[] }[] = [
  { re: /^Order (.+) cancelled$/, key: "settings.integrations.log.orderCancelled", vars: ["order"] },
  {
    re: /^(.+) order (.+) -> #(.+?)( \(repeat delivery, ignored\))?$/,
    key: "settings.integrations.log.orderReceived",
    vars: ["provider", "order", "number", "repeat"],
  },
  {
    re: /^Platform cancelled (.+) but #(.+) is already accepted - cancel it manually if needed$/,
    key: "settings.integrations.log.cancelNeedsAttention",
    vars: ["order", "number"],
  },
  {
    re: /^Secret saved\. Waiting for the first signed delivery from (.+): send a test order or a "ping" event from the aggregator, and this turns Connected when it arrives\.$/,
    key: "errors.HUB_TEST_WAITING_FIRST_DELIVERY",
    vars: ["name"],
  },
];

export function localizeIntegrationLog(message: string, t: T): string {
  const exact = EXACT[message];
  if (exact) return t(exact);
  for (const { re, key, vars } of PATTERNS) {
    const m = re.exec(message);
    if (!m) continue;
    const out: Record<string, string> = {};
    vars.forEach((name, i) => {
      out[name] = name === "repeat" ? (m[i + 1] ? t("settings.integrations.log.repeatSuffix") : "") : m[i + 1];
    });
    return t(key, out);
  }
  return message;
}
