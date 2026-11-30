import { Text as RNText } from 'react-native';

import { render, screen } from '@testing-library/react-native';

import { colors } from '../../theme';

import { Icon } from './Icon';
import type { IconGlyphProps } from './Icon';

// A stand-in for a Lucide icon: it prints the props it received.
function FakeGlyph(props: IconGlyphProps) {
  return <RNText testID="glyph">{JSON.stringify(props)}</RNText>;
}

// The icon is hidden from the accessibility tree on purpose, so the query must include hidden elements.
const HIDDEN = { includeHiddenElements: true };

const propsOf = () =>
  JSON.parse(screen.getByTestId('glyph', HIDDEN).props.children as string);

describe('Icon', () => {
  it('draws the given icon as an outline with the default size and colour', () => {
    render(<Icon icon={FakeGlyph} />);

    expect(propsOf()).toEqual({
      size: 20,
      color: colors.text,
      strokeWidth: 2,
      fill: 'none',
    });
  });

  it('passes size and colour through', () => {
    render(<Icon icon={FakeGlyph} size={28} color={colors.primary} />);

    expect(propsOf()).toMatchObject({ size: 28, color: colors.primary });
  });

  it('tints the inside with its own colour when active', () => {
    render(<Icon icon={FakeGlyph} color={colors.primary} active />);

    expect(propsOf()).toMatchObject({
      fill: colors.primary,
      fillOpacity: 0.2,
    });
  });

  it('fills the icon solid when asked, for a saved heart', () => {
    render(<Icon icon={FakeGlyph} color={colors.primary} active solid />);

    expect(propsOf()).toMatchObject({
      fill: colors.primary,
      fillOpacity: 1,
    });
  });

  it('is hidden from screen readers, because the parent carries the name', () => {
    render(<Icon icon={FakeGlyph} />);

    expect(screen.queryByTestId('glyph')).toBeNull();
    expect(screen.getByTestId('glyph', HIDDEN)).toBeOnTheScreen();
  });
});
