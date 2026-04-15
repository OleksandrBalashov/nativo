import { renderHook, act } from '@testing-library/react-native';
import { useAIConcierge } from '@/hooks/useAIConcierge';

// Mock supabase
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() =>
          Promise.resolve({
            data: [
              { id: 1, slug: 'repair', name_uk: 'Ремонт', name_en: 'Repair', icon: '🔧', parent_id: 0, is_active: true },
              { id: 2, slug: 'it', name_uk: 'IT', name_en: 'IT', icon: '💻', parent_id: 0, is_active: true },
              { id: 3, slug: 'cleaning', name_uk: 'Прибирання', name_en: 'Cleaning', icon: '🧹', parent_id: 0, is_active: true },
            ],
            error: null,
          })
        ),
      })),
    })),
    auth: {
      getSession: jest.fn(() =>
        Promise.resolve({ data: { session: { access_token: 'mock-token' } }, error: null })
      ),
    },
  },
}));

// Mock i18n
jest.mock('@/lib/i18n', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    language: 'uk',
  }),
}));

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

const mockApiResponse = (data: object) =>
  Promise.resolve({ ok: true, json: async () => data } as Response);

describe('useAIConcierge', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('initial state', () => {
    it('starts with idle wizardStep and empty messages', () => {
      const { result } = renderHook(() => useAIConcierge());

      expect(result.current.wizardStep).toBe('idle');
      expect(result.current.messages).toHaveLength(0);
      expect(result.current.loading).toBe(false);
      expect(result.current.draft).toEqual({});
    });
  });

  describe('sendMessage in idle mode', () => {
    it('adds user message and appends API response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          message: 'Hello! How can I help?',
          providers: [],
          suggestedCategories: [],
          intent: null,
        }),
      } as Response);

      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        await result.current.sendMessage('Hello');
      });

      expect(result.current.messages).toHaveLength(2);
      expect(result.current.messages[0]).toMatchObject({ role: 'user', content: 'Hello' });
      expect(result.current.messages[1]).toMatchObject({ role: 'assistant', content: 'Hello! How can I help?' });
    });

    it('stores intent from API response', async () => {
      const intent = { summary: 'Need IT help', city: 'Berlin', category_id: 2, should_suggest_request: true };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: 'ok', providers: [], suggestedCategories: [], intent }),
      } as Response);

      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        await result.current.sendMessage('I need IT help in Berlin');
      });

      // buildActions should produce a create_request action when intent has summary
      const assistantMsg = result.current.messages[1];
      expect(assistantMsg.actions?.some(a => a.type === 'create_request')).toBe(true);
    });

    it('appends error message on API failure', async () => {
      mockFetch.mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'Server error' }) } as Response);

      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        await result.current.sendMessage('Hello');
      });

      expect(result.current.messages[1].role).toBe('assistant');
      expect(result.current.loading).toBe(false);
    });
  });

  describe('wizard flow', () => {
    it('handleAction create_request starts wizard at title step', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        result.current.handleAction({ type: 'create_request', label: 'Create Request' });
      });

      expect(result.current.wizardStep).toBe('title');
      const hasTitle = result.current.messages.some(m => m.requestFormStep === 'title');
      expect(hasTitle).toBe(true);
    });

    it('sendMessage in title step sets draft title and moves to category', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        result.current.handleAction({ type: 'create_request', label: 'Create Request' });
      });

      await act(async () => {
        await result.current.sendMessage('Need a plumber');
      });

      expect(result.current.wizardStep).toBe('category');
      expect(result.current.draft.title).toBe('Need a plumber');
      const hasCategoryStep = result.current.messages.some(m => m.requestFormStep === 'category');
      expect(hasCategoryStep).toBe(true);
    });

    it('sendMessage empty title re-asks title step', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        result.current.handleAction({ type: 'create_request', label: 'Create Request' });
      });

      await act(async () => {
        await result.current.sendMessage('   ');
      });

      expect(result.current.wizardStep).toBe('title');
    });

    it('handleAction category_chip in category step sets category and moves to city', async () => {
      const { result } = renderHook(() => useAIConcierge());

      // start wizard and go to title
      await act(async () => {
        result.current.handleAction({ type: 'create_request', label: 'Create Request' });
      });

      // send title to move to category
      await act(async () => {
        await result.current.sendMessage('Need a plumber');
      });

      expect(result.current.wizardStep).toBe('category');

      // select a category chip
      await act(async () => {
        result.current.handleAction({
          type: 'category_chip',
          label: '🔧 Ремонт',
          payload: { categoryId: 1, categoryName: 'Ремонт' },
        });
      });

      expect(result.current.wizardStep).toBe('city');
      expect(result.current.draft.category_id).toBe(1);
      expect(result.current.draft.category_name).toBe('Ремонт');
    });

    it('sendMessage typed text in category step matches category by name', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        result.current.handleAction({ type: 'create_request', label: 'Create Request' });
      });
      await act(async () => {
        await result.current.sendMessage('Need IT help');
      });
      // now in category step
      await act(async () => {
        await result.current.sendMessage('IT');
      });

      expect(result.current.wizardStep).toBe('city');
      expect(result.current.draft.category_id).toBe(2);
    });

    it('sendMessage unrecognized category text stores it as category_name', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        result.current.handleAction({ type: 'create_request', label: 'Create Request' });
      });
      await act(async () => {
        await result.current.sendMessage('Title');
      });
      await act(async () => {
        await result.current.sendMessage('Some custom category');
      });

      expect(result.current.wizardStep).toBe('city');
      expect(result.current.draft.category_id).toBeNull();
      expect(result.current.draft.category_name).toBe('Some custom category');
    });

    it('sendMessage in city step sets city and moves to budget', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => { result.current.handleAction({ type: 'create_request', label: '' }); });
      await act(async () => { await result.current.sendMessage('Title'); });
      await act(async () => { await result.current.sendMessage('IT'); });
      // now at city step
      await act(async () => { await result.current.sendMessage('Berlin'); });

      expect(result.current.wizardStep).toBe('budget');
      expect(result.current.draft.city).toBe('Berlin');
    });

    it('sendMessage budget range "200-500" parses into budget_from and budget_to', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => { result.current.handleAction({ type: 'create_request', label: '' }); });
      await act(async () => { await result.current.sendMessage('Title'); });
      await act(async () => { await result.current.sendMessage('IT'); });
      await act(async () => { await result.current.sendMessage('Berlin'); });
      // now at budget step
      await act(async () => { await result.current.sendMessage('200-500'); });

      expect(result.current.wizardStep).toBe('description');
      expect(result.current.draft.budget_from).toBe(200);
      expect(result.current.draft.budget_to).toBe(500);
    });

    it('sendMessage budget single number sets budget_to only', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => { result.current.handleAction({ type: 'create_request', label: '' }); });
      await act(async () => { await result.current.sendMessage('Title'); });
      await act(async () => { await result.current.sendMessage('IT'); });
      await act(async () => { await result.current.sendMessage('Berlin'); });
      await act(async () => { await result.current.sendMessage('300'); });

      expect(result.current.draft.budget_to).toBe(300);
      // budget_from is null (explicitly initialized in startWizard)
      expect(result.current.draft.budget_from).toBeNull();
    });

    it('sendMessage in description step sets description and moves to confirm', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => { result.current.handleAction({ type: 'create_request', label: '' }); });
      await act(async () => { await result.current.sendMessage('Title'); });
      await act(async () => { await result.current.sendMessage('IT'); });
      await act(async () => { await result.current.sendMessage('Berlin'); });
      await act(async () => { await result.current.sendMessage('300'); });
      // now at description step
      await act(async () => { await result.current.sendMessage('I need help with my computer'); });

      expect(result.current.wizardStep).toBe('confirm');
      expect(result.current.draft.description).toBe('I need help with my computer');
    });

    it('step_button idle action cancels wizard and resets state', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        result.current.handleAction({ type: 'create_request', label: '' });
      });
      expect(result.current.wizardStep).toBe('title');

      await act(async () => {
        result.current.handleAction({ type: 'step_button', label: 'Cancel', payload: { step: 'idle' } });
      });

      expect(result.current.wizardStep).toBe('idle');
      expect(result.current.draft).toEqual({});
    });
  });

  describe('clearMessages', () => {
    it('resets messages, wizardStep and draft', async () => {
      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        result.current.handleAction({ type: 'create_request', label: '' });
      });

      act(() => {
        result.current.clearMessages();
      });

      expect(result.current.messages).toHaveLength(0);
      expect(result.current.wizardStep).toBe('idle');
      expect(result.current.draft).toEqual({});
    });
  });

  describe('pre-wizard description pre-fill', () => {
    it('pre-fills description from user messages longer than 8 chars', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ message: 'ok', providers: [], suggestedCategories: [], intent: null }),
      } as Response);

      const { result } = renderHook(() => useAIConcierge());

      // Send a long user message before wizard starts
      await act(async () => {
        await result.current.sendMessage('I have a broken laptop and need urgent repair');
      });

      // Start wizard
      await act(async () => {
        result.current.handleAction({ type: 'create_request', label: '' });
      });

      // The draft should have description pre-filled from the long message
      expect(result.current.draft.description).toContain('I have a broken laptop and need urgent repair');
    });

    it('does not pre-fill description from short messages (<=8 chars)', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ message: 'ok', providers: [], suggestedCategories: [], intent: null }),
      } as Response);

      const { result } = renderHook(() => useAIConcierge());

      await act(async () => {
        await result.current.sendMessage('Hi');
      });

      await act(async () => {
        result.current.handleAction({ type: 'create_request', label: '' });
      });

      // Short message should not be pre-filled
      expect(result.current.draft.description || '').toBe('');
    });
  });
});
