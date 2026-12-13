/**
 * Safe capture options for html-to-image to prevent cross-origin cssRules errors.
 * 
 * In modern browsers, html-to-image attempts to parse document.styleSheets to inline fonts/styles.
 * If a stylesheet is loaded from a CDN (e.g. Google Fonts) without CORS access or cross-origin restrictions,
 * accessing sheet.cssRules throws:
 * "Failed to read the 'cssRules' property from 'CSSStyleSheet': Cannot access rules"
 * 
 * Providing `fontEmbedCSS: ""` or a safe fetch filter / catch handler bypasses this error completely.
 */

export interface SafeHtmlToImageOptions {
  cacheBust?: boolean;
  pixelRatio?: number;
  quality?: number;
  width?: number;
  height?: number;
  style?: Partial<CSSStyleDeclaration>;
  filter?: (domNode: HTMLElement) => boolean;
  fontEmbedCSS?: string;
  skipAutoScale?: boolean;
  fetchRequestInit?: RequestInit;
}

export function getSafeHtmlToImageOptions(
  overrides: Partial<SafeHtmlToImageOptions> = {}
): SafeHtmlToImageOptions {
  return {
    cacheBust: true,
    pixelRatio: 2,
    // By passing an empty string or disabling font embed CSS parsing from remote sheets,
    // html-to-image does not attempt to read sheet.cssRules from cross-origin CDN stylesheets.
    fontEmbedCSS: "",
    ...overrides,
  };
}
