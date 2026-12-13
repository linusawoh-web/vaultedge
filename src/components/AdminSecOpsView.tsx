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
    isAdmin,
    updatePoolApy,
    updateCompanyTreasury,
    freezeRecoveryItem,
    toggleProtocolPause,
    navigate,
    showToast,
  } = useVault();

  const [activeSection, setActiveSection] = useState<string>('protocol-overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
            The Security Operations console is restricted to verified VaultGuard multisig operators. Your personal staking vault and public audit reports remain accessible from your dashboard.
          </p>
          <div className="flex items-center justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => navigate('audits')}
              className="px-4 py-2 rounded bg-surface border border-border font-label text-label-md text-on-surface hover:bg-surface-subtle"
            >
              View Public Audits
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
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePoolUpdate = async (symbol: AssetSymbol) => {
    const raw = apyInputs[symbol].replace('%', '').trim();
    const numeric = parseFloat(raw);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 50) {
      showToast('Invalid APY value', 'Enter a rate between 0.1% and 50.0%', 'red');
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

  const sidebarNav = [
    { id: 'protocol-overview', label: 'Protocol Overview', icon: 'monitoring' },
    { id: 'company-treasury', label: 'Company Treasury & Deposits', icon: 'account_balance' },
    { id: 'pool-management', label: 'Staking Vaults & APY', icon: 'tune' },
    { id: 'relayer-nodes', label: 'MPC Relayer & Encryption Nodes', icon: 'dns' },
    { id: 'timelock-monitor', label: 'Recovery Dispute & Timelock Queue', icon: 'gavel' },
    { id: 'audit-log', label: 'Smart Contract Audits', icon: 'verified_user' },
  ];

  return (
    <div className="min-h-screen flex bg-operator-canvas text-operator-on-surface">
      {/* Left Operator Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-operator-surface border-r border-operator-border min-h-screen justify-between sticky top-0 h-screen">
        <div className="flex flex-col">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="h-20 px-gutter-lg flex items-center gap-gutter-sm border-b border-operator-border text-left hover:bg-operator-canvas/40 transition-colors"
          >
            <VaultLogo dark />
            <div className="flex flex-col">
              <span className="font-title text-title-md text-operator-on-surface">VaultGuard</span>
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
              <span className="font-label text-label-md">Zero key custody</span>
            </div>
            <span className="font-body text-body-sm text-operator-on-surface-muted">
              Operators can freeze timelocks only—never access user shards.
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

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-full bg-operator-surface border-r border-operator-border min-h-screen flex flex-col justify-between z-50">
            <div>
              <div className="h-20 px-gutter-lg flex items-center justify-between border-b border-operator-border">
                <div className="flex items-center gap-gutter-sm">
                  <VaultLogo dark />
                  <span className="font-title text-title-md text-operator-on-surface">SecOps Console</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded text-operator-on-surface-muted hover:text-operator-on-surface"
                  aria-label="Close menu"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <nav className="p-gutter-md flex flex-col gap-1">
                {sidebarNav.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className="flex items-center gap-gutter-sm px-3 py-2.5 rounded text-operator-on-surface-muted hover:bg-operator-surface-subtle hover:text-operator-on-surface font-label text-label-md text-left"
                  >
                    <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>
            </div>
            <div className="p-gutter-md border-t border-operator-border flex items-center justify-between">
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
          </aside>
        </div>
      )}

      {/* Main Operator Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Operator Bar */}
        <header className="bg-operator-surface border-b border-operator-border h-20 px-gutter-lg lg:px-gutter-xl flex items-center justify-between gap-gutter-md sticky top-0 z-20">
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded text-operator-on-surface hover:bg-operator-surface-subtle"
              aria-label="Open operator navigation"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <h1 className="font-headline text-headline-md text-operator-on-surface truncate">
              Admin &amp; Security Operations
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
              className={`inline-flex items-center gap-gutter-xs px-3.5 py-2 rounded font-label text-label-md transition-colors duration-state-change hover:opacity-90 whitespace-nowrap shrink-0 ${
                protocolPaused
                  ? 'bg-emerald text-on-emerald'
                  : 'bg-alert-red text-on-alert-red'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                {protocolPaused ? 'play_arrow' : 'pause_circle'}
              </span>
              <span>{protocolPaused ? 'Resume protocol' : 'Pause protocol'}</span>
            </button>
          </div>
        </header>

        {/* Main Workspace */}
        <main id="protocol-overview" className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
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
                <div className="overflow-x-auto border border-operator-border rounded">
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
              )}
            </article>
          </section>

          {/* Middle Row (2 Columns) */}
          <section aria-label="Pool management and recovery timelock monitor" className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
            {/* Left Column: Staking Pool & Yield Management Table */}
            <article id="pool-management" className="xl:col-span-6 bg-operator-surface border border-operator-border rounded-md overflow-hidden flex flex-col">
              <header className="px-gutter-lg py-gutter-md border-b border-operator-border flex items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-title text-title-lg text-operator-on-surface">
                    Staking Pool &amp; Yield Management
                  </h2>
                  <p className="font-body text-body-sm text-operator-on-surface-muted">
                    Update protocol APY rates, deposit caps, and unbonding windows
                  </p>
                </div>
                <span className="font-mono text-mono-sm text-emerald tabular-nums">{vaults.length} pools</span>
              </header>

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-operator-canvas border-b border-operator-border">
                      <th scope="col" className="pl-gutter-lg pr-gutter-sm py-3 font-label text-label-md text-operator-on-surface-muted">
                        Pool
                      </th>
                      <th scope="col" className="px-gutter-sm py-3 font-label text-label-md text-operator-on-surface-muted">
                        APY Rate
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
                            className="w-20 rounded border border-operator-border bg-operator-canvas text-emerald font-mono text-mono-sm px-2 py-1 tabular-nums focus:border-emerald focus:outline-none"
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
                            className="px-3 py-1.5 rounded bg-emerald text-on-emerald font-label text-label-md hover:opacity-90"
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

              <div className="overflow-x-auto">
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
      </div>
    </div>
  );
};
