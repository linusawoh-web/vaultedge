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
import { StakeEarnView } from './components/StakeEarnView';
import { InheritanceTimelockView } from './components/InheritanceTimelockView';
import { ProfileView } from './components/ProfileView';
import { SwapView } from './components/SwapView';
import { QfsCardView } from './components/QfsCardView';
import { WalletAssetsView } from './components/WalletAssetsView';
import { FeatureModals } from './components/FeatureModals';

const VaultRouter: React.FC = () => {
  const { screen, user, authReady, previewMode } = useVault();

  if (screen === 'landing') {
    return (
      <>
        <LandingView />
        <ToastBanner />
      </>
    );
  }

  if (!authReady && !previewMode) {
    return (
      <div className="min-h-screen bg-canvas text-on-surface flex items-center justify-center p-gutter-lg">
        <div className="bg-surface border border-border rounded-md px-gutter-xl py-gutter-lg flex items-center gap-gutter-md">
          <span className="material-symbols-outlined text-title-lg text-vault-blue animate-spin" aria-hidden="true">
            progress_activity
          </span>
          <span className="font-label text-label-lg text-on-surface">Verifying Webthreeledgerbackup quantum session...</span>
        </div>
      </div>
    );
  }

  if (screen === 'auth' || (!user && !previewMode)) {
    return (
      <>
        <AuthGateView />
        <ToastBanner />
      </>
    );
  }

  return (
    <>
      {screen === 'dashboard' && <DashboardView />}
      {screen === 'wallet' && <WalletAssetsView />}
      {screen === 'swap' && <SwapView />}
      {screen === 'qfs-card' && <QfsCardView />}
      {screen === 'profile' && <ProfileView />}
      {screen === 'stake' && <StakeEarnView />}
      {screen === 'key-shards' && <KeyShardsView />}
      {screen === 'timelock' && <InheritanceTimelockView />}
      {screen === 'audits' && <ActivityAuditsView />}
      {screen === 'recovery-walkthrough' && <RecoveryWalkthroughView />}
      {screen === 'admin-secops' && <AdminSecOpsView />}
      <WalletDrawer />
      <FeatureModals />
      <OnboardingWizard />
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
