/**
 * Basic server-side HTML sanitizer for rendering user-controlled HTML content.
 * Strips dangerous tags/attributes while preserving safe formatting.
 */

const ALLOWED_TAGS = new Set([
  'p', 'br', 'b', 'i', 'em', 'strong', 'u', 's', 'del',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li',
  'a', 'img',
  'blockquote', 'pre', 'code',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'div', 'span', 'hr',
  'figure', 'figcaption',
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(['href', 'title', 'target', 'rel']),
  img: new Set(['src', 'alt', 'width', 'height', 'loading']),
  td: new Set(['colspan', 'rowspan']),
  th: new Set(['colspan', 'rowspan']),
};

/**
 * Remove script tags, event handlers, and dangerous protocols from HTML.
 * This is a basic sanitizer — for production, consider using a library like DOMPurify (client-side)
 * or sanitize-html (server-side).
 */
export function sanitizeHtml(html: string): string {
  if (!html) return '';

  return html
    // Remove script tags and their content
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // Remove style tags and their content
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    // Remove all on* event handlers (onclick, onerror, onload, etc.)
    .replace(/\s+on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Remove javascript: protocol in href/src
    .replace(/(href|src|action)\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi, '$1=""')
    // Remove data: protocol in src (except data:image for inline images)
    .replace(/src\s*=\s*(?:"data:(?!image\/)[^"]*"|'data:(?!image\/)[^']*')/gi, 'src=""')
    // Remove iframe, object, embed, form, input, textarea tags
    .replace(/<\/?(iframe|object|embed|form|input|textarea|button|select|meta|link|base)\b[^>]*>/gi, '')
    // Remove SVG (can contain scripts)
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, '')
    // Remove expression() in style attributes
    .replace(/style\s*=\s*"[^"]*expression\s*\([^)]*\)[^"]*"/gi, '')
    .replace(/style\s*=\s*'[^']*expression\s*\([^)]*\)[^']*'/gi, '');
}
