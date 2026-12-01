const TOKEN = /^[a-f\d]{32}$/i

export function parseTableQr(value: string): string | null {
  const text = value.trim()
  if (TOKEN.test(text)) return text
  try {
    const url = new URL(text)
    const match = url.pathname.match(/(?:\/mesa)?\/t\/([a-f\d]{32})\/?$/i)
    return match?.[1] ?? null
  } catch {
    return null
  }
}
