import { useId, useState } from 'react';
import { canAddRoute, type RouterAction } from '@/labs/builderRouter';
import { PanelField } from '@/labs/PanelField';
import { ignoredRouteMessage, parseMetric } from '@/labs/routerText';
import { parseIPv4, parseMask } from '@/netcore/ipv4';
import type { Device, Network } from '@/netcore/network';
import { buildRoutingTable } from '@/netcore/routing';
import buttons from './BuilderLab.module.css';
import styles from './RouterPanel.module.css';

type RouterRoutesProps = {
  net: Network;
  router: Device;
  onChange: (action: RouterAction) => void;
};

const BLANK = { dest: '', mask: '', nextHop: '', metric: '' };

/** The static routes of one router: the list (with "not installed" reasons) and an "Add route" row. */
export function RouterRoutes({ net, router, onChange }: RouterRoutesProps) {
  const base = useId();
  const [draft, setDraft] = useState(BLANK);
  const [problem, setProblem] = useState<string | null>(null);
  const routes = router.routes ?? [];
  const ignored = buildRoutingTable(net, router.id).ignored;
  const problemId = `${base}-problem`;

  function addRoute() {
    const metric = parseMetric(draft.metric);
    const route = {
      dest: draft.dest.trim(),
      mask: draft.mask.trim(),
      nextHop: draft.nextHop.trim(),
      ...(metric === undefined ? {} : { metric }),
    };
    const why = canAddRoute(net, router.id, route);
    setProblem(why);
    if (why !== null) return;
    onChange({ type: 'addRoute', deviceId: router.id, route });
    setDraft(BLANK);
  }

  const set = (key: keyof typeof BLANK) => (value: string) => {
    setDraft({ ...draft, [key]: value });
    setProblem(null);
  };
  const addressHint =
    'That is not a valid IPv4 address yet. Use four numbers from 0 to 255 with dots between them.';

  return (
    <section className={styles.section} aria-labelledby={`${base}-title`}>
      <h4 id={`${base}-title`} className={styles.sectionTitle}>
        Static routes
      </h4>
      {routes.length === 0 ? (
        <p className={buttons.note}>No static routes yet.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption>{`Static routes on ${router.name}`}</caption>
            <thead>
              <tr>
                <th scope="col">Destination</th>
                <th scope="col">Mask</th>
                <th scope="col">Next hop</th>
                <th scope="col">Metric</th>
                <th scope="col">Status</th>
                <th scope="col">Remove</th>
              </tr>
            </thead>
            <tbody>
              {routes.map((route) => {
                const miss = ignored.find((i) => i.route.id === route.id);
                const statusId = `${base}-${route.id}-status`;
                return (
                  <tr key={route.id}>
                    <td data-label="Destination">{route.dest}</td>
                    <td data-label="Mask">{route.mask}</td>
                    <td data-label="Next hop">{route.nextHop}</td>
                    <td data-label="Metric">{route.metric ?? 1}</td>
                    <td
                      id={statusId}
                      data-label="Status"
                      className={
                        miss === undefined
                          ? styles.installed
                          : styles.notInstalled
                      }
                    >
                      {miss === undefined
                        ? 'Installed'
                        : `Not installed. ${ignoredRouteMessage(miss)}`}
                    </td>
                    <td data-label="Remove">
                      <button
                        type="button"
                        className={buttons.button}
                        aria-describedby={statusId}
                        onClick={() => {
                          onChange({
                            type: 'removeRoute',
                            deviceId: router.id,
                            routeId: route.id,
                          });
                        }}
                      >
                        {`Remove route to ${route.dest} ${route.mask}`}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className={styles.fields}>
        <PanelField
          label="Destination network"
          value={draft.dest}
          example="10.1.0.0"
          invalidHint={addressHint}
          valid={(v) => parseIPv4(v.trim()) !== null}
          describedBy={problem === null ? undefined : problemId}
          onChange={set('dest')}
        />
        <PanelField
          label="Route mask"
          value={draft.mask}
          example="255.255.0.0 or /16"
          invalidHint="That is not a valid subnet mask yet. Try 255.255.0.0 or /16."
          valid={(v) => parseMask(v.trim()) !== null}
          describedBy={problem === null ? undefined : problemId}
          onChange={set('mask')}
        />
        <PanelField
          label="Next hop"
          value={draft.nextHop}
          example="192.168.1.254"
          invalidHint={addressHint}
          valid={(v) => parseIPv4(v.trim()) !== null}
          describedBy={problem === null ? undefined : problemId}
          onChange={set('nextHop')}
        />
        <PanelField
          label="Metric (optional)"
          value={draft.metric}
          example="1"
          invalidHint="The metric is a whole number from 0 to 9999."
          valid={(v) => !Number.isNaN(parseMetric(v))}
          describedBy={problem === null ? undefined : problemId}
          onChange={set('metric')}
        />
      </div>
      {problem === null ? null : (
        <p id={problemId} className={buttons.fieldError}>
          {problem}
        </p>
      )}
      <button
        type="button"
        className={buttons.button}
        aria-describedby={problem === null ? undefined : problemId}
        onClick={addRoute}
      >
        Add route
      </button>
    </section>
  );
}
