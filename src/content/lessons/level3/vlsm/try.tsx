import { useId, useState } from 'react';
import { parseCidr } from '@/netcore/cidr';
import { useCompactLayout } from '@/sim/useCompactLayout';
import {
  allocateVlsm,
  fixedLengthPlan,
  type VlsmRequest,
} from '@/netcore/vlsm';
import { PLAN_EXAMPLE, PLAN_PARENT } from './logic';
import { AddressBar } from './sim';
import lesson from './lesson.module.css';
import styles from './try.module.css';

const MAX_ROWS = 8;
const MIN_PREFIX = 16;
const MAX_PREFIX = 28;

type Row = { key: number; name: string; hosts: string };

const START_ROWS: Row[] = PLAN_EXAMPLE.map((r, i) => ({
  key: i,
  name: r.name,
  hosts: String(r.hosts),
}));

const num = (n: number): string => n.toLocaleString('en-US');

type Parsed =
  | { ok: true; parent: string; requests: VlsmRequest[] }
  | { ok: false; message: string };

function parseInputs(parentText: string, rows: Row[]): Parsed {
  const parent = parentText.trim();
  const cidr = parseCidr(parent);
  if (cidr === null) {
    return {
      ok: false,
      message:
        'That is not a network in CIDR form. Type an address, a slash and a prefix, for example 192.168.10.0/24.',
    };
  }
  if (cidr.prefix < MIN_PREFIX || cidr.prefix > MAX_PREFIX) {
    return {
      ok: false,
      message: `Use a prefix from /${String(MIN_PREFIX)} to /${String(MAX_PREFIX)} for the parent network.`,
    };
  }
  const requests: VlsmRequest[] = [];
  for (const [i, row] of rows.entries()) {
    if (row.name.trim() === '') {
      return { ok: false, message: `Row ${String(i + 1)} needs a name.` };
    }
    if (!/^[1-9][0-9]{0,9}$/.test(row.hosts.trim())) {
      return {
        ok: false,
        message: `Row ${String(i + 1)} needs a whole number of hosts from 1 up, for example 25.`,
      };
    }
    requests.push({ name: row.name.trim(), hosts: Number(row.hosts.trim()) });
  }
  return { ok: true, parent, requests };
}

function Verdict({ parsed }: { parsed: Parsed }) {
  if (!parsed.ok) return <p className={styles.verdict}>{parsed.message}</p>;
  const plan = allocateVlsm(parsed.parent, parsed.requests);
  if (!plan.ok) {
    return <p className={styles.verdict}>Does not fit: {plan.message}</p>;
  }
  const fixed = fixedLengthPlan(parsed.parent, parsed.requests);
  const blocks = plan.freeBlocks;
  const free =
    blocks.length === 0
      ? 'no space left free'
      : blocks.length <= 3
        ? `${blocks.join(' and ')} left free`
        : `${String(blocks.length)} free blocks left, the first at ${blocks[0] ?? ''}`;
  return (
    <>
      <p className={styles.verdict}>
        Fits: {plan.allocations.length} subnets placed, {free},{' '}
        {num(plan.totalWasted)} usable addresses not needed yet.
      </p>
      {fixed === null ? null : (
        <p>
          With one size for every subnet you would need {fixed.subnetsNeeded}{' '}
          blocks of /{fixed.prefix}, and the parent holds{' '}
          {num(fixed.subnetsAvailable)} of them:{' '}
          {fixed.fits ? 'that would fit.' : 'that does not fit.'}
        </p>
      )}
    </>
  );
}

function PlanTable({ parsed }: { parsed: Parsed }) {
  if (!parsed.ok) return null;
  const plan = allocateVlsm(parsed.parent, parsed.requests);
  if (!plan.ok || plan.allocations.length === 0) return null;
  return (
    <div data-prose="">
      <table className={lesson.table}>
        <caption>The plan, largest block first</caption>
        <thead>
          <tr>
            <th scope="col">Subnet</th>
            <th scope="col">Needs</th>
            <th scope="col">Network</th>
            <th scope="col">Usable range</th>
            <th scope="col">Broadcast</th>
            <th scope="col">Usable</th>
          </tr>
        </thead>
        <tbody>
          {plan.allocations.map((a, i) => (
            <tr key={`${a.name}-${String(i)}`}>
              <th scope="row">{a.name}</th>
              <td data-label="Needs">{num(a.hosts)}</td>
              <td data-label="Network">{a.cidr}</td>
              <td data-label="Usable range">
                {a.firstHost} to {a.lastHost}
              </td>
              <td data-label="Broadcast">{a.broadcast}</td>
              <td data-label="Usable">{num(a.usableHosts)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Try it: plan your own subnets. Nothing is saved or shared. */
export function Planner() {
  const id = useId();
  const compact = useCompactLayout();
  const [parentText, setParentText] = useState(PLAN_PARENT);
  const [rows, setRows] = useState<Row[]>(START_ROWS);
  const [nextKey, setNextKey] = useState(START_ROWS.length);
  const parsed = parseInputs(parentText, rows);
  const plan = parsed.ok ? allocateVlsm(parsed.parent, parsed.requests) : null;

  const update = (key: number, patch: Partial<Row>) => {
    setRows((list) =>
      list.map((r) => (r.key === key ? { ...r, ...patch } : r)),
    );
  };

  return (
    <div className={styles.card}>
      <h3 className={styles.title}>Plan your own subnets</h3>
      <p>
        Type a parent network and what each subnet needs. The planner sorts the
        needs, rounds each one up to a block and places the blocks largest
        first. Nothing you type leaves this page.
      </p>
      <div className={styles.field}>
        <label htmlFor={`${id}-parent`}>Parent network (/16 to /28)</label>
        <input
          id={`${id}-parent`}
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={parentText}
          onChange={(e) => {
            setParentText(e.target.value);
          }}
        />
      </div>
      <ul className={styles.rows} aria-label="Subnets to plan">
        {rows.map((row, i) => (
          <li key={row.key} className={styles.row}>
            <div className={styles.field}>
              <label htmlFor={`${id}-n${String(row.key)}`}>
                Name of subnet {i + 1}
              </label>
              <input
                id={`${id}-n${String(row.key)}`}
                type="text"
                autoComplete="off"
                maxLength={20}
                value={row.name}
                onChange={(e) => {
                  update(row.key, { name: e.target.value });
                }}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor={`${id}-h${String(row.key)}`}>
                Hosts for subnet {i + 1}
              </label>
              <input
                id={`${id}-h${String(row.key)}`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={row.hosts}
                onChange={(e) => {
                  update(row.key, { hosts: e.target.value });
                }}
              />
            </div>
            <button
              type="button"
              className={styles.button}
              disabled={rows.length <= 1}
              aria-label={`Remove subnet ${String(i + 1)}`}
              onClick={() => {
                setRows((list) => list.filter((r) => r.key !== row.key));
              }}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.button}
          disabled={rows.length >= MAX_ROWS}
          onClick={() => {
            setRows((list) => [
              ...list,
              {
                key: nextKey,
                name: `S${String(list.length + 1)}`,
                hosts: '10',
              },
            ]);
            setNextKey((k) => k + 1);
          }}
        >
          Add a subnet
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            setParentText(PLAN_PARENT);
            setRows(START_ROWS);
            setNextKey(START_ROWS.length);
          }}
        >
          Reset to the lesson example
        </button>
      </div>
      <div role="status" className={styles.result}>
        <Verdict parsed={parsed} />
      </div>
      {parsed.ok && plan?.ok ? (
        <>
          <AddressBar
            allocations={plan.allocations}
            parent={parsed.parent}
            focus={null}
            compact={compact}
          />
          <PlanTable parsed={parsed} />
        </>
      ) : null}
    </div>
  );
}

/** The try-it part of the lesson. */
export function TryIt() {
  return (
    <>
      <Planner />
      <p className={styles.caveat}>
        A real address plan also leaves room to grow and counts the router
        interface that sits in each subnet as one more host. Those are choices
        for you to make; the planner only does the arithmetic.
      </p>
    </>
  );
}
