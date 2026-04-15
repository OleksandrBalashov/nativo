/**
 * Tests for the stripHtml utility used in blog/[slug].tsx
 * The function is inlined here since it's not exported from the screen.
 */

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

describe('stripHtml', () => {
  it('removes simple HTML tags', () => {
    expect(stripHtml('<p>Hello world</p>')).toBe('Hello world');
  });

  it('converts <br> to newline', () => {
    expect(stripHtml('Line 1<br>Line 2')).toBe('Line 1\nLine 2');
    expect(stripHtml('Line 1<br/>Line 2')).toBe('Line 1\nLine 2');
    expect(stripHtml('Line 1<BR />Line 2')).toBe('Line 1\nLine 2');
  });

  it('converts </p> to double newline', () => {
    const result = stripHtml('<p>Para 1</p><p>Para 2</p>');
    expect(result).toBe('Para 1\n\nPara 2');
  });

  it('converts </h1>-</h6> to double newline', () => {
    expect(stripHtml('<h1>Title</h1>Content')).toBe('Title\n\nContent');
    expect(stripHtml('<h3>Section</h3>Text')).toBe('Section\n\nText');
  });

  it('converts list items to bullet points', () => {
    const result = stripHtml('<ul><li>First</li><li>Second</li></ul>');
    expect(result).toContain('• First');
    expect(result).toContain('• Second');
  });

  it('decodes HTML entities', () => {
    expect(stripHtml('AT&amp;T')).toBe('AT&T');
    expect(stripHtml('&lt;code&gt;')).toBe('<code>');
    expect(stripHtml('He said &quot;hello&quot;')).toBe('He said "hello"');
    expect(stripHtml("It&#39;s fine")).toBe("It's fine");
    expect(stripHtml('non&nbsp;breaking')).toBe('non breaking');
  });

  it('collapses more than two consecutive newlines to two', () => {
    const result = stripHtml('<p>One</p><p>Two</p><p>Three</p>');
    expect(result).not.toContain('\n\n\n');
  });

  it('trims leading and trailing whitespace', () => {
    expect(stripHtml('  <p>Content</p>  ')).toBe('Content');
  });

  it('handles empty string', () => {
    expect(stripHtml('')).toBe('');
  });

  it('handles plain text without HTML', () => {
    expect(stripHtml('Just plain text')).toBe('Just plain text');
  });

  it('handles nested tags', () => {
    expect(stripHtml('<div><strong>Bold</strong> text</div>')).toBe('Bold text');
  });
});
