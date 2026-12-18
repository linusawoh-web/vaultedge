/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { VaultProvider, useVault } from './context/VaultContext';
import { SupportProvider } from './context/SupportContext';
import { LandingView } from './components/LandingView';
import { DashboardView } from './components/DashboardView';
import { RecoveryWalkthroughView } from './components/RecoveryWalkthroughView';
import { AdminSecOpsView } from './components/AdminSecOpsView';
import { AuthGateView } from './components/AuthGateView';
import { ToastBanner } from './components/ToastBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WalletDrawer } from './components/WalletDrawer';
import { ProfileView } from './components/ProfileView';
import { DefiWalletsBackupView } from './components/DefiWalletsBackupView';
import { SwapView } from './components/SwapView';
import { StakeView } from './components/StakeView';
import { QfsCardView } from './components/QfsCardView';
import { WalletAssetsView } from './components/WalletAssetsView';
import { FeatureModals } from './components/FeatureModals';
import { LiveSupportWidget } from './components/LiveSupportWidget';
import { AdminSupportAlertBanner } from './components/AdminSupportAlertBanner';

const VaultRouter: React.FC = () => {
  const { screen, user, authReady } = useVault();

  if (screen === 'landing') {
    return (
      <>
        <LandingView />
        <ToastBanner />
        <AdminSupportAlertBanner />
        <LiveSupportWidget />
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
          <span className="font-label text-label-lg text-on-surface">Verifying Webthreeledgerbackup quantum session...</span>
        </div>
      </div>
    );
  }

  if (screen === 'auth' || !user) {
    return (
      <>
        <AuthGateView />
        <ToastBanner />
        <AdminSupportAlertBanner />
        <LiveSupportWidget />
      </>
    );
  }

  return (
    <>
      {screen === 'dashboard' && <DashboardView />}
      {screen === 'wallet' && <WalletAssetsView />}
      {screen === 'swap' && <SwapView />}
      {screen === 'stake' && <StakeView />}
      {screen === 'qfs-card' && <QfsCardView />}
      {screen === 'profile' && <ProfileView />}
      {screen === 'defi-wallets' && <DefiWalletsBackupView />}
      {screen === 'recovery-walkthrough' && <RecoveryWalkthroughView />}
      {screen === 'admin-secops' && <AdminSecOpsView />}
      <WalletDrawer />
      <FeatureModals />
      <ToastBanner />
      <AdminSupportAlertBanner />
      <LiveSupportWidget />
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <VaultProvider>
        <SupportProvider>
          <VaultRouter />
        </SupportProvider>
      </VaultProvider>
    </ErrorBoundary>
  );
}
