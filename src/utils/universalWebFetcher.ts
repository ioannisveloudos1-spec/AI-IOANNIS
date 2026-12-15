/**
 * Universal Client-Side & Hybrid Web Fetcher with Multi-Strategy CORS Proxies & APK Support
 * Supports ASP.NET PostBack pagination, query pagination, and site-wide internal link crawling.
 */

export interface StructuredScrapeItem {
  phrase: string;
  meaning?: string;
  jewish?: number;
  english?: number;
  simple?: number;
  urlValue?: number;
  sourceUrl?: string;
  sourceTitle?: string;
}

export interface CrawledPageData {
  url: string;
  title: string;
  pageNumber?: number;
  structuredItems: StructuredScrapeItem[];
  cleanedText: string;
  discoveredLinks: string[];
}

export type CrawlStrategyType = "auto" | "site" | "pagination" | "single";

export interface UniversalFetchResult {
  success: boolean;
  extractedText?: string;
  structuredItems?: StructuredScrapeItem[];
  pages?: CrawledPageData[];
  discoveredLinks?: string[];
  totalPagesDetected?: number;
  pagesFetched?: number;
  hasMorePages?: boolean;
  detectedCrawlStrategy?: "aspnet-postback" | "query-page" | "site-links" | "explicit-urls";
  isGematrix?: boolean;
  isArithmosofia?: boolean;
  engineUsed?: string;
  error?: string;
}

/**
 * Detects if the app is running inside an APK / Android WebView / Capacitor / Cordova / file:/// environment
 */
export function isApkOrMobileWebView(): boolean {
  if (typeof window === "undefined") return false;
  const isFileProto = window.location.protocol === "file:";
  const isLocalhostScheme = window.location.hostname === "localhost" && !window.location.port;
  const isCapacitor = !!(window as any).Capacitor;
  const isCordova = !!(window as any).cordova;
  const isAndroidWv = /Android.*(wv|\.0\.0\.0)/i.test(navigator.userAgent);
  return isFileProto || isLocalhostScheme || isCapacitor || isCordova || isAndroidWv;
}

function decodeHtmlEntitiesClient(str: string): string {
  if (!str) return "";
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&laquo;/gi, "«")
    .replace(/&raquo;/gi, "»")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return code > 0 && code < 0x10ffff ? String.fromCodePoint(code) : "";
    });
}

function normalizeHost(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, "");
}

/**
 * Parses Markdown tables or structured text from Jina AI Reader or plain text sources
 */
export function extractStructuredGematriaFromMarkdown(
  markdown: string,
  pageUrl = ""
): { items: StructuredScrapeItem[]; totalPages: number; discoveredLinks: string[] } {
  const items: StructuredScrapeItem[] = [];
  const seen = new Set<string>();
  const urlValMatch = pageUrl.match(/(?:value|word|query)=(\d+)/i);
  const urlValue = urlValMatch ? parseInt(urlValMatch[1], 10) : undefined;
  let totalPages = 1;

  const lines = markdown.split(/\r?\n/);
  for (const line of lines) {
    if (!line.includes("|")) continue;
    const cols = line
      .split("|")
      .map((c) => c.trim())
      .filter((c) => c.length > 0);

    if (cols.length >= 2) {
      const phrase = cols[0].replace(/\[([^\]]{1,300})\]\([^)]{1,1000}\)/g, "$1").trim();
      if (
        phrase.length >= 2 &&
        !/^(word|phrase|gematria|jewish|english|simple|search|results|---|:---|λέξη|φράση)/i.test(phrase)
      ) {
        const upper = phrase.toUpperCase();
        if (!seen.has(upper)) {
          seen.add(upper);
          const cleanCols = cols
            .slice(1)
            .map((c) => c.replace(/\[([^\]]{1,300})\]\([^)]{1,1000}\)/g, "$1").trim());
          const nums = cleanCols
            .map((c) => {
              const m = c.match(/\b(\d{1,9})\b/);
              return m ? parseInt(m[1], 10) : NaN;
            })
            .filter((n) => !isNaN(n));

          items.push({
            phrase,
            meaning: nums.length === 0 && cleanCols[0] ? cleanCols[0] : undefined,
            jewish: nums[0],
            english: nums[1] !== undefined ? nums[1] : nums[0],
            simple: nums[2],
            urlValue: !isNaN(urlValue as number) ? urlValue : undefined,
            sourceUrl: pageUrl || undefined,
          });
        }
      }
    }
  }

  // Also parse markdown links: [Phrase](...word=...)
  const linkRegex = /\[([^\]]{1,300})\]\([^)]{0,1000}?(?:word|query)=[^)]{1,500}\)/gi;
  let match;
  while ((match = linkRegex.exec(markdown)) !== null) {
    const rawPhrase = match[1].trim();
    if (rawPhrase.length >= 2) {
      const upper = rawPhrase.toUpperCase();
      if (!seen.has(upper)) {
        seen.add(upper);
        items.push({ phrase: rawPhrase, sourceUrl: pageUrl || undefined });
      }
    }
  }

  // Discover same-domain markdown links and ?page=N pagination
  const discoveredLinks: string[] = [];
  if (pageUrl) {
    try {
      const baseHost = normalizeHost(new URL(pageUrl).hostname);
      const seenLinks = new Set<string>();
      const allMdLinks = markdown.matchAll(/\[[^\]]{0,300}\]\((https?:\/\/[^\s)]{1,1000})(?:\s+"[^"]{0,300}")?\)/gi);
      for (const m of allMdLinks) {
        try {
          const u = new URL(m[1]);
          if (normalizeHost(u.hostname) === baseHost) {
            u.hash = "";
            const s = u.toString();
            if (!seenLinks.has(s)) {
              seenLinks.add(s);
              discoveredLinks.push(s);
            }
            const pParam = u.searchParams.get("page") || u.searchParams.get("p");
            if (pParam) {
              const pNum = parseInt(pParam, 10);
              if (!isNaN(pNum) && pNum > totalPages) totalPages = pNum;
            }
          }
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore
    }
  }

  return { items, totalPages, discoveredLinks };
}

/**
 * Parses HTML content (nested-table safe) to extract phrases, meanings, internal links, and clean text.
 */
export function extractStructuredGematriaFromHtml(
  html: string,
  targetUrl: string
): {
  title: string;
  structuredItems: StructuredScrapeItem[];
  totalPages: number;
  cleanedText: string;
  discoveredLinks: string[];
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch
    ? decodeHtmlEntitiesClient(titleMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
    : targetUrl;

  const structuredItems: StructuredScrapeItem[] = [];
  const seenPhrases = new Set<string>();
  let totalPages = 1;

  const urlValMatch = targetUrl.match(/(?:value|word|query)=(\d+)/i);
  const urlValue = urlValMatch ? parseInt(urlValMatch[1], 10) : undefined;
  const isArithmosofia = /arithmosofia\.com/i.test(targetUrl);

  // 1. Detect total pages from pagination links
  const pageMatch =
    html.match(/href="[^"]*page=(\d+)"/gi) ||
    html.match(/[?&]page=(\d+)/gi) ||
    html.match(/Page\$(\d+)/gi);
  if (pageMatch) {
    const pageNums = pageMatch
      .map((m) => {
        const numMatch = m.match(/(?:page=|Page\$)(\d+)/i);
        return numMatch ? parseInt(numMatch[1], 10) : 1;
      })
      .filter((n) => !isNaN(n) && n > 0);
    if (pageNums.length > 0) {
      totalPages = Math.max(...pageNums, 1);
    }
  }

  // 2. Innermost Table Row Parsing in linear O(N) time
  const trMatches: string[] = [];
  const htmlLower = html.toLowerCase();
  let scanPos = 0;
  while (trMatches.length < 5000) {
    const trStart = htmlLower.indexOf("<tr", scanPos);
    if (trStart === -1) break;
    const afterChar = htmlLower[trStart + 3];
    if (afterChar && !/[\s>]/.test(afterChar)) {
      scanPos = trStart + 3;
      continue;
    }
    const trClose = htmlLower.indexOf("</tr>", trStart + 3);
    if (trClose === -1) break;
    const nextTrOpen = htmlLower.indexOf("<tr", trStart + 3);
    if (nextTrOpen !== -1 && nextTrOpen < trClose) {
      scanPos = nextTrOpen;
      continue;
    }
    trMatches.push(html.slice(trStart, trClose + 5));
    scanPos = trClose + 5;
  }

  for (const tr of trMatches) {
    if (/<th[\s>]/i.test(tr)) continue;
    if (/__doPostBack\([^)]*'Page\$/i.test(tr)) continue;

    const tdMatches = tr.match(/<td\b[^>]*>[\s\S]*?<\/td>/gi);
    if (!tdMatches || tdMatches.length < 2) continue;

    const cellTexts = tdMatches.map((td) =>
      decodeHtmlEntitiesClient(td.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
    );

    const rawPhrase = cellTexts[0];
    if (
      !rawPhrase ||
      rawPhrase.length < 2 ||
      /^(word|phrase|gematria|jewish|english|simple|search|results|λέξη|φράση|περιγραφή)/i.test(rawPhrase) ||
      cellTexts.every((c) => /^(\d{1,4}|\.\.\.|next|prev)$/i.test(c))
    ) {
      continue;
    }

    const upper = rawPhrase.toUpperCase();
    if (seenPhrases.has(upper)) continue;

    const secondCol = cellTexts[1] || "";
    const secondColIsPureNumber = /^\d{1,9}$/.test(secondCol);

    if (isArithmosofia || (!secondColIsPureNumber && tdMatches.length >= 2)) {
      if (isArithmosofia && tdMatches.length < 3) continue;
      seenPhrases.add(upper);
      structuredItems.push({
        phrase: rawPhrase,
        meaning: secondCol || undefined,
        urlValue: !isNaN(urlValue as number) ? urlValue : undefined,
        sourceUrl: targetUrl,
        sourceTitle: title,
      });
    } else {
      const nums = cellTexts
        .slice(1)
        .map((c) => {
          const m = c.match(/\b(\d{1,9})\b/);
          return m ? parseInt(m[1], 10) : NaN;
        })
        .filter((n) => !isNaN(n));
      if (nums.length > 0) {
        seenPhrases.add(upper);
        structuredItems.push({
          phrase: rawPhrase,
          jewish: nums[0],
          english: nums[1] !== undefined ? nums[1] : nums[0],
          simple: nums[2],
          urlValue: !isNaN(urlValue as number) ? urlValue : undefined,
          sourceUrl: targetUrl,
          sourceTitle: title,
        });
      }
    }
  }

  // 3. Direct word links `<a href="...word=...">Phrase</a>`
  const wordLinkRegex = /<a[^>]*href=["'][^"']*(?:word|query)=([^"'&>]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let linkMatch;
  while ((linkMatch = wordLinkRegex.exec(html)) !== null) {
    const rawPhrase = decodeHtmlEntitiesClient(linkMatch[2].replace(/<[^>]+>/g, "").trim());
    if (rawPhrase && rawPhrase.length >= 2) {
      const upper = rawPhrase.toUpperCase();
      if (!seenPhrases.has(upper)) {
        seenPhrases.add(upper);
        structuredItems.push({ phrase: rawPhrase, sourceUrl: targetUrl, sourceTitle: title });
      }
    }
  }

  // 4. Same-domain internal links
  const discoveredLinksSet = new Set<string>();
  try {
    const baseParsed = new URL(targetUrl);
    const baseHost = normalizeHost(baseParsed.hostname);
    const hrefRegex = /<a[^>]+href=["']([^"'#]+)(?:#[^"']*)?["'][^>]*>/gi;
    let mHref;
    while ((mHref = hrefRegex.exec(html)) !== null) {
      const rawHref = decodeHtmlEntitiesClient(mHref[1].trim());
      if (!rawHref || /^(javascript:|mailto:|tel:|data:)/i.test(rawHref)) continue;
      try {
        const resolved = new URL(rawHref, targetUrl);
        if (resolved.protocol !== "http:" && resolved.protocol !== "https:") continue;
        if (normalizeHost(resolved.hostname) !== baseHost) continue;
        resolved.hash = "";
        const pathLower = resolved.pathname.toLowerCase();
        if (/\.(jpg|jpeg|png|gif|svg|webp|ico|css|js|pdf|zip|mp3|mp4|woff2?|ttf)$/.test(pathLower)) continue;
        if (/(userprofile\.aspx|login|logout|register|signin|signup)/i.test(resolved.toString())) continue;
        discoveredLinksSet.add(resolved.toString());
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }

  // 5. Extract cleaned text preserving sentence/block line breaks in O(N) linear time
  const stripTagClient = (src: string, tag: string, rep: string): string => {
    const openNeedle = `<${tag}`;
    const closeNeedle = `</${tag}>`;
    const lower = src.toLowerCase();
    let out = "";
    let pos = 0;
    while (pos < src.length) {
      const idx = lower.indexOf(openNeedle, pos);
      if (idx === -1) {
        out += src.slice(pos);
        break;
      }
      const nextChar = lower[idx + openNeedle.length];
      if (nextChar && !/[\s>]/.test(nextChar)) {
        out += src.slice(pos, idx + openNeedle.length);
        pos = idx + openNeedle.length;
        continue;
      }
      out += src.slice(pos, idx) + rep;
      const closeIdx = lower.indexOf(closeNeedle, idx + openNeedle.length);
      if (closeIdx === -1) break;
      pos = closeIdx + closeNeedle.length;
    }
    return out;
  };
  let strippedHtml = html.replace(/<!--[\s\S]*?-->/g, " ");
  strippedHtml = stripTagClient(strippedHtml, "script", "\n");
  strippedHtml = stripTagClient(strippedHtml, "style", "\n");
  strippedHtml = stripTagClient(strippedHtml, "noscript", "\n");

  const cleanedText = decodeHtmlEntitiesClient(
    strippedHtml
      .replace(/<(?:\/p|\/div|\/li|\/tr|\/td|\/th|\/h[1-6]|\/blockquote|\/section|\/article|br\s*\/?)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/[ \t\r]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

  return {
    title,
    structuredItems,
    totalPages,
    cleanedText,
    discoveredLinks: Array.from(discoveredLinksSet).slice(0, 250),
  };
}

/**
 * Fetches a single page using a tiered APK & Web multi-proxy strategy (used when Express backend is unavailable)
 */
async function fetchSinglePageResilient(
  pageUrl: string
): Promise<{ text: string; isMarkdown: boolean; engine: string } | null> {
  // Strategy 0: Capacitor / Cordova Native HTTP (Bypasses CORS completely in APK!)
  try {
    const capacitorObj = (window as any).Capacitor;
    if (capacitorObj && capacitorObj.Plugins && capacitorObj.Plugins.CapacitorHttp) {
      const resp = await capacitorObj.Plugins.CapacitorHttp.get({
        url: pageUrl,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
          Accept: "text/html,application/xhtml+xml,text/plain",
        },
      });
      if (resp && resp.data) {
        const text = typeof resp.data === "string" ? resp.data : JSON.stringify(resp.data);
        if (text.length > 100) {
          return { text, isMarkdown: false, engine: "Capacitor Native HTTP (APK Direct)" };
        }
      }
    }
  } catch {
    // continue
  }

  // Strategy 1: Jina AI Web Reader
  try {
    const jinaUrl = `https://r.jina.ai/${pageUrl}`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 8500);
    try {
      const res = await fetch(jinaUrl, {
        headers: {
          Accept: "text/plain",
          "X-Return-Format": "markdown",
        },
        signal: controller.signal,
      });
      if (res.ok) {
        const text = await res.text();
        if (text && text.length > 150 && !text.includes("403 Forbidden") && !text.includes("Cloudflare")) {
          return { text, isMarkdown: true, engine: "Jina AI Web Reader" };
        }
      }
    } finally {
      clearTimeout(t);
    }
  } catch {
    // next
  }

  // Strategy 2: AllOrigins RAW & GET APIs
  try {
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(pageUrl)}`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(proxyUrl, { signal: controller.signal });
      if (res.ok) {
        const text = await res.text();
        if (text && text.length > 200) {
          return { text, isMarkdown: false, engine: "AllOrigins Raw Proxy" };
        }
      }
    } finally {
      clearTimeout(t);
    }
  } catch {
    try {
      const proxyUrlJson = `https://api.allorigins.win/get?url=${encodeURIComponent(pageUrl)}`;
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(proxyUrlJson, { signal: controller.signal });
        if (res.ok) {
          const json = await res.json();
          if (json && json.contents && json.contents.length > 200) {
            return { text: json.contents, isMarkdown: false, engine: "AllOrigins JSON Proxy" };
          }
        }
      } finally {
        clearTimeout(t);
      }
    } catch {
      // next
    }
  }

  // Strategy 3: CodeTabs Proxy
  try {
    const proxyUrl = `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(pageUrl)}`;
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(proxyUrl, { signal: controller.signal });
      if (res.ok) {
        const text = await res.text();
        if (text && text.length > 200) {
          return { text, isMarkdown: false, engine: "CodeTabs Proxy" };
        }
      }
    } finally {
      clearTimeout(t);
    }
  } catch {
    // exhausted
  }

  return null;
}

/**
 * Universal Web Fetcher for Web & APK environments
 */
export async function fetchWebPageUniversal(
  targetUrl: string,
  startPage: number = 1,
  pagesCount: number = 1,
  options?: {
    urls?: string[];
    crawlMode?: CrawlStrategyType;
  }
): Promise<UniversalFetchResult> {
  const isGematrix = /gematrix\.org/i.test(targetUrl);
  const isArithmosofia = /arithmosofia\.com/i.test(targetUrl);

  // 1. Try Backend First (Express server /api/fetch-web-text)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55000);
    let backendRes: Response | null = null;
    try {
      backendRes = await fetch("/api/fetch-web-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: targetUrl,
          urls: options?.urls,
          pagesCount,
          startPage,
          crawlMode: options?.crawlMode || "auto",
        }),
        signal: controller.signal,
      }).catch(() => null);
    } finally {
      clearTimeout(timer);
    }

    if (backendRes) {
      const data = await backendRes.json().catch(() => null);
      if (backendRes.ok && data && data.success) {
        return {
          ...data,
          engineUsed: "Express Server Crawler",
        };
      }
      if (backendRes.status === 400 && data?.error) {
        return { success: false, error: data.error };
      }
      if (backendRes.status === 502 && data?.error) {
        return { success: false, error: data.error };
      }
    }
  } catch {
    // Backend unavailable (APK / Static SPA) - fall back to client-side proxies
  }

  // 2. Client-side Fallback (APK / Static build)
  const urlsToFetch: string[] =
    options?.urls && options.urls.length > 0
      ? options.urls.slice(0, 4)
      : (() => {
          const list: string[] = [];
          const cappedCount = Math.min(Math.max(pagesCount, 1), 4);
          for (let p = startPage; p < startPage + cappedCount; p++) {
            try {
              const pUrl = new URL(targetUrl);
              if (p > 1 || pUrl.searchParams.has("page")) {
                pUrl.searchParams.set("page", String(p));
              }
              list.push(pUrl.toString());
            } catch {
              list.push(targetUrl);
            }
          }
          return list;
        })();

  const pages: CrawledPageData[] = [];
  const allStructured: StructuredScrapeItem[] = [];
  const seenPhrases = new Set<string>();
  const discoveredLinksSet = new Set<string>();
  let detectedPages = 1;
  let fullCleanedText = "";
  const usedEngines = new Set<string>();

  for (const pageUrl of urlsToFetch) {
    const result = await fetchSinglePageResilient(pageUrl);
    if (!result) continue;
    usedEngines.add(result.engine);

    if (result.isMarkdown) {
      const parsedMd = extractStructuredGematriaFromMarkdown(result.text, pageUrl);
      if (parsedMd.totalPages > detectedPages) {
        detectedPages = parsedMd.totalPages;
      }
      parsedMd.items.forEach((it) => {
        const upper = it.phrase.toUpperCase();
        if (!seenPhrases.has(upper)) {
          seenPhrases.add(upper);
          allStructured.push(it);
        }
      });
      parsedMd.discoveredLinks.forEach((l) => discoveredLinksSet.add(l));
      const cleanMd = result.text.replace(/#|\*|`|\[|\]|\(|\)/g, " ");
      fullCleanedText += "\n" + cleanMd;
      pages.push({
        url: pageUrl,
        title: pageUrl,
        structuredItems: parsedMd.items,
        cleanedText: cleanMd,
        discoveredLinks: parsedMd.discoveredLinks,
      });
    } else {
      const parsed = extractStructuredGematriaFromHtml(result.text, pageUrl);
      if (parsed.totalPages > detectedPages) {
        detectedPages = parsed.totalPages;
      }
      parsed.structuredItems.forEach((it) => {
        const upper = it.phrase.toUpperCase();
        if (!seenPhrases.has(upper)) {
          seenPhrases.add(upper);
          allStructured.push(it);
        }
      });
      parsed.discoveredLinks.forEach((l) => discoveredLinksSet.add(l));
      fullCleanedText += "\n" + parsed.cleanedText;
      pages.push({
        url: pageUrl,
        title: parsed.title,
        structuredItems: parsed.structuredItems,
        cleanedText: parsed.cleanedText,
        discoveredLinks: parsed.discoveredLinks,
      });
    }
  }

  if (pages.length > 0) {
    return {
      success: true,
      totalPagesDetected: Math.max(detectedPages, discoveredLinksSet.size + 1),
      pagesFetched: pages.length,
      hasMorePages: startPage + pages.length - 1 < detectedPages || discoveredLinksSet.size > 0,
      detectedCrawlStrategy: isGematrix ? "query-page" : "site-links",
      isGematrix,
      isArithmosofia,
      engineUsed: Array.from(usedEngines).join(", "),
      discoveredLinks: Array.from(discoveredLinksSet),
      pages,
      structuredItems: allStructured,
      extractedText: fullCleanedText.trim(),
    };
  }

  return {
    success: false,
    error:
      "Δεν ήταν δυνατή η ανάγνωση του URL. Ελέγξτε τη διεύθυνση ή δοκιμάστε να επικολλήσετε το κείμενο στην καρτέλα «Μαζικό Κείμενο (Paste)».",
  };
}
