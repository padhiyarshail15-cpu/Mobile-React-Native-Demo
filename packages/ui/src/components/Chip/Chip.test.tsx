import { Text as RNText } from 'react-native';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { Chip } from './Chip';

function FakeGlyph() {
  return <RNText testID="glyph">icon</RNText>;
}

describe('Chip', () => {
  it('renders its label as a button', () => {
    render(<Chip label="Popular" />);

    expect(screen.getByRole('button', { name: 'Popular' })).toBeOnTheScreen();
  });

  it('shows an icon beside the label without changing the button name', () => {
    render(<Chip label="History" icon={FakeGlyph} />);

    expect(
      screen.getByTestId('glyph', { includeHiddenElements: true })
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'History' })).toBeOnTheScreen();
  });

  it('exposes the selected state', () => {
    render(<Chip label="Popular" selected />);

    expect(screen.getByRole('button')).toBeSelected();
  });

  it('calls onPress when pressed', () => {
    const onPress = jest.fn();
    render(<Chip label="Popular" onPress={onPress} />);

    fireEvent.press(screen.getByRole('button', { name: 'Popular' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not respond when disabled', () => {
    const onPress = jest.fn();
    render(<Chip label="Popular" disabled onPress={onPress} />);

    expect(screen.getByRole('button')).toBeDisabled();
    fireEvent.press(screen.getByRole('button', { name: 'Popular' }));

    expect(onPress).not.toHaveBeenCalled();
  });
});
