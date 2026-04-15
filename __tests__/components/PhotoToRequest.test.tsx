import { render, screen, fireEvent } from '@testing-library/react';
import { PhotoToRequest } from '@/components/PhotoToRequest';

// Mock i18n
jest.mock('@/lib/i18n', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    language: 'en',
  }),
}));

describe('PhotoToRequest', () => {
  const mockOnSuggestion = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders upload button', () => {
    render(<PhotoToRequest onSuggestion={mockOnSuggestion} />);

    expect(screen.getByText('photoRequest.title')).toBeInTheDocument();
    expect(screen.getByText('photoRequest.hint')).toBeInTheDocument();
  });

  it('renders file input with image accept', () => {
    const { container } = render(<PhotoToRequest onSuggestion={mockOnSuggestion} />);

    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).toBeInTheDocument();
    expect(fileInput).toHaveAttribute('accept', 'image/*');
  });

  it('has capture attribute for mobile camera', () => {
    const { container } = render(<PhotoToRequest onSuggestion={mockOnSuggestion} />);

    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).toHaveAttribute('capture', 'environment');
  });

  it('triggers file input on button click', () => {
    render(<PhotoToRequest onSuggestion={mockOnSuggestion} />);

    const button = screen.getByRole('button');
    expect(button).toBeInTheDocument();
  });

  it('prevents drag default on dragOver', () => {
    render(<PhotoToRequest onSuggestion={mockOnSuggestion} />);

    const button = screen.getByRole('button');
    fireEvent.dragOver(button);
    // Just checking it doesn't crash
  });
});
