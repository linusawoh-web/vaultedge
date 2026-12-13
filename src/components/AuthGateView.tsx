import React from 'react';
import { useVault } from '../context/VaultContext';
import { VaultLogo } from './VaultLogo';

interface AuthGateViewProps {
  targetTitle?: string;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  targetTitle = 'Sign in to create or access your VaultGuard wallet',
}) => {
  const { signIn, authLoading, navigate, pendingSimulatorPlan } = useVault();

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-on-surface">
      <header className="bg-surface border-b border-border h-20 px-gutter-lg lg:px-page-margin flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="inline-flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue rounded"
        >
          <VaultLogo />
          <span className="font-title text-title-lg text-on-surface">VaultGuard</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('landing')}
          className="inline-flex items-center gap-gutter-xs px-3.5 py-2 rounded bg-surface text-on-surface border border-border font-label text-label-md hover:bg-surface-subtle"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to overview</span>
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-gutter-lg">
        <article className="bg-surface border border-border rounded-md max-w-md w-full p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm">
            <span className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-vault-blue-container text-on-vault-blue-container">
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                shield_lock
              </span>
              <span className="font-label text-label-md">Verified MPC Session</span>
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">{targetTitle}</h1>
            <p className="font-body text-body-sm text-on-surface-muted">
              Sign in with Google to mint your personal EIP-55 VaultGuard smart wallet, initialize your 2-of-3 recovery shards, and launch the guided setup walkthrough.
            </p>
          </div>

          {pendingSimulatorPlan && (
            <div className="bg-emerald-container border border-emerald rounded-md p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-md text-on-emerald-container">
                Simulator configuration saved
              </span>
              <span className="font-body text-body-sm text-on-emerald-container">
                {pendingSimulatorPlan.asset} Vault · $
                {pendingSimulatorPlan.amount.toLocaleString('en-US')} ·{' '}
                {pendingSimulatorPlan.tier === 'inheritance' ? 'Inheritance + Timelock' : 'Standard 2-of-3 Shard'}
              </span>
            </div>
          )}

          <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-2">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md text-emerald-ink" aria-hidden="true">
                verified_user
              </span>
              <span className="font-label text-label-md text-on-surface">Zero-knowledge account isolation</span>
            </div>
            <p className="font-body text-body-sm text-on-surface-muted">
              Your personal wallet address, shard fingerprints, and guardian configuration are cryptographically scoped to your verified identity.
            </p>
          </div>

          <button
            type="button"
            disabled={authLoading}
            onClick={() => void signIn()}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-5 py-3 rounded bg-emerald text-on-emerald font-label text-label-lg transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-blue"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              login
            </span>
            <span>{authLoading ? 'Connecting...' : 'Sign in with Google'}</span>
          </button>
        </article>
      </main>
    </div>
  );
};
