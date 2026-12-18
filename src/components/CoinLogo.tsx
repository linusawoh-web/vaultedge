import React, { useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AssetAllocations,
  CryptoAssetSymbol,
  CryptoCatalogItem,
  VaultContext,
} from '../context/VaultContext';
import { formatCoinUsdPrice } from '../utils/cryptoPrices';

type LogoSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<LogoSize, string> = {
  xs: 'w-5 h-5',
  sm: 'w-7 h-7',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
};

interface CoinLogoProps {
  symbol: string;
  size?: LogoSize;
  className?: string;
  logoUrl?: string;
}

export const CoinLogo: React.FC<CoinLogoProps> = ({
  symbol,
  size = 'md',
  className = '',
  logoUrl,
}) => {
  const uid = useId().replace(/:/g, '');
  const vaultCtx = useContext(VaultContext);
  const sym = symbol.toUpperCase();
  const resolvedLogoUrl = logoUrl || vaultCtx?.customCoinLogos?.[sym];
  const sizeClass = SIZE_CLASSES[size];

  const renderSvg = () => {
    switch (sym) {
      case 'BTC':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#F7931A" />
            <path
              d="M21.8 14.1c.3-2-1.2-3.1-3.3-3.8l.7-2.7-1.7-.4-.6 2.6c-.4-.1-.9-.2-1.3-.3l.7-2.6-1.7-.4-.7 2.7c-.4-.1-.7-.2-1-.2l-2.3-.6-.4 1.8s1.2.3 1.2.3c.7.2.8.6.8 1l-.8 3.2c0 0 .1 0 .2.1h-.2l-1.1 4.4c-.1.2-.3.5-.8.4 0 0-1.2-.3-1.2-.3l-.8 1.9 2.2.5c.4.1.8.2 1.2.3l-.7 2.8 1.7.4.7-2.7c.5.1.9.2 1.4.3l-.7 2.7 1.7.4.7-2.8c2.9.5 5 .3 5.9-2.3.7-2.1 0-3.3-1.5-4.1 1.1-.3 1.9-1 2.1-2.6zm-3.8 5.3c-.5 2.1-4.1 1-5.2.7l.9-3.7c1.2.3 4.8.9 4.3 3zm.5-5.4c-.5 1.9-3.4.9-4.4.7l.8-3.4c1 .2 4.1.7 3.6 2.7z"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'ETH':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#627EEA" />
            <polygon points="16,5 15.8,5.6 15.8,20.2 16,20.4 22.8,16.4" fill="#FFFFFF" fillOpacity="0.95" />
            <polygon points="16,5 9.2,16.4 16,20.4 16,13.2" fill="#FFFFFF" fillOpacity="0.72" />
            <polygon points="16,21.7 15.9,21.8 15.9,26.9 16,27.2 22.8,17.7" fill="#FFFFFF" fillOpacity="0.95" />
            <polygon points="16,27.2 16,21.7 9.2,17.7" fill="#FFFFFF" fillOpacity="0.72" />
            <polygon points="16,20.4 22.8,16.4 16,13.2" fill="#FFFFFF" fillOpacity="0.5" />
            <polygon points="9.2,16.4 16,20.4 16,13.2" fill="#FFFFFF" fillOpacity="0.85" />
          </svg>
        );
      case 'SOL':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={`sol-${uid}`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#9945FF" />
                <stop offset="55%" stopColor="#19FB9B" />
                <stop offset="100%" stopColor="#00FFA3" />
              </linearGradient>
            </defs>
            <circle cx="16" cy="16" r="16" fill="#11131D" />
            <path d="M9.6 20.6c.2-.2.5-.3.8-.3h13.5c.4 0 .6.5.3.8l-2.3 2.3c-.2.2-.5.3-.8.3H7.6c-.4 0-.6-.5-.3-.8l2.3-2.3z" fill={`url(#sol-${uid})`} />
            <path d="M9.6 8.6c.2-.2.5-.3.8-.3h13.5c.4 0 .6.5.3.8l-2.3 2.3c-.2.2-.5.3-.8.3H7.6c-.4 0-.6-.5-.3-.8l2.3-2.3z" fill={`url(#sol-${uid})`} />
            <path d="M21.9 14.5c-.2-.2-.5-.3-.8-.3H7.6c-.4 0-.6.5-.3.8l2.3 2.3c.2.2.5.3.8.3h13.5c.4 0 .6-.5.3-.8l-2.3-2.3z" fill={`url(#sol-${uid})`} />
          </svg>
        );
      case 'USDC':
      case 'USD':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#2775CA" />
            <path
              d="M12.3 7.6a9.2 9.2 0 0 0 0 16.8M19.7 7.6a9.2 9.2 0 0 1 0 16.8"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M16 8.8v14.4M18.6 12.6c0-1.3-1.1-2.1-2.6-2.1s-2.6.8-2.6 2c0 1.3 1.1 1.8 2.6 2.1 1.6.3 2.8.8 2.8 2.2 0 1.3-1.2 2.2-2.8 2.2-1.7 0-2.8-.9-2.9-2.2"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        );
      case 'USDT':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#26A17B" />
            <path d="M9 9h14v3.2h-5.2v2.4c3.4.2 6 .9 6 1.8s-2.6 1.6-6 1.8v6.2h-3.6v-6.2c-3.4-.2-6-.9-6-1.8s2.6-1.6 6-1.8v-2.4H9V9zm7 8.4c2.8 0 4.9-.5 4.9-1s-2.1-1-4.9-1-4.9.5-4.9 1 2.1 1 4.9 1z" fill="#FFFFFF" />
          </svg>
        );
      case 'BNB':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#F3BA2F" />
            <path
              d="M16 7.4l4.1 4.1-2.4 2.4-1.7-1.7-1.7 1.7-2.4-2.4L16 7.4zm-8.6 8.6l2.4-2.4 2.4 2.4-2.4 2.4L7.4 16zm8.6 8.6l-4.1-4.1 2.4-2.4 1.7 1.7 1.7-1.7 2.4 2.4-4.1 4.1zm6.2-6.2L19.8 16l2.4-2.4 2.4 2.4-2.4 2.4zM16 13.5L18.5 16 16 18.5 13.5 16 16 13.5z"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'XRP':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#181C24" />
            <path
              d="M8.6 9.5h3.1l4.3 4.3 4.3-4.3h3.1l-5.7 5.6a2.4 2.4 0 0 1-3.4 0L8.6 9.5zm14.8 13h-3.1L16 18.2l-4.3 4.3H8.6l5.7-5.6a2.4 2.4 0 0 1 3.4 0l5.7 5.6z"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'XLM':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#141824" />
            <circle cx="16" cy="16" r="5.5" fill="none" stroke="#FFFFFF" strokeWidth="1.9" />
            <path
              d="M7.5 19.6L24.5 10.6M7.5 22.8L24.5 13.8"
              stroke="#FFFFFF"
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </svg>
        );
      case 'ADA':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#0033AD" />
            {[0, 60, 120, 180, 240, 300].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <g key={deg}>
                  <circle cx={16 + Math.cos(rad) * 4.2} cy={16 + Math.sin(rad) * 4.2} r="1.45" fill="#FFFFFF" />
                  <circle cx={16 + Math.cos(rad) * 8.4} cy={16 + Math.sin(rad) * 8.4} r="1.05" fill="#FFFFFF" fillOpacity="0.85" />
                </g>
              );
            })}
            <circle cx="16" cy="16" r="1.6" fill="#FFFFFF" />
          </svg>
        );
      case 'DOGE':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#C2A633" />
            <path
              d="M11.5 9.5h4.8c4.1 0 6.7 2.5 6.7 6.5s-2.6 6.5-6.7 6.5h-4.8V9.5zm2.8 2.5v8h2c2.5 0 3.9-1.5 3.9-4s-1.4-4-3.9-4h-2zM9.2 16h7.5"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );
      case 'AVAX':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#E84142" />
            <path
              d="M16 7.5l5.4 9.7c.4.7.4 1.5 0 2.2-.4.7-1.1 1.1-1.9 1.1h-7c-.8 0-1.5-.4-1.9-1.1-.4-.7-.4-1.5 0-2.2L16 7.5zm0 5.4l-2.6 4.8h5.2L16 12.9zM22.2 18.8l2 3.3c.3.6-.1 1.4-.8 1.4h-3.8c-.7 0-1.1-.8-.8-1.4l1.9-3.3c.3-.6 1.2-.6 1.5 0z"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'TRX':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#EF0027" />
            <path
              d="M8.5 9.2l15.2 2.9-6.6 12.7L8.5 9.2zm2.9 2.3l4.6 8.3 1.4-6.9-6-1.4zm7.4 1.7l-1.2 6.5 4.2-7.1-3 .6z"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'DOT':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#E6007A" />
            <ellipse cx="16" cy="8.2" rx="2.9" ry="2.1" fill="#FFFFFF" />
            <ellipse cx="16" cy="23.8" rx="2.9" ry="2.1" fill="#FFFFFF" />
            <ellipse cx="9.2" cy="12.1" rx="2.9" ry="2.1" transform="rotate(-60 9.2 12.1)" fill="#FFFFFF" />
            <ellipse cx="22.8" cy="19.9" rx="2.9" ry="2.1" transform="rotate(-60 22.8 19.9)" fill="#FFFFFF" />
            <ellipse cx="9.2" cy="19.9" rx="2.9" ry="2.1" transform="rotate(60 9.2 19.9)" fill="#FFFFFF" />
            <ellipse cx="22.8" cy="12.1" rx="2.9" ry="2.1" transform="rotate(60 22.8 12.1)" fill="#FFFFFF" />
          </svg>
        );
      case 'LINK':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#2A5ADA" />
            <polygon
              points="16,7.5 23.3,11.7 23.3,20.3 16,24.5 8.7,20.3 8.7,11.7"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
          </svg>
        );
      case 'LTC':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#345D9D" />
            <path
              d="M14.5 8.5h3.6l-2.3 8.6 3.5-1.3-.6 2.3-3.5 1.3-.8 2.9h6.4l-.8 2.9H10l1.9-7-2.2.8.6-2.3 2.2-.8 2-7.4z"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'TON':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#0098EA" />
            <path
              d="M10.4 10.2h11.2c1.1 0 1.8 1.2 1.2 2.2L16 24.4l-6.8-12c-.6-1 .1-2.2 1.2-2.2zm5.6 1.9h-4.7l4.7 8.4v-8.4zm1.4 0v8.4l4.7-8.4h-4.7z"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'SHIB':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#E43E1A" />
            <path
              d="M9.5 9.5l3.8 3.2c1.7-.6 3.7-.6 5.4 0l3.8-3.2-.6 6.2c.9 1.6 1 3.7-.3 5.5C20.2 23 18.2 24 16 24s-4.2-1-5.6-2.8c-1.3-1.8-1.2-3.9-.3-5.5l-.6-6.2z"
              fill="#FFA409"
            />
            <polygon points="13,17 15,17 14,18.4" fill="#18181B" />
            <polygon points="17,17 19,17 18,18.4" fill="#18181B" />
            <polygon points="15,20.2 17,20.2 16,21.5" fill="#18181B" />
          </svg>
        );
      case 'UNI':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#FF007A" />
            <path
              d="M11.2 10.2l3.8 3.3c1.6-.6 3.6-.3 4.8 1 .9 1 1.2 2.3.8 3.5l2.2 1.6-1.4 1.5-1.9-1c-.9.9-2.2 1.5-3.6 1.5-2.6 0-4.7-2.1-4.7-4.7 0-1 .3-1.9.8-2.7l-1.9-3.1 1.1-.9z"
              fill="#FFFFFF"
            />
            <circle cx="17.3" cy="16.2" r="1" fill="#FF007A" />
          </svg>
        );
      case 'POL':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#8247E5" />
            <path
              d="M20.3 12.6c-.4-.2-.9-.2-1.3 0l-3 1.7-2 1.1-3 1.7c-.4.2-.9.2-1.3 0l-2.3-1.3c-.4-.2-.6-.6-.6-1.1v-2.6c0-.4.2-.9.6-1.1l2.3-1.3c.4-.2.9-.2 1.3 0l2.3 1.3c.4.2.6.6.6 1.1v1.7l2-1.2v-1.7c0-.4-.2-.9-.6-1.1l-4.3-2.5c-.4-.2-.9-.2-1.3 0l-4.4 2.5c-.4.2-.6.6-.6 1.1v5c0 .4.2.9.6 1.1l4.4 2.5c.4.2.9.2 1.3 0l3-1.7 2-1.2 3-1.7c.4-.2.9-.2 1.3 0l2.3 1.3c.4.2.6.6.6 1.1v2.6c0 .4-.2.9-.6 1.1l-2.3 1.3c-.4.2-.9.2-1.3 0l-2.3-1.3c-.4-.2-.6-.6-.6-1.1v-1.7l-2 1.2v1.7c0 .4.2.9.6 1.1l4.4 2.5c.4.2.9.2 1.3 0l4.4-2.5c.4-.2.6-.6.6-1.1v-5c0-.4-.2-.9-.6-1.1l-4.4-2.5z"
              fill="#FFFFFF"
              transform="scale(0.84) translate(3 3)"
            />
          </svg>
        );
      case 'ARB':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#213147" />
            <polygon
              points="16,6.8 24,11.4 24,20.6 16,25.2 8,20.6 8,11.4"
              fill="none"
              stroke="#28A0F0"
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
            <path d="M12.2 20.6l3.3-8.6h1.9l3.3 8.6h-2.1l-.6-1.8h-3.1l-.6 1.8h-2.1zm3.4-3.6h1.8l-.9-2.8-.9 2.8z" fill="#FFFFFF" />
          </svg>
        );
      case 'ALGO':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#1A1C23" />
            <path
              d="M11 21.5l3.2-11h2.4l-1.8 6.2 4.2-1.8-1 2.2-4.2 1.8 1.4 4.4H11zM19.5 21.5l2.4-7.8 3.2 7.8h-2.2l-.7-1.8h-2.8l-.7 1.8h-2.2zm2.1-3.6h1.8l-.9-2.6-.9 2.6z"
              fill="#FFFFFF"
            />
          </svg>
        );
      case 'HBAR':
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#0B132B" />
            <path
              d="M12 9.5h2.8v4.8h6.4V9.5H24v13h-2.8v-5.2h-6.4v5.2H12v-13z"
              fill="#00F0FF"
            />
          </svg>
        );
      default:
        return (
          <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
            <circle cx="16" cy="16" r="16" fill="#1E293B" />
            <text
              x="16"
              y="19.5"
              textAnchor="middle"
              fill="#38BDF8"
              fontSize="9"
              fontWeight="700"
              fontFamily="monospace"
            >
              {sym.slice(0, 4)}
            </text>
          </svg>
        );
    }
  };

  return (
    <span
      className={`${sizeClass} rounded-full overflow-hidden inline-flex items-center justify-center shrink-0 ring-1 ring-white/20 shadow-sm ${className}`}
    >
      {resolvedLogoUrl ? (
        <img
          src={resolvedLogoUrl}
          alt={`${sym} logo`}
          className="w-full h-full object-cover"
        />
      ) : (
        renderSvg()
      )}
    </span>
  );
};

interface CoinPickerProps {
  id?: string;
  ariaLabel?: string;
  value: CryptoAssetSymbol;
  onChange: (symbol: CryptoAssetSymbol) => void;
  coins: CryptoCatalogItem[];
  balances?: AssetAllocations;
  variant?: 'vault' | 'operator';
  className?: string;
}

export const CoinPicker: React.FC<CoinPickerProps> = ({
  id,
  ariaLabel = 'Select cryptocurrency',
  value,
  onChange,
  coins,
  balances,
  variant = 'vault',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = coins.find((c) => c.symbol === value) ?? coins[0];

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const filteredCoins = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return coins;
    return coins.filter(
      (c) =>
        c.symbol.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q)
    );
  }, [coins, query]);

  const isOperator = variant === 'operator';
  const triggerBg = isOperator
    ? 'bg-operator-surface border-operator-border text-operator-on-surface rounded focus:border-emerald'
    : 'bg-[#06070D] border-white/15 text-white rounded-xl focus:border-cyan-400';
  const menuBg = isOperator
    ? 'bg-operator-surface border-operator-border text-operator-on-surface rounded'
    : 'bg-[#0B0D16] border-white/20 text-white rounded-xl';
  const searchBg = isOperator
    ? 'bg-operator-canvas border-operator-border text-operator-on-surface rounded focus:border-emerald'
    : 'bg-[#06070D] border-white/15 text-white rounded-lg focus:border-cyan-400';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className={`w-full min-h-[46px] px-3 py-2 border flex items-center justify-between gap-2 text-left transition-colors focus:outline-none ${triggerBg}`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          {selected && <CoinLogo symbol={selected.symbol} logoUrl={selected.logoUrl} size="sm" />}
          <span className="flex flex-col min-w-0">
            <span className="font-semibold text-xs sm:text-sm truncate">
              {selected ? `${selected.symbol} · ${selected.name}` : value}
            </span>
            {selected && (
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums truncate">
                {formatCoinUsdPrice(selected.priceUsd)}
                {balances ? ` · $${(balances[selected.symbol] ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : ''}
              </span>
            )}
          </span>
        </span>
        <span className="material-symbols-outlined text-zinc-400 text-body-md shrink-0" aria-hidden="true">
          {open ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute left-0 right-0 mt-1.5 z-50 border shadow-2xl overflow-hidden ${menuBg}`}
        >
          <div className="p-2 border-b border-white/10">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search coin..."
              autoFocus
              className={`w-full min-h-[36px] px-2.5 py-1 border text-xs placeholder:text-zinc-500 focus:outline-none ${searchBg}`}
            />
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-white/5">
            {filteredCoins.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-zinc-400">
                No matching coin
              </div>
            ) : (
              filteredCoins.map((c) => {
                const isSelected = c.symbol === value;
                return (
                  <button
                    key={c.symbol}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(c.symbol);
                      setOpen(false);
                    }}
                    className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-emerald-500/15 text-white'
                        : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <CoinLogo symbol={c.symbol} logoUrl={c.logoUrl} size="sm" />
                      <span className="flex flex-col min-w-0">
                        <span className="text-xs font-semibold truncate">
                          {c.symbol} · {c.name}
                        </span>
                        <span className="font-mono text-[11px] text-zinc-400 truncate">
                          {c.networkLabel}
                        </span>
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-cyan-300 tabular-nums shrink-0 text-right">
                      {formatCoinUsdPrice(c.priceUsd)}
                      {balances && (
                        <span className="block text-[10px] text-zinc-400">
                          ${(balances[c.symbol] ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
