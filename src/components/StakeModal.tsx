import React, { useEffect, useState } from 'react';
import { AssetSymbol, useVault } from '../context/VaultContext';

interface StakeModalProps {
  mode: 'stake' | 'unstake';
  symbol: AssetSymbol;
  onClose: () => void;
}

export const StakeModal: React.FC<StakeModalProps> = ({ mode, symbol, onClose }) => {
  const { vaults, liquidBalance, stakeAsset, unstakeAsset, openWalletDrawer } = useVault();
  const vault = vaults.find((v) => v.symbol === symbol) ?? vaults[0];

  const maxAvailable = mode === 'stake' ? liquidBalance : vault.usdBalance;
  const [amountUsd, setAmountUsd] = useState<string>(
    mode === 'stake'
      ? liquidBalance > 0
        ? String(Math.min(2500, Math.round(liquidBalance)))
        : ''
      : String(Math.min(2000, Math.round(vault.usdBalance)))
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const numericAmount = parseFloat(amountUsd) || 0;
  const isInsufficient = numericAmount > maxAvailable;
  const isInvalid = numericAmount <= 0 || isInsufficient;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isInvalid) return;
    setSubmitting(true);
    const res =
      mode === 'stake'
        ? await stakeAsset(symbol, numericAmount)
        : await unstakeAsset(symbol, numericAmount);
    setSubmitting(false);
    if (res.ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/50 flex items-center justify-center p-3 sm:p-gutter-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stake-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-surface border border-border rounded-md max-w-md w-full max-h-[92vh] overflow-y-auto p-4 sm:p-gutter-lg flex flex-col gap-gutter-md my-auto"
      >
        <header className="flex items-start justify-between gap-gutter-md pb-gutter-sm border-b border-border">
          <div>
            <h3 id="stake-modal-title" className="font-title text-title-lg text-on-surface">
              {mode === 'stake' ? `Stake more ${vault.name}` : `Unstake ${vault.name}`}
            </h3>
            <p className="font-body text-body-sm text-on-surface-muted">
              {mode === 'stake'
                ? `Available in wallet: $${liquidBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                : `Current staked: $${vault.usdBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}{' '}
              · {vault.apy.toFixed(1)}% APY
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface shrink-0"
            aria-label="Close modal"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </header>

        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="modal-amount-usd" className="font-label text-label-lg text-on-surface">
              Amount (USD)
            </label>
            <button
              type="button"
              onClick={() => setAmountUsd(String(maxAvailable))}
              className="min-h-[36px] px-2 font-mono text-mono-sm text-vault-blue hover:underline"
            >
              Max ${maxAvailable.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </button>
          </div>
          <div className="relative flex items-center">
            <span className="absolute left-3 font-mono text-mono-md text-on-surface-muted" aria-hidden="true">
              $
            </span>
            <input
              id="modal-amount-usd"
              type="number"
              min="1"
              step="any"
              value={amountUsd}
              onChange={(e) => setAmountUsd(e.target.value)}
              placeholder="0.00"
              className="w-full rounded border border-border bg-surface text-on-surface font-mono text-mono-md pl-7 pr-3 py-3 tabular-nums focus:border-vault-blue focus:ring-vault-blue"
            />
          </div>

          {isInsufficient && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="font-body text-body-sm text-alert-red">
                Exceeds available {mode === 'stake' ? 'liquid wallet balance' : 'staked balance'}.
              </span>
              {mode === 'stake' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openWalletDrawer('generated');
                  }}
                  className="min-h-[36px] font-label text-label-md text-vault-blue hover:underline shrink-0"
                >
                  Deposit funds
                </button>
              )}
            </div>
          )}
        </div>

        <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-1.5">
          <div className="flex items-center justify-between font-body text-body-sm">
            <span className="text-on-surface-muted">Network Fee</span>
            <span className="font-mono text-mono-sm text-on-surface tabular-nums">{vault.networkFeeLabel}</span>
          </div>
          <div className="flex items-center justify-between font-body text-body-sm">
            <span className="text-on-surface-muted">Unbonding window</span>
            <span className="font-mono text-mono-sm text-on-surface tabular-nums">{vault.unbondingLabel}</span>
          </div>
          <div className="flex items-center justify-between font-body text-body-sm">
            <span className="text-on-surface-muted">MPC Quorum</span>
            <span className="font-mono text-mono-sm text-emerald-ink tabular-nums">2-of-3 Active</span>
          </div>
        </div>

        {mode === 'unstake' && (
          <p className="font-body text-body-sm text-on-surface-muted bg-vault-blue-container/40 border border-vault-blue/30 rounded px-3 py-2">
            Unstaked funds move immediately to your liquid wallet so you can <strong>Send</strong> them to any external wallet or re-stake anytime.
          </p>
        )}

        <footer className="pt-gutter-sm flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-gutter-sm">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded bg-surface text-on-surface border border-border font-label text-label-md hover:bg-surface-subtle"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isInvalid || submitting}
            className={`min-h-[44px] px-4 py-2 rounded font-label text-label-md transition-opacity ${
              isInvalid || submitting
                ? 'bg-surface-subtle text-on-surface-muted cursor-not-allowed'
                : mode === 'stake'
                  ? 'bg-emerald text-on-emerald hover:opacity-90'
                  : 'bg-primary text-on-primary hover:opacity-90'
            }`}
          >
            {submitting
              ? 'Processing...'
              : mode === 'stake'
                ? 'Confirm stake'
                : 'Unstake to wallet'}
          </button>
        </footer>
      </form>
    </div>
  );
};
