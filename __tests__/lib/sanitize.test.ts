import { sanitizeHtml } from '@/lib/sanitize-html';

describe('sanitizeHtml', () => {
  describe('basic behavior', () => {
    it('returns empty string for empty input', () => {
      expect(sanitizeHtml('')).toBe('');
    });

    it('returns empty string for null/undefined input', () => {
      expect(sanitizeHtml(null as any)).toBe('');
      expect(sanitizeHtml(undefined as any)).toBe('');
    });

    it('preserves plain text without HTML', () => {
      expect(sanitizeHtml('Hello world')).toBe('Hello world');
    });
  });

  describe('script tag removal', () => {
    it('removes script tags and their content', () => {
      const input = '<p>Hello</p><script>alert("xss")</script><p>World</p>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('<script');
      expect(result).not.toContain('alert');
      expect(result).toContain('<p>Hello</p>');
      expect(result).toContain('<p>World</p>');
    });

    it('removes script tags with attributes', () => {
      const input = '<script type="text/javascript" src="evil.js"></script>';
      expect(sanitizeHtml(input)).not.toContain('<script');
    });

    it('removes script tags case-insensitively', () => {
      const input = '<SCRIPT>alert("xss")</SCRIPT>';
      expect(sanitizeHtml(input)).not.toContain('alert');
    });
  });

  describe('style tag removal', () => {
    it('removes style tags and their content', () => {
      const input = '<style>body { display: none; }</style><p>Content</p>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('<style');
      expect(result).not.toContain('display: none');
      expect(result).toContain('<p>Content</p>');
    });

    it('removes style tags case-insensitively', () => {
      const input = '<STYLE>body { color: red; }</STYLE>';
      expect(sanitizeHtml(input)).not.toContain('color: red');
    });
  });

  describe('event handler removal', () => {
    it('removes onclick handlers', () => {
      const input = '<div onclick="alert(1)">Click me</div>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('onclick');
      expect(result).not.toContain('alert');
      expect(result).toContain('Click me');
    });

    it('removes onerror handlers', () => {
      const input = '<img src="x" onerror="alert(1)">';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('onerror');
    });

    it('removes onload handlers', () => {
      const input = '<body onload="malicious()">';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('onload');
      expect(result).not.toContain('malicious');
    });

    it('removes onmouseover handlers', () => {
      const input = '<a onmouseover="steal()">Link</a>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('onmouseover');
    });
  });

  describe('javascript: URL blocking', () => {
    it('removes javascript: protocol from href', () => {
      const input = '<a href="javascript:alert(1)">Click</a>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('javascript:');
      expect(result).toContain('href=""');
    });

    it('removes javascript: protocol from src', () => {
      const input = '<img src="javascript:alert(1)">';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('javascript:');
    });

    it('handles javascript: with single quotes', () => {
      const input = "<a href='javascript:void(0)'>Click</a>";
      const result = sanitizeHtml(input);
      expect(result).not.toContain('javascript:');
    });
  });

  describe('safe tag preservation', () => {
    it('preserves paragraph tags', () => {
      const input = '<p>Hello world</p>';
      expect(sanitizeHtml(input)).toBe('<p>Hello world</p>');
    });

    it('preserves bold and italic tags', () => {
      const input = '<b>Bold</b> and <i>Italic</i>';
      expect(sanitizeHtml(input)).toBe('<b>Bold</b> and <i>Italic</i>');
    });

    it('preserves anchor tags', () => {
      const input = '<a href="https://example.com">Link</a>';
      expect(sanitizeHtml(input)).toBe('<a href="https://example.com">Link</a>');
    });

    it('preserves img tags with safe src', () => {
      const input = '<img src="https://example.com/photo.jpg" alt="Photo">';
      expect(sanitizeHtml(input)).toBe('<img src="https://example.com/photo.jpg" alt="Photo">');
    });

    it('preserves heading tags', () => {
      const input = '<h1>Title</h1><h2>Subtitle</h2>';
      expect(sanitizeHtml(input)).toBe('<h1>Title</h1><h2>Subtitle</h2>');
    });

    it('preserves list tags', () => {
      const input = '<ul><li>Item 1</li><li>Item 2</li></ul>';
      expect(sanitizeHtml(input)).toBe('<ul><li>Item 1</li><li>Item 2</li></ul>');
    });
  });

  describe('form element removal', () => {
    it('removes form tags', () => {
      const input = '<form action="/steal"><input type="text"><button>Submit</button></form>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('<form');
      expect(result).not.toContain('<input');
      expect(result).not.toContain('<button');
    });

    it('removes textarea tags', () => {
      const input = '<textarea>Content</textarea>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('<textarea');
    });

    it('removes select tags', () => {
      const input = '<select><option>Choice</option></select>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('<select');
    });
  });

  describe('SVG removal', () => {
    it('removes SVG elements and their content', () => {
      const input = '<svg onload="alert(1)"><circle r="50"/></svg><p>Safe</p>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('<svg');
      expect(result).not.toContain('circle');
      expect(result).toContain('<p>Safe</p>');
    });
  });

  describe('iframe/embed/object removal', () => {
    it('removes iframe tags', () => {
      const input = '<iframe src="https://evil.com"></iframe>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('<iframe');
    });

    it('removes object tags', () => {
      const input = '<object data="exploit.swf"></object>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('<object');
    });

    it('removes embed tags', () => {
      const input = '<embed src="exploit.swf">';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('<embed');
    });
  });

  describe('expression() removal in styles', () => {
    it('removes expression() in style attributes', () => {
      const input = '<div style="width: expression(alert(1))">Content</div>';
      const result = sanitizeHtml(input);
      expect(result).not.toContain('expression');
    });
  });

  describe('data: URL handling', () => {
    it('removes non-image data: URLs in src', () => {
      const input = '<img src="data:text/html,<script>alert(1)</script>">';
      const result = sanitizeHtml(input);
      expect(result).toContain('src=""');
    });

    it('preserves data:image URLs', () => {
      const input = '<img src="data:image/png;base64,abc123">';
      const result = sanitizeHtml(input);
      expect(result).toContain('data:image/png');
    });
  });
});
