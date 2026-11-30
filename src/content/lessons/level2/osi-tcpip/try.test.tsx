import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { LAYER_ITEMS, TRY_ITEMS } from './logic';
import { SortIntoLayers } from './try';

const selects = () => screen.getAllByRole('combobox');
const select = (i: number): HTMLElement => {
  const s = selects()[i];
  if (s === undefined) throw new Error(`no select ${String(i)}`);
  return s;
};
const rightLayer = (i: number) =>
  String(LAYER_ITEMS.find((l) => l.item === TRY_ITEMS[i])?.osi ?? 0);

describe('SortIntoLayers (try-it)', () => {
  it('starts with six empty selects and no verdict yet', () => {
    render(<SortIntoLayers />);
    expect(selects()).toHaveLength(6);
    for (const s of selects()) {
      expect(s).toHaveValue('');
      expect(s.tagName).toBe('SELECT');
    }
    expect(screen.getByRole('status')).toHaveTextContent(
      '6 items still need a layer.',
    );
  });

  it('waits until every item has a layer, then gives the verdict', () => {
    render(<SortIntoLayers />);
    selects().forEach((s, i) => {
      if (i < 5) fireEvent.change(s, { target: { value: rightLayer(i) } });
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 item still needs a layer.',
    );
    fireEvent.change(select(5), {
      target: { value: rightLayer(5) },
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      'All in the right layer',
    );
  });

  it('says how many to fix and names the right layer for each wrong item', () => {
    render(<SortIntoLayers />);
    // Everything at layer 4: UDP and the port number are right, four are wrong.
    for (const s of selects()) fireEvent.change(s, { target: { value: '4' } });
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('4 to fix');
    expect(status).toHaveTextContent(
      'A MAC address belongs at layer 2, Data link, not layer 4, Transport.',
    );
    expect(status).toHaveTextContent(
      'Voltage on a copper cable belongs at layer 1, Physical, not layer 4, Transport.',
    );
    expect(status).not.toHaveTextContent(/UDP belongs at/);
    expect(status).not.toHaveTextContent(/A port number belongs at/);
  });

  it('going back to "Choose a layer" removes the verdict again', () => {
    render(<SortIntoLayers />);
    selects().forEach((s, i) => {
      fireEvent.change(s, { target: { value: rightLayer(i) } });
    });
    expect(screen.getByRole('status')).toHaveTextContent('All in the right');
    fireEvent.change(select(2), { target: { value: '' } });
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 item still needs a layer.',
    );
  });

  it('every select offers the seven layers by number and name', () => {
    render(<SortIntoLayers />);
    const first = select(0);
    const options = Array.from(first.querySelectorAll('option')).map(
      (o) => o.textContent,
    );
    expect(options).toEqual([
      'Choose a layer',
      '7. Application',
      '6. Presentation',
      '5. Session',
      '4. Transport',
      '3. Network',
      '2. Data link',
      '1. Physical',
    ]);
  });

  it('has no axe violations, before and after a verdict', async () => {
    const { container } = render(<SortIntoLayers />);
    expect(await axe(container)).toHaveNoViolations();
    selects().forEach((s, i) => {
      fireEvent.change(s, { target: { value: i === 0 ? '1' : rightLayer(i) } });
    });
    expect(await axe(container)).toHaveNoViolations();
  });
});
