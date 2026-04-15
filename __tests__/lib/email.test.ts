/**
 * @jest-environment node
 */

const mockSendMail = jest.fn().mockResolvedValue({ messageId: 'test-id' });
const mockCreateTransport = jest.fn().mockReturnValue({
  sendMail: mockSendMail,
});

jest.mock('nodemailer', () => ({
  createTransport: mockCreateTransport,
}));

describe('email module', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
    // Set SMTP credentials for tests
    process.env.SMTP_USER = 'test@example.com';
    process.env.SMTP_PASS = 'test-password';
    process.env.SMTP_HOST = 'smtp.test.com';
    process.env.SMTP_PORT = '587';
    process.env.EMAIL_FROM = 'Nativo <noreply@nativo.eu>';
    process.env.NEXT_PUBLIC_SITE_URL = 'https://nativo.eu';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('sendEmail', () => {
    it('sends email with correct parameters', async () => {
      const { sendEmail } = require('@/lib/email');
      const result = await sendEmail({
        to: 'recipient@example.com',
        subject: 'Test Subject',
        html: '<p>Test body</p>',
      });

      expect(result.success).toBe(true);
      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'recipient@example.com',
          subject: 'Test Subject',
          html: '<p>Test body</p>',
        })
      );
    });

    it('includes from address from environment', async () => {
      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Body</p>',
      });

      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: expect.any(String),
        })
      );
    });

    it('includes text version generated from HTML', async () => {
      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Hello World</p>',
      });

      const callArgs = mockSendMail.mock.calls[0][0];
      expect(callArgs.text).toBeDefined();
      expect(callArgs.text).toContain('Hello World');
    });

    it('converts br tags to newlines in text version', async () => {
      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: 'Line 1<br>Line 2<br/>Line 3',
      });

      const callArgs = mockSendMail.mock.calls[0][0];
      expect(callArgs.text).toContain('Line 1\nLine 2\nLine 3');
    });

    it('converts closing p tags to double newlines in text', async () => {
      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Paragraph 1</p><p>Paragraph 2</p>',
      });

      const callArgs = mockSendMail.mock.calls[0][0];
      expect(callArgs.text).toContain('Paragraph 1\n\nParagraph 2');
    });

    it('strips all HTML tags in text version', async () => {
      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<div><strong>Bold</strong> and <em>italic</em></div>',
      });

      const callArgs = mockSendMail.mock.calls[0][0];
      expect(callArgs.text).not.toContain('<strong>');
      expect(callArgs.text).not.toContain('<em>');
      expect(callArgs.text).toContain('Bold');
      expect(callArgs.text).toContain('italic');
    });

    it('decodes HTML entities in text version', async () => {
      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>A &amp; B &lt; C &gt; D &nbsp; E</p>',
      });

      const callArgs = mockSendMail.mock.calls[0][0];
      expect(callArgs.text).toContain('A & B');
      expect(callArgs.text).toContain('< C');
      expect(callArgs.text).toContain('> D');
    });

    it('includes List-Unsubscribe header', async () => {
      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'user@example.com',
        subject: 'Newsletter',
        html: '<p>Content</p>',
      });

      const callArgs = mockSendMail.mock.calls[0][0];
      expect(callArgs.headers).toBeDefined();
      expect(callArgs.headers['List-Unsubscribe']).toContain('unsubscribe');
      expect(callArgs.headers['List-Unsubscribe']).toContain('user%40example.com');
    });

    it('includes Precedence: bulk header', async () => {
      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'user@example.com',
        subject: 'Test',
        html: '<p>Content</p>',
      });

      const callArgs = mockSendMail.mock.calls[0][0];
      expect(callArgs.headers['Precedence']).toBe('bulk');
    });

    it('returns error when SMTP not configured', async () => {
      jest.resetModules();
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;

      const { sendEmail } = require('@/lib/email');
      const result = await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Body</p>',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('SMTP not configured');
    });

    it('returns error when SMTP_USER is missing', async () => {
      jest.resetModules();
      delete process.env.SMTP_USER;
      process.env.SMTP_PASS = 'password';

      const { sendEmail } = require('@/lib/email');
      const result = await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Body</p>',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('handles sendMail errors gracefully', async () => {
      mockSendMail.mockRejectedValueOnce(new Error('Connection refused'));

      const { sendEmail } = require('@/lib/email');
      const result = await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Body</p>',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Connection refused');
    });

    it('creates transporter with correct SMTP configuration', async () => {
      jest.resetModules();
      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Body</p>',
      });

      expect(mockCreateTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          host: 'smtp.test.com',
          port: 587,
          auth: {
            user: 'test@example.com',
            pass: 'test-password',
          },
        })
      );
    });

    it('uses secure connection for port 465', async () => {
      jest.resetModules();
      process.env.SMTP_PORT = '465';

      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Body</p>',
      });

      expect(mockCreateTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          port: 465,
          secure: true,
        })
      );
    });

    it('does not use secure connection for port 587', async () => {
      jest.resetModules();
      process.env.SMTP_PORT = '587';

      const { sendEmail } = require('@/lib/email');
      await sendEmail({
        to: 'test@example.com',
        subject: 'Test',
        html: '<p>Body</p>',
      });

      expect(mockCreateTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          port: 587,
          secure: false,
        })
      );
    });
  });

  describe('sendNewMessageNotification', () => {
    it('sends notification with correct subject', async () => {
      const { sendNewMessageNotification } = require('@/lib/email');
      await sendNewMessageNotification({
        recipientEmail: 'user@example.com',
        senderName: 'John Doe',
        messagePreview: 'Hello there!',
        conversationId: 'conv-123',
      });

      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: expect.stringContaining('John Doe'),
        })
      );
    });

    it('includes conversation link in email body', async () => {
      const { sendNewMessageNotification } = require('@/lib/email');
      await sendNewMessageNotification({
        recipientEmail: 'user@example.com',
        senderName: 'John Doe',
        messagePreview: 'Hello!',
        conversationId: 'conv-456',
      });

      const callArgs = mockSendMail.mock.calls[0][0];
      expect(callArgs.html).toContain('/messages/conv-456');
    });

    it('hides message preview for privacy in email body', async () => {
      const { sendNewMessageNotification } = require('@/lib/email');
      await sendNewMessageNotification({
        recipientEmail: 'user@example.com',
        senderName: 'John Doe',
        messagePreview: 'This is the message content',
        conversationId: 'conv-789',
      });

      const callArgs = mockSendMail.mock.calls[0][0];
      // Message content is hidden for privacy - template shows a privacy notice instead
      expect(callArgs.html).not.toContain('This is the message content');
      expect(callArgs.html).toContain('conv-789');
    });
  });
});
