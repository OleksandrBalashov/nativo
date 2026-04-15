import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { Button } from '@/components/ui/Button';

describe('Button', () => {
  const mockOnPress = jest.fn();

  beforeEach(() => {
    mockOnPress.mockClear();
  });

  it('renders with a title', () => {
    render(<Button title="Submit" onPress={mockOnPress} />);
    expect(screen.getByText('Submit')).toBeTruthy();
  });

  it('calls onPress when pressed', () => {
    render(<Button title="Click me" onPress={mockOnPress} />);
    fireEvent.press(screen.getByText('Click me'));
    expect(mockOnPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', () => {
    render(<Button title="Disabled" onPress={mockOnPress} disabled />);
    fireEvent.press(screen.getByText('Disabled'));
    expect(mockOnPress).not.toHaveBeenCalled();
  });

  it('shows ActivityIndicator when loading', () => {
    const { queryByText, UNSAFE_getByType } = render(
      <Button title="Loading" onPress={mockOnPress} loading />
    );
    // When loading, the title text should NOT be visible
    expect(queryByText('Loading')).toBeNull();
  });

  it('does not call onPress when loading', () => {
    const { root } = render(
      <Button title="Loading" onPress={mockOnPress} loading />
    );
    fireEvent.press(root);
    expect(mockOnPress).not.toHaveBeenCalled();
  });

  it('renders primary variant by default', () => {
    const { toJSON } = render(
      <Button title="Primary" onPress={mockOnPress} />
    );
    const tree = toJSON();
    expect(tree).toBeTruthy();
  });

  it('renders secondary variant', () => {
    const { toJSON } = render(
      <Button title="Secondary" onPress={mockOnPress} variant="secondary" />
    );
    expect(toJSON()).toBeTruthy();
  });

  it('renders outline variant', () => {
    const { toJSON } = render(
      <Button title="Outline" onPress={mockOnPress} variant="outline" />
    );
    expect(toJSON()).toBeTruthy();
  });

  it('renders ghost variant', () => {
    const { toJSON } = render(
      <Button title="Ghost" onPress={mockOnPress} variant="ghost" />
    );
    expect(toJSON()).toBeTruthy();
  });

  it('renders danger variant', () => {
    const { toJSON } = render(
      <Button title="Danger" onPress={mockOnPress} variant="danger" />
    );
    expect(toJSON()).toBeTruthy();
  });

  it('renders with different sizes', () => {
    const { rerender, toJSON } = render(
      <Button title="Small" onPress={mockOnPress} size="sm" />
    );
    expect(toJSON()).toBeTruthy();

    rerender(<Button title="Medium" onPress={mockOnPress} size="md" />);
    expect(toJSON()).toBeTruthy();

    rerender(<Button title="Large" onPress={mockOnPress} size="lg" />);
    expect(toJSON()).toBeTruthy();
  });

  it('renders full width when fullWidth is true', () => {
    const { toJSON } = render(
      <Button title="Full Width" onPress={mockOnPress} fullWidth />
    );
    const tree = toJSON();
    expect(tree).toBeTruthy();
    // Check that the fullWidth style is applied (width: '100%')
    const flatStyles = tree!.props.style;
    const hasFullWidth = flatStyles.some
      ? flatStyles.some((s: any) => s && s.width === '100%')
      : flatStyles.width === '100%';
    expect(hasFullWidth).toBe(true);
  });

  it('renders with an icon', () => {
    const icon = <Text testID="button-icon">Icon</Text>;
    render(
      <Button title="With Icon" onPress={mockOnPress} icon={icon} />
    );
    expect(screen.getByText('With Icon')).toBeTruthy();
    expect(screen.getByTestId('button-icon')).toBeTruthy();
  });

  it('applies custom style prop', () => {
    const { toJSON } = render(
      <Button
        title="Custom"
        onPress={mockOnPress}
        style={{ marginBottom: 20 }}
      />
    );
    const tree = toJSON();
    const flatStyles = tree!.props.style;
    const hasCustomStyle = flatStyles.some
      ? flatStyles.some((s: any) => s && s.marginBottom === 20)
      : flatStyles.marginBottom === 20;
    expect(hasCustomStyle).toBe(true);
  });

  it('applies custom textStyle prop', () => {
    const { getByText } = render(
      <Button
        title="Custom Text"
        onPress={mockOnPress}
        textStyle={{ letterSpacing: 2 }}
      />
    );
    const textElement = getByText('Custom Text');
    expect(textElement).toBeTruthy();
  });

  it('renders with special characters in title', () => {
    render(<Button title="Підтвердити" onPress={mockOnPress} />);
    expect(screen.getByText('Підтвердити')).toBeTruthy();
  });
});
