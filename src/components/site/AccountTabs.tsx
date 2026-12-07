'use client';

import { useState } from 'react';

export interface AccountData {
  name: string;
  hairId: string | null;
  tokens: { tok: string; label: string }[];
  story: string[];
  resultHref: string | null;
  routine: string[];
  reorderHref: string | null;
  lastOrder: { number: number; date: string; total: string; items: string[] } | null;
  fittingHref: string;
}

/** My account: My Hair Identity, Reorder, Reformulate. */
export default function AccountTabs({ t, d }: { t: Record<string, string>; d: AccountData }) {
  const tabs = ['identity', 'reorder', 'reformulate'] as const;
  const [tab, setTab] = useState<(typeof tabs)[number]>('identity');
  return (
    <div className="acct">
      <div className="acct-tabs" role="tablist" aria-label={t['account.title']}>
        {tabs.map((k) => (
          <button key={k} role="tab" id={`acct-tab-${k}`} aria-selected={tab === k} aria-controls={`acct-panel-${k}`} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {t[`account.tab_${k}`]}
          </button>
        ))}
      </div>

      {(
        <section role="tabpanel" id="acct-panel-identity" aria-labelledby="acct-tab-identity" className="acct-panel" hidden={tab !== 'identity'}>
          {d.hairId ? (
            <>
              <ol className="r-code" dir="ltr">
                {d.tokens.map((x, i) => (
                  <li key={i}>
                    <b>{x.tok}</b>
                    <span>{x.label}</span>
                  </li>
                ))}
              </ol>
              <div className="r-story-text">
                {d.story.map((p, i) => (
                  <p key={i} className={i === 0 ? 'r-story-open' : undefined}>
                    {p}
                  </p>
                ))}
              </div>
              {d.routine.length > 0 && (
                <>
                  <h3>{t['account.your_routine']}</h3>
                  <ul className="acct-list">
                    {d.routine.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </>
              )}
              {d.resultHref && (
                <a className="r-link" href={d.resultHref}>
                  {t['account.full_result']}
                </a>
              )}
            </>
          ) : (
            <p className="r-lede">{t['account.no_identity']}</p>
          )}
        </section>
      )}

      {(
        <section role="tabpanel" id="acct-panel-reorder" aria-labelledby="acct-tab-reorder" className="acct-panel" hidden={tab !== 'reorder'}>
          {d.lastOrder ? (
            <div className="acct-card">
              <span className="a-eyebrow">
                {t['account.last_order']} #{d.lastOrder.number} · <span dir="ltr">{d.lastOrder.date}</span>
              </span>
              <ul className="acct-list">
                {d.lastOrder.items.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="r-lede">{t['account.no_orders']}</p>
          )}
          {d.reorderHref && (
            <div className="j-actions">
              <a className="a-btn" href={d.reorderHref}>
                {t['account.reorder_go']} <span aria-hidden="true">↗</span>
              </a>
            </div>
          )}
          <p className="j-mute j-small">{t['account.reorder_note']}</p>
        </section>
      )}

      {(
        <section role="tabpanel" id="acct-panel-reformulate" aria-labelledby="acct-tab-reformulate" className="acct-panel" hidden={tab !== 'reformulate'}>
          <h3>{t['account.reformulate_title']}</h3>
          <p className="r-lede">{t['account.reformulate_body']}</p>
          <div className="j-actions">
            <a className="a-btn" href={d.fittingHref}>
              {t['account.reformulate_go']} <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>
      )}

      <button
        className="j-link acct-out"
        onClick={async () => {
          await fetch('/api/account', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) });
          window.location.reload();
        }}
      >
        {t['account.sign_out']}
      </button>
    </div>
  );
}
