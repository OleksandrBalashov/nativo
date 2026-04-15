/**
 * @jest-environment jsdom
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BookingForm } from '@/components/BookingForm';
import { BookingCalendarSection } from '@/components/BookingCalendarSection';

// --- Mocks ---

jest.mock('@/lib/i18n', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    language: 'en',
  }),
}));

// Supabase client mock (used by AvailabilityCalendar inside BookingCalendarSection)
const mockChain: any = {};
const chainMethods = ['select', 'eq', 'neq', 'not', 'order', 'limit', 'gte', 'lte', 'upsert', 'insert', 'update', 'delete'];
chainMethods.forEach((m) => { mockChain[m] = jest.fn().mockReturnValue(mockChain); });
mockChain.then = (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve);

jest.mock('@/lib/supabase/client', () => ({
  createClient: jest.fn(() => ({ from: jest.fn().mockReturnValue(mockChain) })),
}));

// UI primitives used by AvailabilityCalendar
jest.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
}));

jest.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...rest }: any) => (
    <button type={type} onClick={onClick} disabled={disabled} {...rest}>{children}</button>
  ),
}));

jest.mock('@/components/ui/textarea', () => ({
  Textarea: ({ onChange, value, placeholder, rows }: any) => (
    <textarea onChange={onChange} value={value} placeholder={placeholder} rows={rows} />
  ),
}));

// Mock fetch for BookingForm submit
const mockFetch = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = mockFetch;
});

// Helper: submit the form directly (more reliable than clicking submit button in JSDOM)
function submitForm() {
  const form = document.querySelector('form') as HTMLFormElement;
  fireEvent.submit(form);
}

// ------------------------------------------------------------------
// BookingForm
// ------------------------------------------------------------------
describe('BookingForm', () => {
  const defaultProps = {
    providerId: 'provider-1',
    providerName: 'Test Provider',
  };

  it('renders title', () => {
    render(<BookingForm {...defaultProps} />);
    expect(screen.getByText('bookings.form.title')).toBeInTheDocument();
  });

  it('submit button is disabled when no date selected', () => {
    render(<BookingForm {...defaultProps} />);
    const submitBtn = document.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitBtn).toBeDisabled();
  });

  it('pre-fills date when initialDate provided', () => {
    render(<BookingForm {...defaultProps} initialDate="2026-03-15" />);
    const input = screen.getByDisplayValue('2026-03-15');
    expect(input).toBeInTheDocument();
  });

  it('submit button is enabled when initialDate provided', () => {
    render(<BookingForm {...defaultProps} initialDate="2026-03-15" />);
    const submitBtn = document.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(submitBtn).not.toBeDisabled();
  });

  it('shows instant booking note when instantBooking=true', () => {
    render(<BookingForm {...defaultProps} instantBooking />);
    expect(screen.getByText('bookings.form.instantBookingNote')).toBeInTheDocument();
  });

  it('does not show instant booking note by default', () => {
    render(<BookingForm {...defaultProps} />);
    expect(screen.queryByText('bookings.form.instantBookingNote')).not.toBeInTheDocument();
  });

  it('calls onCancel when cancel button is clicked', () => {
    const onCancel = jest.fn();
    render(<BookingForm {...defaultProps} initialDate="2026-03-15" onCancel={onCancel} />);
    fireEvent.click(screen.getByText('bookings.form.cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('calls onSuccess after successful API response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'booking-1', status: 'pending' }),
    });

    const onSuccess = jest.fn();
    render(<BookingForm {...defaultProps} initialDate="2026-03-15" onSuccess={onSuccess} />);

    submitForm();

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
  });

  it('shows API error message on failed submission', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Provider not available' }),
    });

    render(<BookingForm {...defaultProps} initialDate="2026-03-15" />);

    submitForm();

    await waitFor(() => {
      expect(screen.getByText('Provider not available')).toBeInTheDocument();
    });
  });

  it('sends booking_date in the payload', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'booking-1' }),
    });

    render(<BookingForm {...defaultProps} initialDate="2026-04-10" />);

    submitForm();

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/bookings',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"booking_date":"2026-04-10"'),
        })
      );
    });
  });

  it('sends provider_id in the payload', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 'booking-1' }),
    });

    render(<BookingForm {...defaultProps} initialDate="2026-04-10" />);

    submitForm();

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/bookings',
        expect.objectContaining({
          body: expect.stringContaining('"provider_id":"provider-1"'),
        })
      );
    });
  });
});

// ------------------------------------------------------------------
// BookingCalendarSection
// ------------------------------------------------------------------
describe('BookingCalendarSection', () => {
  const defaultProps = {
    providerId: 'provider-1',
    providerUserId: 'user-1',
    providerName: 'Test Provider',
  };

  it('renders availability calendar wrapper', async () => {
    render(<BookingCalendarSection {...defaultProps} />);
    await waitFor(() => {
      expect(screen.getByTestId('card')).toBeInTheDocument();
    });
  });

  it('does not show booking form before a date is selected', async () => {
    render(<BookingCalendarSection {...defaultProps} />);
    await waitFor(() => {
      expect(screen.queryByText('bookings.form.title')).not.toBeInTheDocument();
    });
  });

  it('does not show success banner initially', async () => {
    render(<BookingCalendarSection {...defaultProps} />);
    await waitFor(() => {
      expect(screen.queryByText('calendar.bookingSuccess')).not.toBeInTheDocument();
    });
  });

  it('renders without crashing when providerUserId is undefined', () => {
    expect(() =>
      render(<BookingCalendarSection {...defaultProps} providerUserId={undefined} />)
    ).not.toThrow();
  });
});
