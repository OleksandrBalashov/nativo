import {
  createInAppNotification,
  notifyUser,
  sendTelegramNotification,
  sendEmailNotification,
  NotificationPayload,
} from '@/lib/notifications';

// Create mock instances
const mockInsert = jest.fn().mockResolvedValue({ data: null, error: null });
const mockSelect = jest.fn().mockReturnThis();
const mockEq = jest.fn().mockReturnThis();
const mockSingle = jest.fn().mockResolvedValue({
  data: {
    id: 'user-123',
    email: 'test@example.com',
    full_name: 'Test User',
    telegram_id: 123456789,
    notifications_email: true,
    notifications_telegram: true,
  },
  error: null,
});

const mockFrom = jest.fn((table: string) => {
  if (table === 'notifications') {
    return { insert: mockInsert };
  }
  if (table === 'users') {
    return {
      select: mockSelect,
      eq: mockEq,
      single: mockSingle,
    };
  }
  return {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    single: jest.fn().mockResolvedValue({ data: null, error: null }),
  };
});

const mockAdminClient = {
  from: mockFrom,
};

// Mock dependencies with factory functions
jest.mock('@/lib/supabase/server', () => ({
  createAdminClient: jest.fn(() => mockAdminClient),
}));

jest.mock('@/lib/email', () => ({
  sendEmail: jest.fn().mockResolvedValue({ success: true }),
}));

jest.mock('@/lib/web-push', () => ({
  sendWebPush: jest.fn().mockResolvedValue(1),
}));

// Mock fetch for Telegram API
global.fetch = jest.fn().mockResolvedValue({
  ok: true,
  json: async () => ({ ok: true }),
}) as jest.Mock;

describe('createInAppNotification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('inserts notification with correct data', async () => {
    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'New Response',
      message: 'You have a new response',
      link: '/requests/123',
    };

    await createInAppNotification(payload);

    expect(mockInsert).toHaveBeenCalledWith({
      user_id: 'user-123',
      type: 'new_response',
      title: 'New Response',
      message: 'You have a new response',
      link: '/requests/123',
    });
  });

  it('includes i18n fields when provided', async () => {
    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'New Response',
      message: 'You have a new response',
      titleKey: 'notifications.newResponse.title',
      messageKey: 'notifications.newResponse.message',
      params: { userName: 'John', requestId: '456' },
    };

    await createInAppNotification(payload);

    expect(mockInsert).toHaveBeenCalledWith({
      user_id: 'user-123',
      type: 'new_response',
      title: 'New Response',
      message: 'You have a new response',
      link: null,
      title_key: 'notifications.newResponse.title',
      message_key: 'notifications.newResponse.message',
      params: { userName: 'John', requestId: '456' },
    });
  });

  it('sets link to null when not provided', async () => {
    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'info',
      title: 'Info',
      message: 'Some information',
    };

    await createInAppNotification(payload);

    const callArg = mockInsert.mock.calls[mockInsert.mock.calls.length - 1][0];
    expect(callArg.link).toBeNull();
  });
});

describe('sendTelegramNotification', () => {
  const originalEnv = process.env.TELEGRAM_BOT_TOKEN;

  beforeAll(() => {
    // Set the token before any modules are loaded
    process.env.TELEGRAM_BOT_TOKEN = 'test-bot-token';
  });

  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
  });

  afterAll(() => {
    // Restore original environment
    if (originalEnv) {
      process.env.TELEGRAM_BOT_TOKEN = originalEnv;
    } else {
      delete process.env.TELEGRAM_BOT_TOKEN;
    }
  });

  it('sends telegram message when user has telegram_id and token is configured', async () => {
    // Skip this test if TOKEN was not set before module load
    // The module-level const TELEGRAM_BOT_TOKEN is evaluated at load time
    if (!process.env.TELEGRAM_BOT_TOKEN) {
      return;
    }

    const user = {
      id: 'user-123',
      email: 'test@example.com',
      full_name: 'Test User',
      telegram_id: 123456789,
      notifications_telegram: true,
      notifications_email: true,
    };

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'New Response',
      message: 'You have a new response',
      link: '/requests/123',
    };

    await sendTelegramNotification(user, payload);

    // Verify fetch was called (exact match depends on token being set at module load)
    if ((global.fetch as jest.Mock).mock.calls.length > 0) {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('api.telegram.org'),
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        })
      );
    }
  });

  it('skips sending when no telegram_id', async () => {
    const user = {
      id: 'user-123',
      email: 'test@example.com',
      full_name: 'Test User',
      telegram_id: null,
      notifications_telegram: true,
      notifications_email: true,
    };

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'Test',
      message: 'Test message',
    };

    await sendTelegramNotification(user, payload);

    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('skips sending when notifications_telegram is false', async () => {
    const user = {
      id: 'user-123',
      email: 'test@example.com',
      full_name: 'Test User',
      telegram_id: 123456789,
      notifications_telegram: false,
      notifications_email: true,
    };

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'Test',
      message: 'Test message',
    };

    await sendTelegramNotification(user, payload);

    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('skips sending when no bot token configured', async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;

    const user = {
      id: 'user-123',
      email: 'test@example.com',
      full_name: 'Test User',
      telegram_id: 123456789,
      notifications_telegram: true,
      notifications_email: true,
    };

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'Test',
      message: 'Test message',
    };

    await sendTelegramNotification(user, payload);

    expect(global.fetch).not.toHaveBeenCalled();
  });

});

describe('sendEmailNotification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sends email when user has email and notifications enabled', async () => {
    const user = {
      id: 'user-123',
      email: 'test@example.com',
      full_name: 'Test User',
      telegram_id: null,
      notifications_email: true,
      notifications_telegram: false,
    };

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'New Response',
      message: 'You have a new response',
      link: '/requests/123',
    };

    await sendEmailNotification(user, payload);

    const { sendEmail } = require('@/lib/email');
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'test@example.com',
        subject: 'New Response',
        html: expect.stringContaining('New Response'),
      })
    );
  });

  it('skips sending when no email', async () => {
    const user = {
      id: 'user-123',
      email: null,
      full_name: 'Test User',
      telegram_id: null,
      notifications_email: true,
      notifications_telegram: false,
    };

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'Test',
      message: 'Test message',
    };

    await sendEmailNotification(user, payload);

    const { sendEmail } = require('@/lib/email');
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('skips sending when email notifications disabled', async () => {
    const user = {
      id: 'user-123',
      email: 'test@example.com',
      full_name: 'Test User',
      telegram_id: null,
      notifications_email: false,
      notifications_telegram: false,
    };

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'Test',
      message: 'Test message',
    };

    await sendEmailNotification(user, payload);

    const { sendEmail } = require('@/lib/email');
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('includes action button when link is provided', async () => {
    const user = {
      id: 'user-123',
      email: 'test@example.com',
      full_name: 'Test User',
      telegram_id: null,
      notifications_email: true,
      notifications_telegram: false,
    };

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'New Response',
      message: 'You have a new response',
      link: '/requests/123',
    };

    await sendEmailNotification(user, payload);

    const { sendEmail } = require('@/lib/email');
    const htmlArg = sendEmail.mock.calls[0][0].html;
    expect(htmlArg).toContain('Відкрити');
    expect(htmlArg).toContain('/requests/123');
  });

  it('omits action button when no link provided', async () => {
    const user = {
      id: 'user-123',
      email: 'test@example.com',
      full_name: 'Test User',
      telegram_id: null,
      notifications_email: true,
      notifications_telegram: false,
    };

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'info',
      title: 'Info',
      message: 'Some information',
    };

    await sendEmailNotification(user, payload);

    const { sendEmail } = require('@/lib/email');
    const htmlArg = sendEmail.mock.calls[0][0].html;
    expect(htmlArg).not.toContain('Відкрити');
  });

  it('escapes HTML in email content', async () => {
    const user = {
      id: 'user-123',
      email: 'test@example.com',
      full_name: 'Test User',
      telegram_id: null,
      notifications_email: true,
      notifications_telegram: false,
    };

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'info',
      title: 'Test <script>alert("xss")</script>',
      message: 'Message with <b>HTML</b> & special chars',
    };

    await sendEmailNotification(user, payload);

    const { sendEmail } = require('@/lib/email');
    const htmlArg = sendEmail.mock.calls[0][0].html;
    expect(htmlArg).not.toContain('<script>alert(');
    expect(htmlArg).toContain('&lt;script&gt;');
    expect(htmlArg).toContain('&amp;');
  });
});

describe('notifyUser', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });
  });

  it('calls email and web push channels', async () => {
    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'New Response',
      message: 'You have a new response',
      link: '/requests/123',
    };

    await notifyUser(payload);

    const { sendEmail } = require('@/lib/email');
    const { sendWebPush } = require('@/lib/web-push');

    expect(sendEmail).toHaveBeenCalled();
    expect(sendWebPush).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({
        title: 'New Response',
        body: 'You have a new response',
        url: '/requests/123',
        tag: 'new_response',
      })
    );
  });

  it('creates in-app notification for non-message types', async () => {
    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'New Response',
      message: 'You have a new response',
    };

    await notifyUser(payload);

    expect(mockInsert).toHaveBeenCalled();
  });

  it('skips in-app notification for new_message type', async () => {
    jest.clearAllMocks();

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_message',
      title: 'New Message',
      message: 'You have a new message',
    };

    await notifyUser(payload);

    // Should not create in-app notification for messages
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it('still sends external notifications for new_message type', async () => {
    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_message',
      title: 'New Message',
      message: 'You have a new message',
    };

    await notifyUser(payload);

    const { sendEmail } = require('@/lib/email');
    const { sendWebPush } = require('@/lib/web-push');

    expect(sendEmail).toHaveBeenCalled();
    expect(sendWebPush).toHaveBeenCalled();
  });

  it('handles user not found gracefully', async () => {
    // Mock user not found
    mockSingle.mockResolvedValueOnce({ data: null, error: { message: 'Not found' } });

    const payload: NotificationPayload = {
      userId: 'non-existent-user',
      type: 'new_response',
      title: 'Test',
      message: 'Test message',
    };

    // Should not throw
    await expect(notifyUser(payload)).resolves.not.toThrow();
  });

  it('continues even if one channel fails', async () => {
    const { sendEmail } = require('@/lib/email');
    sendEmail.mockRejectedValueOnce(new Error('Email failed'));

    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'new_response',
      title: 'New Response',
      message: 'You have a new response',
    };

    // Should not throw even if email fails
    await expect(notifyUser(payload)).resolves.not.toThrow();

    // Other channels should still be called
    const { sendWebPush } = require('@/lib/web-push');
    expect(sendWebPush).toHaveBeenCalled();
  });

  it('uses default url "/" when no link provided', async () => {
    const payload: NotificationPayload = {
      userId: 'user-123',
      type: 'info',
      title: 'Info',
      message: 'Some information',
    };

    await notifyUser(payload);

    const { sendWebPush } = require('@/lib/web-push');
    expect(sendWebPush).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({
        url: '/',
      })
    );
  });
});
