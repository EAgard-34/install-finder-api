import { TEXT_REGEX } from "../../validation/rules";

const unescape = (v: string) =>
  v.replace(/&#x([0-9a-f]{1,6});/gi, (_, n) => safe(parseInt(n, 16))).replace(/&#(\d{1,7});/g, (_, n) => safe(Number(n)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;|&gt;/g, " ").replace(/&amp;/g, "&");
const safe = (n: number) => (n > 31 && n <= 0x10ffff && n !== 60 && n !== 62 ? String.fromCodePoint(n) : " ");

/** What an invite page calls its group, or null */
export function nameInPage(html: string): string | null {
  const tag = html.match(/<meta[^>]+property=["']og:title["'][^>]*>/i)?.[0];
  const raw = tag?.match(/content="([^"]*)"/i)?.[1] ?? tag?.match(/content='([^']*)'/i)?.[1];
  const name = [...unescape(raw ?? "").replace(/\s+/g, " ").trim()].slice(0, 60).join("").trim();
  return name.length >= 2 && TEXT_REGEX.test(name) && !/^whatsapp( group invite)?$/i.test(name) ? name : null;
}

/** The link has already been checked to be a WhatsApp invite */
export async function groupName(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; BDMTool)", "Accept-Language": "en" }, redirect: "error", signal: AbortSignal.timeout(8000) });
    return res.ok ? nameInPage((await res.text()).slice(0, 300_000)) : null;
  } catch {
    return null; // the person can type the name
  }
}
