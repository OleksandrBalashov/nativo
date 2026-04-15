import { render, screen } from '@testing-library/react';
import { ProfileProgressBar } from '@/components/ProfileProgressBar';

// Mock i18n
jest.mock('@/lib/i18n', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    language: 'en',
  }),
}));

describe('ProfileProgressBar', () => {
  it('renders with empty data showing low percentage', () => {
    const { container } = render(<ProfileProgressBar data={{}} />);

    // Should show 0% since nothing is completed
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('profileProgress.title')).toBeInTheDocument();
  });

  it('renders 100% for fully completed profile', () => {
    const data = {
      title: 'Plumbing Service',
      description: 'We provide professional plumbing services',
      category_id: 1,
      city: 'Berlin',
      price_from: 30,
      about_me: 'I am a professional plumber with over 10 years of experience in all kinds of work',
      languages_spoken: ['de', 'en', 'uk'],
      skills: ['plumbing', 'heating', 'pipes'],
      portfolio_urls: ['url1', 'url2', 'url3'],
      certificates: ['cert1'],
      has_gewerbe: true,
      is_verified: true,
      verification_status: 'approved',
    };

    render(<ProfileProgressBar data={data} />);

    expect(screen.getByText('100%')).toBeInTheDocument();
    // All done message should be visible
    expect(screen.getByText('profileProgress.allDone')).toBeInTheDocument();
  });

  it('shows incomplete steps count', () => {
    const data = {
      title: 'My Service',
      category_id: 1,
      city: 'Munich',
    };

    render(<ProfileProgressBar data={data} />);

    // 3 of 12 steps completed
    const completedText = screen.getByText(/profileProgress.completed/);
    expect(completedText).toHaveTextContent('3/12');
  });

  it('shows coaching tips for incomplete steps', () => {
    const data = {
      title: 'My Service',
      category_id: 1,
    };

    render(<ProfileProgressBar data={data} />);

    // Tips title should be shown
    expect(screen.getByText('profileProgress.tipsTitle')).toBeInTheDocument();
  });

  it('does not show allDone when profile is incomplete', () => {
    render(<ProfileProgressBar data={{ title: 'Test' }} />);

    expect(screen.queryByText('profileProgress.allDone')).not.toBeInTheDocument();
  });

  it('calculates weighted percentage correctly', () => {
    // title (10) + description (10) + category (10) = 30 out of 100 total weight = 30%
    const data = {
      title: 'My Service Title',
      description: 'A detailed description of my service offering',
      category_id: 5,
    };

    render(<ProfileProgressBar data={data} />);

    expect(screen.getByText('30%')).toBeInTheDocument();
  });

  it('handles verification_status approved', () => {
    const data = {
      verification_status: 'approved',
    };

    const { container } = render(<ProfileProgressBar data={data} />);

    // Verification step should be counted as completed
    // 1 of 12 steps completed, weight 10 out of 100 = 10%
    expect(screen.getByText('10%')).toBeInTheDocument();
  });
});
