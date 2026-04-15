/**
 * @jest-environment jsdom
 */
import { render, screen } from '@testing-library/react';
import { TrustScore } from '@/components/TrustScore';

jest.mock('@/lib/i18n', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    language: 'en',
  }),
}));

describe('TrustScore component', () => {
  const baseProps = {
    verificationStatus: 'verified' as const,
    rating: 4.5,
    reviewsCount: 20,
    completedOrders: 50,
  };

  describe('badge variant', () => {
    it('renders score value as visible text', () => {
      render(<TrustScore {...baseProps} variant="badge" />);
      // verified(30) + 4.5/5*40(36) + 20/50*15(6) + 50/100*15(7.5) = 79.5 → 80
      expect(screen.getByText('80')).toBeInTheDocument();
    });

    it('title attribute contains score/100', () => {
      const { container } = render(<TrustScore {...baseProps} variant="badge" />);
      const badge = container.firstChild as HTMLElement;
      expect(badge.title).toMatch('80/100');
    });

    it('renders level emoji', () => {
      render(<TrustScore {...baseProps} variant="badge" />);
      // score 80 → excellent → 🏆
      expect(screen.getByText('🏆')).toBeInTheDocument();
    });
  });

  describe('full variant', () => {
    it('renders title key as text', () => {
      render(<TrustScore {...baseProps} variant="full" />);
      expect(screen.getByText('trustScore.title')).toBeInTheDocument();
    });

    it('renders score/100 split across elements', () => {
      render(<TrustScore {...baseProps} variant="full" />);
      expect(screen.getByText('80')).toBeInTheDocument();
      expect(screen.getByText('/100')).toBeInTheDocument();
    });

    it('renders verification breakdown', () => {
      render(<TrustScore {...baseProps} variant="full" />);
      expect(screen.getByText(/trustScore\.verification/)).toBeInTheDocument();
    });

    it('renders rating breakdown', () => {
      render(<TrustScore {...baseProps} variant="full" />);
      expect(screen.getByText(/trustScore\.rating/)).toBeInTheDocument();
    });

    it('renders reviews breakdown', () => {
      render(<TrustScore {...baseProps} variant="full" />);
      expect(screen.getByText(/trustScore\.reviews/)).toBeInTheDocument();
    });

    it('renders completed orders breakdown', () => {
      render(<TrustScore {...baseProps} variant="full" />);
      expect(screen.getByText(/trustScore\.completed/)).toBeInTheDocument();
    });

    it('shows 100 for a maxed-out provider', () => {
      render(
        <TrustScore
          verificationStatus="verified"
          rating={5}
          reviewsCount={50}
          completedOrders={100}
          variant="full"
        />
      );
      expect(screen.getByText('100')).toBeInTheDocument();
    });

    it('shows 0 for a brand new unverified provider', () => {
      render(
        <TrustScore
          verificationStatus="none"
          rating={0}
          reviewsCount={0}
          completedOrders={0}
          variant="full"
        />
      );
      expect(screen.getByText('0')).toBeInTheDocument();
    });

    it('renders without crashing when all values are undefined', () => {
      expect(() =>
        render(
          <TrustScore
            verificationStatus={undefined}
            rating={undefined}
            reviewsCount={undefined}
            completedOrders={undefined}
            variant="full"
          />
        )
      ).not.toThrow();
    });
  });

  it('defaults to badge variant when no variant prop given', () => {
    const { container } = render(<TrustScore {...baseProps} />);
    // badge is a <span>, not a <div>
    expect(container.querySelector('span')).toBeInTheDocument();
  });
});
