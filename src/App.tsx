/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { VaultProvider, useVault } from './context/VaultContext';
import { LandingView } from './components/LandingView';
import { DashboardView } from './components/DashboardView';
import { KeyShardsView } from './components/KeyShardsView';
import { RecoveryWalkthroughView } from './components/RecoveryWalkthroughView';
import { AdminSecOpsView } from './components/AdminSecOpsView';
import { ActivityAuditsView } from './components/ActivityAuditsView';
import { AuthGateView } from './components/AuthGateView';
import { ToastBanner } from './components/ToastBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WalletDrawer } from './components/WalletDrawer';
import { OnboardingWizard } from './components/OnboardingWizard';
import { VoiceSecurityAgent } from './components/VoiceSecurityAgent';

const VaultRouter: React.FC = () => {
  const { screen, user, authReady } = useVault();

  if (screen === 'landing') {
    return (
      <>
        <LandingView />
        <ToastBanner />
      </>
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas text-on-surface flex items-center justify-center p-gutter-lg">
        <div className="bg-surface border border-border rounded-md px-gutter-xl py-gutter-lg flex items-center gap-gutter-md">
          <span className="material-symbols-outlined text-title-lg text-vault-blue animate-spin" aria-hidden="true">
            progress_activity
          </span>
          <span className="font-label text-label-lg text-on-surface">Verifying VaultGuard MPC session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthGateView />
        <ToastBanner />
      </>
    );
  }

  return (
    <>
      {(screen === 'dashboard' || screen === 'stake') && <DashboardView />}
      {(screen === 'key-shards' || screen === 'timelock') && <KeyShardsView />}
      {screen === 'audits' && <ActivityAuditsView />}
      {screen === 'recovery-walkthrough' && <RecoveryWalkthroughView />}
      {screen === 'admin-secops' && <AdminSecOpsView />}
      <WalletDrawer />
      <OnboardingWizard />
      <VoiceSecurityAgent />
      <ToastBanner />
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <VaultProvider>
        <VaultRouter />
      </VaultProvider>
    </ErrorBoundary>
  );
}
