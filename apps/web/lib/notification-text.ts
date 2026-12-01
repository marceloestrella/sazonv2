import { DICTIONARIES } from "@/lib/i18n/dictionaries";
import { translate, type Locale } from "@/lib/i18n/context";

// Notifications are stored with English (or, for diner requests, Spanish) text and no
// structured params. To localize them without a schema change, each notification type has
// `notifications.<type>.title|body[.variant]` templates; the stored text is matched against
// the templates of every language, the `{param}` values are extracted, and the matching key
// is re-rendered in the viewer's locale. Unmatched text (e.g. free-form failure reasons)
// is shown as stored.

const SOURCE_LOCALES: Locale[] = ["en", "es"];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchTemplate(template: string, text: string): Record<string, string> | null {
  const names: string[] = [];
  const pattern = template
    .split(/\{(\w+)\}/)
    .map((part, i) => {
      if (i % 2 === 0) return escapeRegExp(part);
      names.push(part);
      return "(.+?)";
    })
    .join("");
  const match = new RegExp(`^${pattern}$`, "s").exec(text);
  if (!match) return null;
  return Object.fromEntries(names.map((name, i) => [name, match[i + 1]]));
}

function localizeValues(locale: Locale, params: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(params)) {
    const key = `notifications.values.${value.toLowerCase()}`;
    out[name] = Object.prototype.hasOwnProperty.call(DICTIONARIES.en, key) ? translate(locale, key) : value;
  }
  return out;
}

function localizeField(locale: Locale, type: string, field: "title" | "body", stored: string): string {
  const prefix = `notifications.${type}.${field}`;
  for (const key of Object.keys(DICTIONARIES.en)) {
    if (key !== prefix && !key.startsWith(`${prefix}.`)) continue;
    for (const source of SOURCE_LOCALES) {
      const template = DICTIONARIES[source][key];
      if (!template) continue;
      const params = matchTemplate(template, stored);
      if (params) return translate(locale, key, localizeValues(locale, params));
    }
  }
  return stored;
}

export function localizeNotification(
  locale: Locale,
  notification: { type: string; title: string; body: string },
): { title: string; body: string } {
  return {
    title: localizeField(locale, notification.type, "title", notification.title),
    body: localizeField(locale, notification.type, "body", notification.body),
  };
}
