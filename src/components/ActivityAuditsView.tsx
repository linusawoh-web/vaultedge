import React, { useState } from 'react';
import { useVault } from '../context/VaultContext';
import { AppShell } from './AppShell';

export const ActivityAuditsView: React.FC = () => {
  const { auditLog, dataLoading, vaultReady, navigate } = useVault();
  const [filter, setFilter] = useState<'all' | 'confirmed' | 'security'>('all');

  const filteredLogs = auditLog.filter((entry) => {
    if (filter === 'confirmed') return entry.tone === 'emerald';
    if (filter === 'security') {
      return (
        entry.tone !== 'emerald' ||
        entry.event.toLowerCase().includes('shard') ||
        entry.event.toLowerCase().includes('recovery') ||
        entry.event.toLowerCase().includes('guardian') ||
        entry.event.toLowerCase().includes('mpc')
      );
    }
    return true;
  });

  return (
    <AppShell title="Activity & Audits" activeNav="audits">
      <main className="flex-1 p-4 sm:p-gutter-lg lg:p-gutter-xl max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
              Vault Activity &amp; Security Audits
            </h2>
            <p className="font-body text-body-md text-on-surface-muted">
              Your complete receipt history for every deposit, stake, yield claim, Send transfer, and shard update.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('recovery-walkthrough')}
            className="min-h-[44px] px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 self-start md:self-auto whitespace-nowrap shrink-0"
          >
            Open recovery wizard
          </button>
        </section>

        {/* Independent Security Audits Summary */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
          <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-title text-title-md text-on-surface">CertiK Formal Audit</span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-container text-on-emerald-container font-label text-label-sm">
                Passed · 0 Critical
              </span>
            </div>
            <span className="font-body text-body-sm text-on-surface-muted">
              Staking vault isolation adapters &amp; timelock settlement contracts verified.
            </span>
          </article>

          <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-title text-title-md text-on-surface">Trail of Bits MPC Review</span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-container text-on-emerald-container font-label text-label-sm">
                Verified
              </span>
            </div>
            <span className="font-body text-body-sm text-on-surface-muted">
              2-of-3 threshold signature ceremony and zero-knowledge shard proofs validated.
            </span>
          </article>

          <article className="bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-title text-title-md text-on-surface">On-Chain Proof of Reserve</span>
              <span className="px-2.5 py-0.5 rounded-full bg-vault-blue-container text-on-vault-blue-container font-label text-label-sm">
                100% Solvency
              </span>
            </div>
            <span className="font-body text-body-sm text-on-surface-muted">
              Every vault position maps 1:1 to isolated validator contracts on-chain.
            </span>
          </article>
        </section>

        {/* Filterable User Vault Ledger */}
        <article className="bg-surface border border-border rounded-md overflow-hidden">
          <header className="px-gutter-lg py-gutter-md border-b border-border flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <h3 className="font-title text-title-lg text-on-surface">Personal Vault Activity Ledger</h3>
              <p className="font-body text-body-sm text-on-surface-muted">
                Real-time record scoped strictly to your Webthreeledgerbackup account
              </p>
            </div>

            <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-surface-subtle border border-border rounded w-full sm:w-auto">
              {(
                [
                  { id: 'all', label: 'All Events' },
                  { id: 'confirmed', label: 'Confirmed' },
                  { id: 'security', label: 'Security' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-sm font-label text-label-sm sm:text-label-md transition-colors ${
                    filter === tab.id
                      ? 'bg-surface text-on-surface border border-border'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </header>

          {dataLoading || !vaultReady ? (
            <div className="p-gutter-lg flex flex-col gap-gutter-sm" aria-busy="true">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-10 bg-surface-subtle rounded animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              {/* Mobile Ledger Cards */}
              <div className="md:hidden p-4 flex flex-col gap-2.5">
                {filteredLogs.length === 0 ? (
                  <p className="py-6 text-center font-body text-body-sm text-on-surface-muted">
                    No activity events recorded yet for this filter.
                  </p>
                ) : (
                  filteredLogs.map((row) => (
                    <div key={row.id} className="bg-canvas border border-border rounded-md p-3.5 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {row.timestampUtc}
                        </span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                            row.tone === 'emerald'
                              ? 'bg-emerald-container text-on-emerald-container'
                              : row.tone === 'amber'
                                ? 'bg-amber-container text-on-amber-container'
                                : 'bg-alert-red-container text-on-alert-red-container'
                          }`}
                        >
                          {row.status}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-on-surface">{row.event}</p>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-on-surface-muted">{row.signers}</span>
                        <span className="font-mono text-vault-blue">{row.txHash}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Ledger Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-surface-subtle border-b border-border">
                      <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-on-surface-muted">
                        Timestamp (UTC)
                      </th>
                      <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-on-surface-muted">
                        Event
                      </th>
                      <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-on-surface-muted">
                        Authorization
                      </th>
                      <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-on-surface-muted">
                        Tx Hash
                      </th>
                      <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-on-surface-muted text-right">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-gutter-lg py-8 text-center font-body text-body-sm text-on-surface-muted">
                          No activity events recorded yet for this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredLogs.map((row) => (
                        <tr key={row.id} className="hover:bg-canvas transition-colors">
                          <td className="px-gutter-lg py-3.5 font-mono text-mono-sm text-on-surface-muted tabular-nums">
                            {row.timestampUtc}
                          </td>
                          <td className="px-gutter-md py-3.5 font-body text-body-sm text-on-surface">{row.event}</td>
                          <td className="px-gutter-md py-3.5 font-mono text-mono-sm text-on-surface tabular-nums">
                            {row.signers}
                          </td>
                          <td className="px-gutter-md py-3.5 font-mono text-mono-sm text-vault-blue tabular-nums">
                            {row.txHash}
                          </td>
                          <td className="px-gutter-lg py-3.5 text-right">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${
                                row.tone === 'emerald'
                                  ? 'bg-emerald-container text-on-emerald-container'
                                  : row.tone === 'amber'
                                    ? 'bg-amber-container text-on-amber-container'
                                    : 'bg-alert-red-container text-on-alert-red-container'
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </article>
      </main>
    </AppShell>
  );
};
