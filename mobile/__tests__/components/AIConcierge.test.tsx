import React from 'react';
import { TouchableOpacity } from 'react-native';
import { render, fireEvent, act } from '@testing-library/react-native';
import { AIConcierge } from '@/components/AIConcierge';

// Mock the hook
jest.mock('@/hooks/useAIConcierge', () => ({
  useAIConcierge: () => ({
    messages: [],
    loading: false,
    wizardStep: 'idle',
    draft: {},
    sendMessage: jest.fn(),
    handleAction: jest.fn(),
    clearMessages: jest.fn(),
  }),
}));

// Mock @/lib/i18n
jest.mock('@/lib/i18n', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    language: 'uk',
  }),
}));

// Mock @/lib/theme-context
jest.mock('@/lib/theme-context', () => ({
  useTheme: () => ({
    colors: {
      primary: '#3b82f6',
      background: '#ffffff',
      surface: '#f9fafb',
      text: '#111827',
      textMuted: '#9ca3af',
      textSecondary: '#6b7280',
      border: '#e5e7eb',
      borderLight: '#f3f4f6',
      infoBg: '#eff6ff',
    },
    isDark: false,
    mode: 'light',
  }),
}));

// Mock @/lib/theme
jest.mock('@/lib/theme', () => ({
  borderRadius: { lg: 12, xl: 16 },
}));

// Mock @expo/vector-icons
jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

// Mock expo-router
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useRouter: jest.fn(() => ({ push: jest.fn(), back: jest.fn() })),
}));

describe('AIConcierge', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders without crashing', () => {
    expect(() => render(<AIConcierge />)).not.toThrow();
  });

  it('renders a floating action button (TouchableOpacity)', () => {
    const { UNSAFE_getAllByType } = render(<AIConcierge />);
    const touchables = UNSAFE_getAllByType(TouchableOpacity);
    // FAB should be the first touchable
    expect(touchables.length).toBeGreaterThanOrEqual(1);
  });

  it('modal is initially hidden', () => {
    const { queryByText } = render(<AIConcierge />);
    // The welcome message is inside the modal which starts as not visible
    expect(queryByText('concierge.welcome')).toBeNull();
  });

  it('opens modal when FAB is pressed', async () => {
    const { UNSAFE_getAllByType, getByText } = render(<AIConcierge />);
    const touchables = UNSAFE_getAllByType(TouchableOpacity);
    const fab = touchables[0];

    await act(async () => {
      fireEvent.press(fab);
    });

    // After pressing FAB, empty state welcome text is shown
    expect(getByText('concierge.welcome')).toBeTruthy();
  });

  it('closes modal when close button is pressed', async () => {
    const { UNSAFE_getAllByType, queryByText } = render(<AIConcierge />);

    // Open modal
    const fab = UNSAFE_getAllByType(TouchableOpacity)[0];
    await act(async () => {
      fireEvent.press(fab);
    });

    // Welcome text should now be visible
    expect(queryByText('concierge.welcome')).not.toBeNull();

    // Find close button (second touchable is the header close button after modal opens)
    const touchablesAfterOpen = UNSAFE_getAllByType(TouchableOpacity);
    // The close button is the second touchable (index 1) inside the modal header
    const closeBtn = touchablesAfterOpen[1];
    await act(async () => {
      fireEvent.press(closeBtn);
    });

    expect(queryByText('concierge.welcome')).toBeNull();
  });
});
