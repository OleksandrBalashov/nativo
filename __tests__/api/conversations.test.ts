/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';

// Chainable Supabase mock builder
function createChainableMock(resolveValue: any = { data: null, error: null }) {
  const chain: any = {};
  const methods = [
    'select', 'eq', 'in', 'order', 'range', 'single', 'is', 'neq',
    'insert', 'update', 'delete', 'upsert', 'or', 'limit',
  ];

  methods.forEach((method) => {
    chain[method] = jest.fn().mockReturnValue(chain);
  });

  chain.then = (resolve: any) => resolve(resolveValue);
  return chain;
}

// Response queues per table
const responseQueues: Record<string, any[]> = {};

function pushResponse(table: string, data: any, error: any = null) {
  if (!responseQueues[table]) responseQueues[table] = [];
  responseQueues[table].push({ data, error });
}

function clearQueues() {
  Object.keys(responseQueues).forEach((key) => {
    responseQueues[key] = [];
  });
}

const mockSupabaseFrom = jest.fn((table: string) => {
  const queue = responseQueues[table];
  if (queue && queue.length > 0) {
    const next = queue.shift()!;
    return createChainableMock(next);
  }
  return createChainableMock({ data: null, error: null });
});

const mockGetUser = jest.fn();
const mockAdminGetUserById = jest.fn().mockResolvedValue({ data: { user: null } });

jest.mock('@/lib/supabase/server', () => ({
  createServerClient: jest.fn(async () => ({
    from: mockSupabaseFrom,
    auth: { getUser: mockGetUser },
  })),
  createAdminClient: jest.fn(() => ({
    from: mockSupabaseFrom,
    auth: { admin: { getUserById: mockAdminGetUserById } },
  })),
}));

import { GET as GET_LIST } from '@/app/api/conversations/list/route';
import { POST as START_CONVERSATION } from '@/app/api/conversations/start/route';
import { GET as GET_CONVERSATION } from '@/app/api/conversations/[id]/route';
import { POST as ARCHIVE_CONVERSATION } from '@/app/api/conversations/[id]/archive/route';
import { POST as MARK_READ } from '@/app/api/conversations/[id]/read/route';
import { GET as GET_UNREAD_COUNT } from '@/app/api/conversations/unread-count/route';

describe('Conversations API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearQueues();
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123', email: 'user@example.com' } },
    });
  });

  describe('GET /api/conversations/list', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/conversations/list');
      const response = await GET_LIST(request);

      expect(response.status).toBe(401);
    });

    it('returns conversations list for authenticated user', async () => {
      pushResponse('conversations', [
        {
          id: 'conv-1',
          participant_1: 'user-123',
          participant_2: 'other-user',
          last_message: 'Hello',
          last_message_at: '2024-06-01T10:00:00Z',
          unread_count_1: 2,
          unread_count_2: 0,
          archived_by_1: false,
          archived_by_2: false,
          user1: { id: 'user-123', full_name: 'Me', avatar_url: null },
          user2: { id: 'other-user', full_name: 'Other', avatar_url: null },
        },
      ]);

      const request = new NextRequest('http://localhost/api/conversations/list');
      const response = await GET_LIST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('conversations');
      expect(data.conversations).toHaveLength(1);
    });

    it('returns empty array when no conversations exist', async () => {
      pushResponse('conversations', []);

      const request = new NextRequest('http://localhost/api/conversations/list');
      const response = await GET_LIST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversations).toEqual([]);
    });

    it('filters out archived conversations by default', async () => {
      pushResponse('conversations', [
        {
          id: 'conv-1',
          participant_1: 'user-123',
          participant_2: 'other-user',
          last_message: 'Hi',
          last_message_at: '2024-06-01',
          unread_count_1: 0,
          unread_count_2: 0,
          archived_by_1: true,
          archived_by_2: false,
          user1: { id: 'user-123', full_name: 'Me', avatar_url: null },
          user2: { id: 'other-user', full_name: 'Other', avatar_url: null },
        },
      ]);

      const request = new NextRequest('http://localhost/api/conversations/list');
      const response = await GET_LIST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      // Archived conversation should be filtered out for participant_1
      expect(data.conversations).toHaveLength(0);
    });

    it('returns only archived conversations when archived=true', async () => {
      pushResponse('conversations', [
        {
          id: 'conv-1',
          participant_1: 'user-123',
          participant_2: 'other-user',
          last_message: 'Hi',
          last_message_at: '2024-06-01',
          unread_count_1: 0,
          unread_count_2: 0,
          archived_by_1: true,
          archived_by_2: false,
          user1: { id: 'user-123', full_name: 'Me', avatar_url: null },
          user2: { id: 'other-user', full_name: 'Other', avatar_url: null },
        },
      ]);

      const request = new NextRequest('http://localhost/api/conversations/list?archived=true');
      const response = await GET_LIST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversations).toHaveLength(1);
    });

    it('includes other_user and unread_count in response', async () => {
      pushResponse('conversations', [
        {
          id: 'conv-1',
          participant_1: 'user-123',
          participant_2: 'other-user',
          last_message: 'Hello',
          last_message_at: '2024-06-01',
          unread_count_1: 3,
          unread_count_2: 0,
          archived_by_1: false,
          archived_by_2: false,
          user1: { id: 'user-123', full_name: 'Me', avatar_url: null },
          user2: { id: 'other-user', full_name: 'Other Person', avatar_url: null },
        },
      ]);

      const request = new NextRequest('http://localhost/api/conversations/list');
      const response = await GET_LIST(request);
      const data = await response.json();

      expect(data.conversations[0].other_user.full_name).toBe('Other Person');
      expect(data.conversations[0].unread_count).toBe(3);
    });
  });

  describe('POST /api/conversations/start', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/conversations/start', {
        method: 'POST',
        body: JSON.stringify({ otherUserId: 'other-user' }),
      });
      const response = await START_CONVERSATION(request);

      expect(response.status).toBe(401);
    });

    it('requires otherUserId or provider_id', async () => {
      // Users lookup
      pushResponse('users', { id: 'user-123' });
      pushResponse('users', null);

      const request = new NextRequest('http://localhost/api/conversations/start', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const response = await START_CONVERSATION(request);

      expect(response.status).toBe(400);
    });

    it('prevents conversation with yourself', async () => {
      const request = new NextRequest('http://localhost/api/conversations/start', {
        method: 'POST',
        body: JSON.stringify({ otherUserId: 'user-123' }), // same as auth user
      });
      const response = await START_CONVERSATION(request);

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('yourself');
    });

    it('returns 404 when provider does not exist', async () => {
      // Provider lookup returns null
      pushResponse('providers', null, { message: 'Not found' });

      const request = new NextRequest('http://localhost/api/conversations/start', {
        method: 'POST',
        body: JSON.stringify({ provider_id: 'nonexistent' }),
      });
      const response = await START_CONVERSATION(request);

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toContain('Provider not found');
    });

    it('returns existing conversation if one already exists', async () => {
      // 1) users check for user-123
      pushResponse('users', { id: 'user-123' });
      // 2) users check for target user
      pushResponse('users', { id: 'other-user' });
      // 3) conversations query - found existing
      pushResponse('conversations', [
        { id: 'existing-conv', participant_1: 'user-123', participant_2: 'other-user' },
      ]);

      const request = new NextRequest('http://localhost/api/conversations/start', {
        method: 'POST',
        body: JSON.stringify({ otherUserId: 'other-user' }),
      });
      const response = await START_CONVERSATION(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversationId).toBe('existing-conv');
    });

    it('creates new conversation when none exists', async () => {
      // 1) users check for user-123
      pushResponse('users', { id: 'user-123' });
      // 2) users check for target user
      pushResponse('users', { id: 'other-user' });
      // 3) conversations query - none found
      pushResponse('conversations', []);
      // 4) insert new conversation
      pushResponse('conversations', { id: 'new-conv-id' });
      // 5) insert system message
      pushResponse('messages', null);
      // 6) update conversation last_message
      pushResponse('conversations', null);

      const request = new NextRequest('http://localhost/api/conversations/start', {
        method: 'POST',
        body: JSON.stringify({ otherUserId: 'other-user' }),
      });
      const response = await START_CONVERSATION(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.conversationId).toBe('new-conv-id');
    });
  });

  describe('GET /api/conversations/[id]', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/conversations/conv-1');
      const response = await GET_CONVERSATION(request, { params: { id: 'conv-1' } });

      expect(response.status).toBe(401);
    });

    it('returns 404 when conversation does not exist', async () => {
      pushResponse('conversations', null);

      const request = new NextRequest('http://localhost/api/conversations/nonexistent');
      const response = await GET_CONVERSATION(request, { params: { id: 'nonexistent' } });

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toContain('Not found');
    });

    it('denies access to non-participants', async () => {
      pushResponse('conversations', {
        id: 'conv-1',
        participant_1: 'other-user-1',
        participant_2: 'other-user-2',
        user1: { id: 'other-user-1', full_name: 'A', avatar_url: null },
        user2: { id: 'other-user-2', full_name: 'B', avatar_url: null },
      });

      const request = new NextRequest('http://localhost/api/conversations/conv-1');
      const response = await GET_CONVERSATION(request, { params: { id: 'conv-1' } });

      expect(response.status).toBe(403);
      const data = await response.json();
      expect(data.error).toContain('Forbidden');
    });

    it('returns conversation with messages for participant', async () => {
      // 1) conversation lookup
      pushResponse('conversations', {
        id: 'conv-1',
        participant_1: 'user-123',
        participant_2: 'other-user',
        user1: { id: 'user-123', full_name: 'Me', avatar_url: null },
        user2: { id: 'other-user', full_name: 'Other', avatar_url: null },
      });
      // 2) messages query
      pushResponse('messages', [
        { id: 'msg-1', content: 'Hello', sender_id: 'user-123' },
        { id: 'msg-2', content: 'Hi there', sender_id: 'other-user' },
      ]);

      const request = new NextRequest('http://localhost/api/conversations/conv-1');
      const response = await GET_CONVERSATION(request, { params: { id: 'conv-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('conversation');
      expect(data).toHaveProperty('messages');
      expect(data.messages).toHaveLength(2);
    });
  });

  describe('POST /api/conversations/[id]/archive', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/conversations/conv-1/archive', {
        method: 'POST',
        body: JSON.stringify({ archived: true }),
      });
      const response = await ARCHIVE_CONVERSATION(request, { params: { id: 'conv-1' } });

      expect(response.status).toBe(401);
    });

    it('requires archived boolean in body', async () => {
      const request = new NextRequest('http://localhost/api/conversations/conv-1/archive', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const response = await ARCHIVE_CONVERSATION(request, { params: { id: 'conv-1' } });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('archived');
    });

    it('returns 404 when conversation does not exist', async () => {
      pushResponse('conversations', null);

      const request = new NextRequest('http://localhost/api/conversations/conv-1/archive', {
        method: 'POST',
        body: JSON.stringify({ archived: true }),
      });
      const response = await ARCHIVE_CONVERSATION(request, { params: { id: 'nonexistent' } });

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toContain('not found');
    });

    it('denies access to non-participants', async () => {
      pushResponse('conversations', {
        id: 'conv-1',
        participant_1: 'other-1',
        participant_2: 'other-2',
      });

      const request = new NextRequest('http://localhost/api/conversations/conv-1/archive', {
        method: 'POST',
        body: JSON.stringify({ archived: true }),
      });
      const response = await ARCHIVE_CONVERSATION(request, { params: { id: 'conv-1' } });

      expect(response.status).toBe(403);
      const data = await response.json();
      expect(data.error).toContain('Forbidden');
    });

    it('archives conversation successfully for participant', async () => {
      // 1) conversation lookup
      pushResponse('conversations', {
        id: 'conv-1',
        participant_1: 'user-123',
        participant_2: 'other-user',
      });
      // 2) update result
      pushResponse('conversations', null);

      const request = new NextRequest('http://localhost/api/conversations/conv-1/archive', {
        method: 'POST',
        body: JSON.stringify({ archived: true }),
      });
      const response = await ARCHIVE_CONVERSATION(request, { params: { id: 'conv-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });
  });

  describe('POST /api/conversations/[id]/read', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const request = new NextRequest('http://localhost/api/conversations/conv-1/read', {
        method: 'POST',
      });
      const response = await MARK_READ(request, { params: { id: 'conv-1' } });

      expect(response.status).toBe(401);
    });

    it('returns 404 when conversation does not exist', async () => {
      pushResponse('conversations', null);

      const request = new NextRequest('http://localhost/api/conversations/conv-1/read', {
        method: 'POST',
      });
      const response = await MARK_READ(request, { params: { id: 'nonexistent' } });

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.error).toContain('Not found');
    });

    it('denies access to non-participants', async () => {
      pushResponse('conversations', {
        participant_1: 'other-1',
        participant_2: 'other-2',
      });

      const request = new NextRequest('http://localhost/api/conversations/conv-1/read', {
        method: 'POST',
      });
      const response = await MARK_READ(request, { params: { id: 'conv-1' } });

      expect(response.status).toBe(403);
      const data = await response.json();
      expect(data.error).toContain('Forbidden');
    });

    it('marks messages as read successfully', async () => {
      // 1) conversation lookup
      pushResponse('conversations', {
        participant_1: 'user-123',
        participant_2: 'other-user',
      });
      // 2) update messages
      pushResponse('messages', null);
      // 3) update conversation unread count
      pushResponse('conversations', null);

      const request = new NextRequest('http://localhost/api/conversations/conv-1/read', {
        method: 'POST',
      });
      const response = await MARK_READ(request, { params: { id: 'conv-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
    });
  });

  describe('GET /api/conversations/unread-count', () => {
    it('requires authentication', async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null } });

      const response = await GET_UNREAD_COUNT();

      expect(response.status).toBe(401);
    });

    it('returns total unread count', async () => {
      pushResponse('conversations', [
        {
          participant_1: 'user-123',
          participant_2: 'other-1',
          unread_count_1: 3,
          unread_count_2: 0,
        },
        {
          participant_1: 'other-2',
          participant_2: 'user-123',
          unread_count_1: 0,
          unread_count_2: 5,
        },
      ]);

      const response = await GET_UNREAD_COUNT();
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.unreadCount).toBe(8);
    });

    it('returns zero when no unread messages', async () => {
      pushResponse('conversations', []);

      const response = await GET_UNREAD_COUNT();
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.unreadCount).toBe(0);
    });
  });
});
