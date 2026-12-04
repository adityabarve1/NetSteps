import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

type User = ReturnType<typeof userEvent.setup>;

async function answerAll(user: User, wrongFirst = false) {
  for (let i = 0; i < 6; i += 1) {
    await user.selectOptions(
      select(i),
      wrongFirst && i === 0 ? '1' : rightLayer(i),
    );
  }
}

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

  it('waits until every item has a layer, then gives the verdict', async () => {
    const user = userEvent.setup();
    render(<SortIntoLayers />);
    for (let i = 0; i < 5; i += 1) {
      await user.selectOptions(select(i), rightLayer(i));
    }
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 item still needs a layer.',
    );
    await user.selectOptions(select(5), rightLayer(5));
    expect(screen.getByRole('status')).toHaveTextContent(
      'All in the right layer',
    );
  });

  it('says how many to fix and names the right layer for each wrong item', async () => {
    const user = userEvent.setup();
    render(<SortIntoLayers />);
    // Everything at layer 4: UDP and the port number are right, four are wrong.
    for (let i = 0; i < 6; i += 1) await user.selectOptions(select(i), '4');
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

  it('going back to "Choose a layer" removes the verdict again', async () => {
    const user = userEvent.setup();
    render(<SortIntoLayers />);
    await answerAll(user);
    expect(screen.getByRole('status')).toHaveTextContent('All in the right');
    await user.selectOptions(select(2), '');
    expect(screen.getByRole('status')).toHaveTextContent(
      '1 item still needs a layer.',
    );
  });

  it('every select offers the seven layers by number and name', () => {
    render(<SortIntoLayers />);
    const options = Array.from(select(0).querySelectorAll('option')).map(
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

  it('is reachable from the keyboard: Tab visits the six selects in order', async () => {
    const user = userEvent.setup();
    render(<SortIntoLayers />);
    for (let i = 0; i < 6; i += 1) {
      await user.tab();
      expect(select(i)).toHaveFocus();
    }
    // Each select has its item as its accessible name.
    expect(select(0)).toHaveAccessibleName('A web page request (HTTP)');
    expect(select(3)).toHaveAccessibleName('A MAC address');
  });

  it('uses native selects that keyboard users can operate', async () => {
    const user = userEvent.setup();
    render(<SortIntoLayers />);
    // user-event cannot simulate a browser's own arrow-key and type-ahead
    // handling of a native <select>, so check what we control: each is a real,
    // enabled select in the tab order, and a change made while it has focus
    // (the keyboard path ends in the same change event) updates the verdict.
    for (const s of selects()) {
      expect(s).toBeEnabled();
      expect(s).not.toHaveAttribute('tabindex', '-1');
    }
    await user.tab();
    expect(select(0)).toHaveFocus();
    await user.selectOptions(select(0), '7');
    expect(select(0)).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent(
      '5 items still need a layer.',
    );
  });

  it('has no axe violations, before and after a verdict', async () => {
    const user = userEvent.setup();
    const { container } = render(<SortIntoLayers />);
    expect(await axe(container)).toHaveNoViolations();
    await answerAll(user, true);
    expect(screen.getByRole('status')).toHaveTextContent('1 to fix');
    expect(await axe(container)).toHaveNoViolations();
  });
});
