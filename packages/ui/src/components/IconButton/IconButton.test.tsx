import { Text as RNText } from 'react-native';

import { fireEvent, render, screen } from '@testing-library/react-native';

import type { IconGlyphProps } from '../Icon';

import { IconButton } from './IconButton';

function FakeGlyph(props: IconGlyphProps) {
  return <RNText testID="glyph">{JSON.stringify(props)}</RNText>;
}

const HIDDEN = { includeHiddenElements: true };

describe('IconButton', () => {
  it('is a button named by its label, because the icon has no text', () => {
    render(<IconButton icon={FakeGlyph} label="Save location" />);

    expect(
      screen.getByRole('button', { name: 'Save location' })
    ).toBeOnTheScreen();
  });

  it('calls onPress', () => {
    const onPress = jest.fn();
    render(<IconButton icon={FakeGlyph} label="Share" onPress={onPress} />);

    fireEvent.press(screen.getByRole('button', { name: 'Share' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', () => {
    const onPress = jest.fn();
    render(
      <IconButton icon={FakeGlyph} label="Share" onPress={onPress} disabled />
    );

    fireEvent.press(screen.getByRole('button', { name: 'Share' }));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Share' })).toBeDisabled();
  });

  it('exposes the on/off state and fills the icon while active', () => {
    render(<IconButton icon={FakeGlyph} label="Saved" active solid />);

    expect(screen.getByRole('button', { name: 'Saved' })).toBeSelected();
    const props = JSON.parse(
      screen.getByTestId('glyph', HIDDEN).props.children as string
    );
    expect(props).toMatchObject({ fillOpacity: 1 });
  });
});
