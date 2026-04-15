import { render, screen, waitFor } from '@testing-library/react';
import { ProviderGamification } from '@/components/ProviderGamification';

// Mock i18n
jest.mock('@/lib/i18n', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    language: 'en',
  }),
}));

// Mock fetch
const mockFetchResponse: any = {};

beforeEach(() => {
  jest.clearAllMocks();
  (global.fetch as jest.Mock) = jest.fn();
});

describe('ProviderGamification', () => {
  it('renders nothing while loading', () => {
    (global.fetch as jest.Mock).mockReturnValue(new Promise(() => {})); // never resolves

    const { container } = render(<ProviderGamification />);

    expect(container.innerHTML).toBe('');
  });

  it('renders nothing when API returns error', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Unauthorized' }),
    });

    const { container } = render(<ProviderGamification />);

    await waitFor(() => {
      expect(container.innerHTML).toBe('');
    });
  });

  it('renders gamification data after loading', async () => {
    const apiData = {
      gamification: {
        level: 'rising',
        xp: 350,
        response_streak: 5,
        best_response_streak: 8,
        orders_completed: 12,
        orders_this_month: 3,
        five_star_reviews: 7,
        repeat_clients: 2,
        monthly_quest_target: 5,
        monthly_quest_progress: 3,
      },
      achievements: {
        earned: [{ achievement_id: 1, earned_at: '2024-01-01' }],
        all: [
          { id: 1, slug: 'first-order', icon: '🎯', category: 'milestone' },
          { id: 2, slug: 'five-star', icon: '⭐', category: 'quality' },
        ],
      },
      levelInfo: {
        current: 'rising',
        nextLevel: 'master',
        xpForNext: 250,
        nextThreshold: 600,
      },
    };

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => apiData,
    });

    render(<ProviderGamification />);

    await waitFor(() => {
      expect(screen.getByText('gamification.level')).toBeInTheDocument();
    });

    // XP display
    expect(screen.getByText(/350/)).toBeInTheDocument();

    // Quest progress
    expect(screen.getByText('3/5')).toBeInTheDocument();

    // Achievement counts
    expect(screen.getByText('1/2')).toBeInTheDocument();
  });

  it('shows fire emoji for streak >= 7', async () => {
    const apiData = {
      gamification: {
        level: 'master',
        xp: 600,
        response_streak: 10,
        best_response_streak: 10,
        orders_completed: 20,
        orders_this_month: 5,
        five_star_reviews: 15,
        repeat_clients: 5,
        monthly_quest_target: 5,
        monthly_quest_progress: 5,
      },
      achievements: { earned: [], all: [] },
      levelInfo: {
        current: 'master',
        nextLevel: 'expert',
        xpForNext: 900,
        nextThreshold: 1500,
      },
    };

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => apiData,
    });

    render(<ProviderGamification />);

    await waitFor(() => {
      expect(screen.getByText('🔥')).toBeInTheDocument();
    });
  });

  it('shows quest complete message at 100%', async () => {
    const apiData = {
      gamification: {
        level: 'rising',
        xp: 200,
        response_streak: 3,
        best_response_streak: 3,
        orders_completed: 5,
        orders_this_month: 5,
        five_star_reviews: 3,
        repeat_clients: 1,
        monthly_quest_target: 5,
        monthly_quest_progress: 5,
      },
      achievements: { earned: [], all: [] },
      levelInfo: {
        current: 'rising',
        nextLevel: 'master',
        xpForNext: 400,
        nextThreshold: 600,
      },
    };

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => apiData,
    });

    render(<ProviderGamification />);

    await waitFor(() => {
      expect(screen.getByText('gamification.questComplete')).toBeInTheDocument();
    });
  });
});
