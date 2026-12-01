import { fireEvent, render, screen } from '@testing-library/react-native';

import { PeriodControls } from '../src/features/climate/components/PeriodControls';
import { DEFAULT_PERIOD } from '../src/features/climate/periodRange';
import type { PeriodSelection } from '../src/features/climate/periodRange';

function renderControls(
  selection: PeriodSelection = DEFAULT_PERIOD,
  message: string | null = null
) {
  const onChange = jest.fn();
  render(
    <PeriodControls
      selection={selection}
      onChange={onChange}
      message={message}
    />
  );
  return { onChange };
}

describe('PeriodControls', () => {
  it('Monthly selects the 1Y range', () => {
    const { onChange } = renderControls();

    fireEvent.press(screen.getByRole('button', { name: 'Monthly' }));
    expect(onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_PERIOD,
      chip: '1Y',
    });
  });

  it('Yearly leaves 1Y for the default yearly range', () => {
    const { onChange } = renderControls({ ...DEFAULT_PERIOD, chip: '1Y' });

    fireEvent.press(screen.getByRole('button', { name: 'Yearly' }));
    expect(onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_PERIOD,
      chip: DEFAULT_PERIOD.chip,
    });
  });

  it('keeps the chosen yearly range when Yearly is pressed again', () => {
    const { onChange } = renderControls({ ...DEFAULT_PERIOD, chip: 'All' });

    fireEvent.press(screen.getByRole('button', { name: 'Yearly' }));
    expect(onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_PERIOD,
      chip: 'All',
    });
  });

  it('picks a range chip, which also leaves the monthly view', () => {
    const { onChange } = renderControls({ ...DEFAULT_PERIOD, chip: '1Y' });

    fireEvent.press(screen.getByRole('button', { name: '5Y' }));
    expect(onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_PERIOD,
      chip: '5Y',
    });
  });

  it('shows the From and To inputs only for Custom', () => {
    renderControls();
    expect(screen.queryByLabelText('From year')).not.toBeOnTheScreen();

    renderControls({ ...DEFAULT_PERIOD, chip: 'Custom' });
    expect(screen.getByLabelText('From year')).toBeOnTheScreen();
    expect(screen.getByLabelText('To year')).toBeOnTheScreen();
  });

  it('sends typed custom years back to the parent', () => {
    const { onChange } = renderControls({
      ...DEFAULT_PERIOD,
      chip: 'Custom',
    });

    fireEvent.changeText(screen.getByLabelText('From year'), '1990');
    expect(onChange).toHaveBeenLastCalledWith({
      ...DEFAULT_PERIOD,
      chip: 'Custom',
      customFrom: '1990',
    });
  });

  it('shows the message when there is one', () => {
    renderControls(
      { ...DEFAULT_PERIOD, chip: 'Custom' },
      'Enter a From and To year.'
    );

    expect(screen.getByText('Enter a From and To year.')).toBeOnTheScreen();
  });
});
