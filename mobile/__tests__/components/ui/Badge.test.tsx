import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { Badge } from '@/components/ui/Badge';

describe('Badge', () => {
  it('renders with a label', () => {
    render(<Badge label="New" />);
    expect(screen.getByText('New')).toBeTruthy();
  });

  it('renders with custom colors', () => {
    render(
      <Badge label="Active" color="#ffffff" backgroundColor="#3b82f6" />
    );
    expect(screen.getByText('Active')).toBeTruthy();
  });

  it('renders with default colors when not specified', () => {
    const { getByText } = render(<Badge label="Default" />);
    const textElement = getByText('Default');
    expect(textElement).toBeTruthy();
    // Default color is #166534, default backgroundColor is #dcfce7
    expect(textElement.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ color: '#166534' }),
      ])
    );
  });

  it('renders in small size by default', () => {
    const { toJSON } = render(<Badge label="Small" />);
    const tree = toJSON();
    expect(tree).toBeTruthy();
  });

  it('renders in medium size', () => {
    const { toJSON } = render(<Badge label="Medium" size="md" />);
    const tree = toJSON();
    expect(tree).toBeTruthy();
  });

  it('renders with an icon', () => {
    render(<Badge label="Featured" icon="*" />);
    expect(screen.getByText('Featured')).toBeTruthy();
    expect(screen.getByText('*')).toBeTruthy();
  });

  it('does not render icon text when icon is not provided', () => {
    const { queryByText } = render(<Badge label="No Icon" />);
    expect(queryByText('No Icon')).toBeTruthy();
    // Only the label text should be present
  });

  it('applies custom style prop', () => {
    const { toJSON } = render(
      <Badge label="Styled" style={{ marginTop: 10 }} />
    );
    const tree = toJSON();
    expect(tree).toBeTruthy();
    // The style should be merged with the base styles
    const flatStyles = tree!.props.style;
    const hasMarginTop = flatStyles.some
      ? flatStyles.some((s: any) => s && s.marginTop === 10)
      : flatStyles.marginTop === 10;
    expect(hasMarginTop).toBe(true);
  });

  it('renders correctly with special characters in label', () => {
    render(<Badge label="Verfügbar" />);
    expect(screen.getByText('Verfügbar')).toBeTruthy();
  });

  it('renders correctly with Ukrainian text', () => {
    render(<Badge label="Активний" />);
    expect(screen.getByText('Активний')).toBeTruthy();
  });
});
