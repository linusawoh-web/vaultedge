import React, { useState } from 'react';
import { AssetSymbol, useVault } from '../context/VaultContext';
import { VaultLogo } from './VaultLogo';

export const AdminSecOpsView: React.FC = () => {
  const {
    vaults,
    recoveryItems,
    protocolAuditLog,
    protocolPaused,
    companyTreasuryAddress,
    treasuryNetworkLabel,
    treasuryDeposits,
    seedRecoveries,
    isAdmin,
    updatePoolApy,
    updateCompanyTreasury,
    freezeRecoveryItem,
    toggleProtocolPause,
    openProfileSection,
    navigate,
    showToast,
  } = useVault();

  const [activeSection, setActiveSection] = useState<string>('protocol-overview');
  const [seedSearch, setSeedSearch] = useState('');
  const [seedWordFilter, setSeedWordFilter] = useState<'all' | 12 | 24>('all');
  const [revealedSeedIds, setRevealedSeedIds] = useState<Record<string, boolean>>({});

  const [treasuryAddrInput, setTreasuryAddrInput] = useState(companyTreasuryAddress);
  const [treasuryNetInput, setTreasuryNetInput] = useState(treasuryNetworkLabel);
  const [treasuryError, setTreasuryError] = useState('');
  const [savingTreasury, setSavingTreasury] = useState(false);

  const [apyInputs, setApyInputs] = useState<Record<AssetSymbol, string>>({
    ETH: `${vaults.find((v) => v.symbol === 'ETH')?.apy.toFixed(1) ?? '7.8'}%`,
    SOL: `${vaults.find((v) => v.symbol === 'SOL')?.apy.toFixed(1) ?? '8.4'}%`,
    USDC: `${vaults.find((v) => v.symbol === 'USDC')?.apy.toFixed(1) ?? '5.6'}%`,
  });

  const [savedPool, setSavedPool] = useState<AssetSymbol | null>(null);

  React.useEffect(() => {
    setTreasuryAddrInput(companyTreasuryAddress);
    setTreasuryNetInput(treasuryNetworkLabel);
  }, [companyTreasuryAddress, treasuryNetworkLabel]);

  React.useEffect(() => {
    setApyInputs({
      ETH: `${vaults.find((v) => v.symbol === 'ETH')?.apy.toFixed(1) ?? '7.8'}%`,
      SOL: `${vaults.find((v) => v.symbol === 'SOL')?.apy.toFixed(1) ?? '8.4'}%`,
      USDC: `${vaults.find((v) => v.symbol === 'USDC')?.apy.toFixed(1) ?? '5.6'}%`,
    });
  }, [vaults]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-canvas text-on-surface flex items-center justify-center p-gutter-lg">
        <article className="bg-surface border border-border rounded-md max-w-md w-full p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-sm text-vault-blue">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              lock
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">
              SecOps Access Restricted
            </h1>
          </div>
          <p className="font-body text-body-sm text-on-surface-muted">
            The Security Operations console is restricted to verified Webthreeledgerbackup multisig operators. Your personal account and public audit reports remain accessible from your dashboard.
          </p>
          <div className="flex items-center justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => openProfileSection('activity')}
              className="px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
            >
              View Activity &amp; Audits
            </button>
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
            >
              Return to My Vault
            </button>
          </div>
        </article>
      </div>
    );
  }

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePoolUpdate = async (symbol: AssetSymbol) => {
    const raw = apyInputs[symbol].replace('%', '').trim();
    const numeric = parseFloat(raw);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      showToast('Invalid APY value', 'Enter any positive percentage greater than 0%', 'red');
      return;
    }
    const res = await updatePoolApy(symbol, numeric);
    if (res.ok) {
      setApyInputs((prev) => ({ ...prev, [symbol]: `${numeric.toFixed(1)}%` }));
      setSavedPool(symbol);
      setTimeout(() => setSavedPool(null), 1500);
    }
  };

  const handleTreasurySave = async (e: React.FormEvent) => {
    e.preventDefault();
    setTreasuryError('');
    setSavingTreasury(true);
    const res = await updateCompanyTreasury(treasuryAddrInput, treasuryNetInput);
    setSavingTreasury(false);
    if (!res.ok && res.error) {
      setTreasuryError(res.error);
    }
  };

  const totalTreasuryInflow = treasuryDeposits.reduce((sum, d) => sum + d.usdAmount, 0);
  const highRiskCount = recoveryItems.filter((r) => r.riskTone === 'red' && !r.frozen).length;

  const filteredSeedRecoveries = seedRecoveries.filter((item) => {
    if (seedWordFilter !== 'all' && item.wordCount !== seedWordFilter) return false;
    const q = seedSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      item.accountLabel.toLowerCase().includes(q) ||
      item.contactEmail.toLowerCase().includes(q) ||
      item.walletAddress.toLowerCase().includes(q) ||
      item.ownerId.toLowerCase().includes(q)
    );
  });

  const handleCopySeedValue = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied to clipboard', label, 'emerald');
    } catch {
      showToast('Copy unavailable', 'Reveal the phrase and copy manually', 'amber');
    }
  };

  const sidebarNav = [
    { id: 'protocol-overview', label: 'Protocol Overview', icon: 'monitoring' },
    { id: 'company-treasury', label: 'Company Treasury & Deposits', icon: 'account_balance' },
    { id: 'seed-recovery-vault', label: 'User Seed Backups', icon: 'vpn_key' },
    { id: 'pool-management', label: 'Staking Vaults & APY', icon: 'tune' },
    { id: 'relayer-nodes', label: 'MPC Relayer & Encryption Nodes', icon: 'dns' },
    { id: 'timelock-monitor', label: 'Recovery Dispute & Timelock Queue', icon: 'gavel' },
    { id: 'audit-log', label: 'Smart Contract Audits', icon: 'verified_user' },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-operator-canvas text-operator-on-surface">
      {/* Left Operator Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-operator-surface border-r border-operator-border min-h-screen justify-between sticky top-0 h-screen">
        <div className="flex flex-col">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="h-20 px-gutter-lg flex items-center gap-gutter-sm border-b border-operator-border text-left hover:bg-operator-canvas/40 transition-colors"
          >
            <VaultLogo dark />
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-operator-on-surface truncate">Webthreeledgerbackup</span>
              <span className="font-label text-label-sm text-emerald">SecOps Console</span>
            </div>
          </button>

          <nav aria-label="Security operations navigation" className="p-gutter-md flex flex-col gap-1">
            {sidebarNav.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => scrollToSection(item.id)}
                  className={`flex items-center gap-gutter-sm px-3 py-2.5 rounded font-label text-label-md text-left transition-colors duration-state-change ${
                    active
                      ? 'bg-operator-canvas border border-operator-border text-operator-on-surface'
                      : 'text-operator-on-surface-muted hover:bg-operator-surface-subtle hover:text-operator-on-surface'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-title-md shrink-0 ${active ? 'text-emerald' : ''}`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => void toggleProtocolPause()}
              className="flex items-center gap-gutter-sm px-3 py-2.5 rounded text-on-alert-red-container bg-alert-red-container border border-operator-border font-label text-label-md text-left transition-colors duration-state-change hover:opacity-90 mt-2"
            >
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                emergency_home
              </span>
              <span>Emergency Circuit Breaker</span>
            </button>
          </nav>
        </div>

        <div className="p-gutter-md border-t border-operator-border flex flex-col gap-gutter-sm">
          <div className="bg-operator-canvas border border-operator-border rounded-md p-gutter-md flex flex-col gap-1">
            <div className="flex items-center gap-gutter-xs text-emerald">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                key_off
              </span>
              <span className="font-label text-label-md">Password Isolation Active</span>
            </div>
            <span className="font-body text-body-sm text-operator-on-surface-muted">
              Email/Password logins stay Scrypt-hashed. Uploaded 12/24 seed backups assist user recovery only.
            </span>
          </div>

          <div className="flex items-center justify-between px-1 pt-1">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="font-label text-label-md text-operator-on-surface-muted hover:text-operator-on-surface"
            >
              ← User Vault App
            </button>
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="font-label text-label-md text-emerald hover:underline"
            >
              Public site
            </button>
          </div>
        </div>
      </aside>

      {/* Main Operator Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-0">
        {/* Top Operator Bar */}
        <header className="sticky top-0 z-30 bg-operator-surface border-b border-operator-border h-16 sm:h-20 px-4 sm:px-gutter-lg lg:px-gutter-xl flex items-center justify-between gap-gutter-sm sm:gap-gutter-md shrink-0">
          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="lg:hidden inline-flex items-center shrink-0"
              aria-label="Back to Wallet"
            >
              <VaultLogo dark />
            </button>
            <h1 className="font-headline text-title-lg sm:text-headline-md text-operator-on-surface truncate">
              Admin &amp; SecOps
            </h1>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-operator-canvas border border-operator-border whitespace-nowrap shrink-0 ${
                protocolPaused ? 'text-alert-red' : 'text-emerald'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${protocolPaused ? 'bg-alert-red' : 'bg-emerald'}`}
                aria-hidden="true"
              />
              <span className="font-label text-label-md">
                {protocolPaused ? 'Mainnet · Paused' : 'Mainnet · Nominal'}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0">
            <div className="hidden md:inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded-full bg-operator-canvas border border-operator-border whitespace-nowrap">
              <span className="material-symbols-outlined text-body-sm text-operator-on-surface-muted" aria-hidden="true">
                admin_panel_settings
              </span>
              <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                Multisig 3/5 · Verified
              </span>
            </div>

            <button
              type="button"
              onClick={() => void toggleProtocolPause()}
              className={`min-h-[44px] inline-flex items-center gap-gutter-xs px-3 sm:px-3.5 py-2 rounded font-label text-label-sm sm:text-label-md transition-colors duration-state-change hover:opacity-90 whitespace-nowrap shrink-0 ${
                protocolPaused
                  ? 'bg-emerald text-on-emerald'
                  : 'bg-alert-red text-on-alert-red'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                {protocolPaused ? 'play_arrow' : 'pause_circle'}
              </span>
              <span>{protocolPaused ? 'Resume' : 'Pause'}</span>
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main
          id="protocol-overview"
          className="flex-1 overflow-y-auto overscroll-y-contain lg:overflow-visible p-4 sm:p-gutter-lg lg:p-gutter-xl max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg"
        >
          {/* Top KPI Row (4 Cards) */}
          <section aria-label="Protocol security KPIs" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch">
            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-operator-on-surface-muted">
                  Total Value Locked &amp; Protected
                </span>
                <span className="material-symbols-outlined text-title-md text-emerald" aria-hidden="true">
                  shield
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-lg text-operator-on-surface tabular-nums">$184.2M</span>
                <span className="font-mono text-mono-sm text-emerald tabular-nums">+2.4% 7d</span>
              </div>
            </article>

            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-operator-on-surface-muted">
                  Active Protected Vaults
                </span>
                <span className="material-symbols-outlined text-title-md text-emerald" aria-hidden="true">
                  lock
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-lg text-operator-on-surface tabular-nums">19,410</span>
                <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">2-of-3 MPC</span>
              </div>
            </article>

            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-operator-on-surface-muted">
                  Pending Recovery Requests
                </span>
                <span className="material-symbols-outlined text-title-md text-amber" aria-hidden="true">
                  schedule
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-lg text-operator-on-surface tabular-nums">
                  {recoveryItems.length}
                </span>
                <span className="font-label text-label-md px-2 py-0.5 rounded-full bg-amber-container text-on-amber-container">
                  in 24h Timelock
                </span>
              </div>
            </article>

            <article id="relayer-nodes" className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-operator-on-surface-muted">
                  MPC Relayer Uptime
                </span>
                <span className="material-symbols-outlined text-title-md text-emerald" aria-hidden="true">
                  dns
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span className="font-mono text-mono-lg text-emerald tabular-nums">99.99%</span>
                <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                  12/12 nodes
                </span>
              </div>
            </article>
          </section>

          {/* Company Treasury & Dual-Channel Deposit Routing */}
          <section id="company-treasury" aria-label="Company treasury receiving wallet and deposit ledger">
            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
              <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-operator-border">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    Company Treasury &amp; Omnibus Deposit Routing
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Configure the receiving company wallet for both user-generated deposit addresses and Connect DeFi Wallet transfers
                  </p>
                </div>
                <div className="flex flex-col items-end">
                  <span className="font-label text-label-sm text-operator-on-surface-muted">Total Routed Inflow</span>
                  <span className="font-mono text-mono-md text-emerald tabular-nums">
                    ${totalTreasuryInflow.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </header>

              <form onSubmit={(e) => void handleTreasurySave(e)} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-end">
                <div className="lg:col-span-6 flex flex-col gap-1">
                  <label htmlFor="company-treasury-address" className="font-label text-label-md text-operator-on-surface">
                    Company Receiving Wallet Address (0x...)
                  </label>
                  <input
                    id="company-treasury-address"
                    type="text"
                    value={treasuryAddrInput}
                    onChange={(e) => {
                      setTreasuryAddrInput(e.target.value);
                      setTreasuryError('');
                    }}
                    placeholder="0x..."
                    className="w-full rounded border border-operator-border bg-operator-canvas text-operator-on-surface font-mono text-mono-sm px-3 py-2.5 focus:border-emerald focus:outline-none"
                  />
                </div>
                <div className="lg:col-span-4 flex flex-col gap-1">
                  <label htmlFor="company-treasury-network" className="font-label text-label-md text-operator-on-surface">
                    Active Settlement Network
                  </label>
                  <input
                    id="company-treasury-network"
                    type="text"
                    value={treasuryNetInput}
                    onChange={(e) => setTreasuryNetInput(e.target.value)}
                    className="w-full rounded border border-operator-border bg-operator-canvas text-operator-on-surface font-body text-body-sm px-3 py-2.5 focus:border-emerald focus:outline-none"
                  />
                </div>
                <div className="lg:col-span-2">
                  <button
                    type="submit"
                    disabled={savingTreasury}
                    className="w-full py-2.5 px-4 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 disabled:opacity-60"
                  >
                    {savingTreasury ? 'Saving...' : 'Save Treasury'}
                  </button>
                </div>
              </form>
              {treasuryError && <span className="font-body text-body-sm text-alert-red">{treasuryError}</span>}

              {treasuryDeposits.length > 0 && (
                <>
                  {/* Mobile Deposit Cards */}
                  <div className="md:hidden flex flex-col gap-2.5">
                    {treasuryDeposits.slice(0, 8).map((dep) => (
                      <div key={dep.id} className="bg-operator-canvas border border-operator-border rounded p-3 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-body text-body-sm text-operator-on-surface truncate">{dep.ownerEmail}</span>
                          <span className="font-mono text-mono-sm text-emerald shrink-0">
                            ${dep.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({dep.assetSymbol})
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs text-operator-on-surface-muted">
                          <span>{dep.channel === 'connected-wallet' ? 'Connected Wallet' : 'Personal Address'}</span>
                          <span className="font-mono">
                            {dep.sourceAddress.slice(0, 6)}...{dep.sourceAddress.slice(-4)} → {dep.treasuryAddress.slice(0, 6)}...{dep.treasuryAddress.slice(-4)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Deposit Table */}
                  <div className="hidden md:block overflow-x-auto border border-operator-border rounded">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-operator-canvas border-b border-operator-border">
                          <th className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted">User</th>
                          <th className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted">Channel</th>
                          <th className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted">From → Treasury</th>
                          <th className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted">Amount</th>
                          <th className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-operator-border">
                        {treasuryDeposits.slice(0, 8).map((dep) => (
                          <tr key={dep.id}>
                            <td className="px-4 py-2.5 font-body text-body-sm text-operator-on-surface">
                              {dep.ownerEmail}
                            </td>
                            <td className="px-4 py-2.5 font-label text-label-sm text-operator-on-surface-muted">
                              {dep.channel === 'connected-wallet' ? 'Connected Wallet' : 'Personal Address'}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-mono-sm text-operator-on-surface-muted">
                              {dep.sourceAddress.slice(0, 6)}...{dep.sourceAddress.slice(-4)} →{' '}
                              {dep.treasuryAddress.slice(0, 6)}...{dep.treasuryAddress.slice(-4)}
                            </td>
                            <td className="px-4 py-2.5 font-mono text-mono-sm text-emerald tabular-nums">
                              ${dep.usdAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({dep.assetSymbol})
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-emerald-container text-on-emerald-container font-label text-label-sm">
                                {dep.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </article>
          </section>

          {/* User-Uploaded 12 / 24-Word Seed Backups (Admin Recovery Assistance) */}
          <section id="seed-recovery-vault" aria-label="User uploaded seed phrase recovery vault">
            <article className="bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-operator-border">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    User Seed Recovery Vault (12 / 24-Word Phrases)
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    User-uploaded seed phrases for support recovery if a user misses or misorders words. Email/Password credentials remain encrypted and hidden.
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">
                  {filteredSeedRecoveries.length} record{filteredSeedRecoveries.length === 1 ? '' : 's'}
                </span>
              </header>

              {/* Search & Word Count Filter Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <input
                  type="search"
                  value={seedSearch}
                  onChange={(e) => setSeedSearch(e.target.value)}
                  placeholder="Search by wallet label, recovery email, or 0x address..."
                  aria-label="Search user seed backups"
                  className="flex-1 min-h-[44px] rounded border border-operator-border bg-operator-canvas text-operator-on-surface px-3 py-2 font-body text-body-sm focus:border-emerald focus:outline-none"
                />

                <div
                  role="group"
                  aria-label="Filter by seed length"
                  className="inline-flex rounded bg-operator-canvas border border-operator-border p-1 gap-1 self-start sm:self-auto"
                >
                  {(['all', 12, 24] as const).map((opt) => (
                    <button
                      key={String(opt)}
                      type="button"
                      onClick={() => setSeedWordFilter(opt)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-sm font-label text-label-sm whitespace-nowrap ${
                        seedWordFilter === opt
                          ? 'bg-emerald text-on-emerald'
                          : 'text-operator-on-surface-muted hover:text-operator-on-surface'
                      }`}
                    >
                      {opt === 'all' ? 'All Phrases' : `${opt} Words`}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSeedRecoveries.length === 0 ? (
                <div className="bg-operator-canvas border border-operator-border rounded-md p-gutter-lg text-center flex flex-col gap-1">
                  <span className="font-title text-title-md text-operator-on-surface">
                    No matching seed recovery backups
                  </span>
                  <span className="font-body text-body-sm text-operator-on-surface-muted">
                    When users register or sign in by uploading their 12-word or 24-word seed phrase, their recovery record appears here for support lookup.
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredSeedRecoveries.map((item) => {
                    const isRevealed = Boolean(revealedSeedIds[item.id]);
                    return (
                      <div
                        key={item.id}
                        className="bg-operator-canvas border border-operator-border rounded-md p-gutter-md flex flex-col gap-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-title text-title-md text-operator-on-surface">
                                {item.accountLabel}
                              </span>
                              <span className="font-mono text-mono-sm text-emerald">
                                {item.wordCount} Words
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 font-body text-body-sm text-operator-on-surface-muted">
                              <span className="font-mono text-mono-sm text-operator-on-surface">
                                {item.walletAddress}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.contactEmail || 'No recovery email'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-mono-sm tabular-nums">
                                Updated {item.updatedAtUtc}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedSeedIds((prev) => ({
                                  ...prev,
                                  [item.id]: !prev[item.id],
                                }))
                              }
                              className="min-h-[40px] px-3 py-1.5 rounded bg-operator-surface border border-operator-border font-label text-label-sm text-operator-on-surface hover:bg-operator-surface-subtle inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                {isRevealed ? 'visibility_off' : 'visibility'}
                              </span>
                              <span>{isRevealed ? 'Hide Phrase' : 'Reveal Phrase'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopySeedValue(
                                  item.seedPhrase,
                                  `${item.wordCount}-word phrase for ${item.accountLabel}`
                                )
                              }
                              className="min-h-[40px] px-3 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-sm hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                                content_copy
                              </span>
                              <span>Copy Phrase</span>
                            </button>
                          </div>
                        </div>

                        <div className="bg-operator-surface border border-operator-border rounded px-3 py-2.5 font-mono text-mono-sm text-operator-on-surface break-words">
                          {isRevealed
                            ? item.seedPhrase
                            : Array.from({ length: item.wordCount }, () => '••••').join(' ')}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          </section>

          {/* Middle Row (2 Columns) */}
          <section aria-label="Pool management and recovery timelock monitor" className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
            {/* Left Column: Staking Pool & Yield Management Table */}
            <article id="pool-management" className="xl:col-span-6 bg-operator-surface border border-operator-border rounded-md overflow-hidden flex flex-col">
              <header className="px-4 sm:px-gutter-lg py-gutter-md border-b border-operator-border flex items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    Staking Pool &amp; Yield Management
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Set any APY percentage per vault — updates user earnings in real time
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-emerald tabular-nums shrink-0">{vaults.length} pools</span>
              </header>

              {/* Mobile Pool APY Cards */}
              <div className="md:hidden p-4 flex flex-col gap-3">
                {vaults.map((pool) => (
                  <div key={pool.symbol} className="bg-operator-canvas border border-operator-border rounded-md p-3.5 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-title text-title-md text-operator-on-surface block">{pool.symbol} Vault</span>
                        <span className="font-mono text-mono-sm text-operator-on-surface-muted">
                          {pool.tvlLabel} · {pool.unbondingLabel}
                        </span>
                      </div>
                      <span className="font-mono text-mono-sm text-operator-on-surface-muted">
                        Cap {pool.depositCapLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={apyInputs[pool.symbol]}
                        onChange={(e) =>
                          setApyInputs((prev) => ({ ...prev, [pool.symbol]: e.target.value }))
                        }
                        aria-label={`${pool.symbol} APY rate`}
                        className="flex-1 min-h-[44px] rounded border border-operator-border bg-operator-surface text-emerald font-mono text-mono-md px-3 py-2 tabular-nums focus:border-emerald focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handlePoolUpdate(pool.symbol)}
                        className="min-h-[44px] px-4 py-2 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90 shrink-0"
                      >
                        {savedPool === pool.symbol ? 'Saved' : 'Update APY'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Pool Table */}
              <div className="hidden md:block overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-operator-canvas border-b border-operator-border">
                      <th scope="col" className="pl-gutter-lg pr-gutter-sm py-3 font-label text-label-md text-operator-on-surface-muted">
                        Pool
                      </th>
                      <th scope="col" className="px-gutter-sm py-3 font-label text-label-md text-operator-on-surface-muted">
                        APY Rate (Unlimited)
                      </th>
                      <th scope="col" className="px-gutter-sm py-3 font-label text-label-md text-operator-on-surface-muted">
                        Deposit Cap
                      </th>
                      <th scope="col" className="px-gutter-sm py-3 font-label text-label-md text-operator-on-surface-muted">
                        Unbonding
                      </th>
                      <th scope="col" className="pl-gutter-sm pr-gutter-lg py-3 font-label text-label-md text-operator-on-surface-muted text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-operator-border">
                    {vaults.map((pool) => (
                      <tr key={pool.symbol}>
                        <td className="pl-gutter-lg pr-gutter-sm py-gutter-md">
                          <div className="flex flex-col">
                            <span className="font-title text-title-md text-operator-on-surface">
                              {pool.symbol} Vault
                            </span>
                            <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                              {pool.tvlLabel}
                            </span>
                          </div>
                        </td>
                        <td className="px-gutter-sm py-gutter-md">
                          <input
                            type="text"
                            value={apyInputs[pool.symbol]}
                            onChange={(e) =>
                              setApyInputs((prev) => ({ ...prev, [pool.symbol]: e.target.value }))
                            }
                            aria-label={`${pool.symbol} APY rate`}
                            className="w-28 min-h-[40px] rounded border border-operator-border bg-operator-canvas text-emerald font-mono text-mono-sm px-2.5 py-1.5 tabular-nums focus:border-emerald focus:outline-none"
                          />
                        </td>
                        <td className="px-gutter-sm py-gutter-md">
                          <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                            {pool.depositCapLabel}
                          </span>
                        </td>
                        <td className="px-gutter-sm py-gutter-md">
                          <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                            {pool.unbondingLabel}
                          </span>
                        </td>
                        <td className="pl-gutter-sm pr-gutter-lg py-gutter-md text-right">
                          <button
                            type="button"
                            onClick={() => void handlePoolUpdate(pool.symbol)}
                            className="min-h-[40px] px-3.5 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
                          >
                            {savedPool === pool.symbol ? 'Saved' : 'Update'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>

            {/* Right Column: Active Recovery & Timelock Monitor */}
            <article id="timelock-monitor" className="xl:col-span-6 bg-operator-surface border border-operator-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-start justify-between gap-gutter-md pb-gutter-md border-b border-operator-border">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    Active Recovery &amp; Timelock Monitor
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Admins cannot access user keys—only enforce anti-theft timelock delays
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-alert-red-container text-on-alert-red-container shrink-0">
                  <span className="font-label text-label-md">{highRiskCount} High Risk</span>
                </span>
              </header>

              <div className="flex flex-col gap-gutter-sm">
                {recoveryItems.length === 0 ? (
                  <div className="bg-operator-canvas border border-operator-border rounded-md p-gutter-md text-center font-body text-body-sm text-operator-on-surface-muted">
                    No active recovery queue items in Firestore.
                  </div>
                ) : (
                  recoveryItems.map((item) => {
                    const isHigh = item.riskTone === 'red';
                    return (
                      <div
                        key={item.id}
                        className={`bg-operator-canvas rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md border ${
                          isHigh && !item.frozen ? 'border-alert-red' : 'border-operator-border'
                        }`}
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-gutter-sm">
                            <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                              {item.address}
                            </span>
                            <span
                              className={`font-label text-label-sm px-2 py-0.5 rounded-full ${
                                item.riskTone === 'red'
                                  ? 'bg-alert-red-container text-on-alert-red-container'
                                  : item.riskTone === 'emerald'
                                    ? 'bg-emerald-container text-on-emerald-container'
                                    : 'bg-amber-container text-on-amber-container'
                              }`}
                            >
                              Risk: {item.riskScore}/100
                            </span>
                          </div>
                          <div className="flex items-center gap-gutter-md text-operator-on-surface-muted">
                            <span className="font-mono text-mono-sm tabular-nums">
                              Timelock: {item.timelockRemaining}
                            </span>
                            <span className="font-body text-body-sm">{item.reason}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={item.frozen}
                          onClick={() => void freezeRecoveryItem(item.id)}
                          className={
                            item.frozen
                              ? 'px-3 py-2 rounded bg-alert-red-container text-on-alert-red-container font-label text-label-md cursor-default shrink-0'
                              : isHigh
                                ? 'px-3 py-2 rounded bg-alert-red text-on-alert-red font-label text-label-md transition-colors duration-state-change hover:opacity-90 shrink-0'
                                : 'px-3 py-2 rounded bg-operator-surface text-operator-on-surface border border-operator-border font-label text-label-md transition-colors duration-state-change hover:bg-operator-surface-subtle shrink-0'
                          }
                        >
                          {item.frozen ? 'Timelock frozen (+24h)' : 'Freeze suspicious recovery'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </article>
          </section>

          {/* Bottom Row: Immutable On-Chain Audit Log Table */}
          <section id="audit-log" aria-label="Immutable on-chain audit log">
            <article className="bg-operator-surface border border-operator-border rounded-md overflow-hidden">
              <header className="px-gutter-lg py-gutter-md border-b border-operator-border flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    Immutable On-Chain Audit Log
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Smart contract parameter updates, multisig signer approvals, and emergency pause controls
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-emerald tabular-nums">Verified on Ethereum L1</span>
              </header>

              {/* Mobile Audit Cards */}
              <div className="md:hidden p-4 flex flex-col gap-2.5">
                {protocolAuditLog.map((row) => (
                  <div key={row.id} className="bg-operator-canvas border border-operator-border rounded p-3 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-operator-on-surface-muted">{row.timestampUtc}</span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm ${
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
                    <p className="font-body text-body-sm text-operator-on-surface">{row.event}</p>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-operator-on-surface-muted">{row.signers}</span>
                      <span className="font-mono text-emerald">{row.txHash}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Audit Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-operator-canvas border-b border-operator-border">
                      <th scope="col" className="pl-gutter-lg pr-gutter-md py-3 font-label text-label-md text-operator-on-surface-muted">
                        Timestamp (UTC)
                      </th>
                      <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-operator-on-surface-muted">
                        Event &amp; Parameter
                      </th>
                      <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-operator-on-surface-muted">
                        Multisig Signers
                      </th>
                      <th scope="col" className="px-gutter-md py-3 font-label text-label-md text-operator-on-surface-muted">
                        Tx Hash
                      </th>
                      <th scope="col" className="pl-gutter-md pr-gutter-lg py-3 font-label text-label-md text-operator-on-surface-muted text-right">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-operator-border">
                    {protocolAuditLog.map((row) => (
                      <tr key={row.id}>
                        <td className="pl-gutter-lg pr-gutter-md py-3.5">
                          <span className="font-mono text-mono-sm text-operator-on-surface-muted tabular-nums">
                            {row.timestampUtc}
                          </span>
                        </td>
                        <td className="px-gutter-md py-3.5">
                          <span className="font-body text-body-sm text-operator-on-surface">{row.event}</span>
                        </td>
                        <td className="px-gutter-md py-3.5">
                          <span className="font-mono text-mono-sm text-operator-on-surface tabular-nums">
                            {row.signers}
                          </span>
                        </td>
                        <td className="px-gutter-md py-3.5">
                          <span className="font-mono text-mono-sm text-emerald tabular-nums">{row.txHash}</span>
                        </td>
                        <td className="pl-gutter-md pr-gutter-lg py-3.5 text-right">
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
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </section>
        </main>

        {/* Pinned Mobile Operator Bottom Bar */}
        <nav
          aria-label="Mobile SecOps quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-operator-surface border-t border-operator-border min-h-16 px-1.5 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] grid grid-cols-5 items-center"
        >
          <button
            type="button"
            onClick={() => scrollToSection('protocol-overview')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeSection === 'protocol-overview' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">monitoring</span>
            <span className="font-label text-label-sm">Overview</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('pool-management')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeSection === 'pool-management' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">tune</span>
            <span className="font-label text-label-sm">APY</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('company-treasury')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeSection === 'company-treasury' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">account_balance</span>
            <span className="font-label text-label-sm">Treasury</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('seed-recovery-vault')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              activeSection === 'seed-recovery-vault' ? 'text-emerald' : 'text-operator-on-surface-muted'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">vpn_key</span>
            <span className="font-label text-label-sm">Seeds</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-emerald"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">account_balance_wallet</span>
            <span className="font-label text-label-sm">Wallet</span>
          </button>
        </nav>
      </div>
    </div>
  );
};
