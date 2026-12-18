import React, { useId } from 'react';

interface DefiWalletLogoProps {
  walletId: string;
  name: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const DefiWalletLogo: React.FC<DefiWalletLogoProps> = ({
  walletId,
  name,
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const sizeClass = size === 'sm' ? 'w-10 h-10' : 'w-11 h-11';

  const renderBrandMark = () => {
    switch (walletId) {
      case 'trust':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={`trust-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0500FF" />
                <stop offset="100%" stopColor="#12B8FF" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill="#0B1024" />
            <path
              d="M20 8.5c-4.2 3.1-9 3.6-9.5 3.6v9.2c0 6.8 5.2 10.6 9.5 11.7 4.3-1.1 9.5-4.9 9.5-11.7v-9.2c-.5 0-5.3-.5-9.5-3.6z"
              fill={`url(#trust-${uid})`}
            />
            <path
              d="M20 11.2c-2.9 1.9-6.2 2.4-7 2.5v7.5c0 4.9 3.6 7.8 7 8.8v-18.8z"
              fill="#FFFFFF"
              fillOpacity="0.22"
            />
          </svg>
        );

      case 'lobstr':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={`lobstr-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#2692F2" />
                <stop offset="100%" stopColor="#135DC4" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill={`url(#lobstr-${uid})`} />
            <path
              d="M12.5 13.5c2.2 0 4.2 1.2 5.3 3.1l2.2 3.8 2.2-3.8c1.1-1.9 3.1-3.1 5.3-3.1 2.2 0 3.7 1.9 3 4-.9 2.9-3.6 5.2-6.8 6.4v2.8c0 1.4 1.1 2.5 2.5 2.5h-12.4c1.4 0 2.5-1.1 2.5-2.5v-2.8c-3.2-1.2-5.9-3.5-6.8-6.4-.7-2.1.8-4 3-4z"
              fill="#FFFFFF"
            />
            <circle cx="15" cy="18.2" r="1.4" fill="#135DC4" />
            <circle cx="25" cy="18.2" r="1.4" fill="#135DC4" />
          </svg>
        );

      case 'walletconnect':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#3B99FC" />
            <path
              d="M12.6 15.8c4.1-4 10.7-4 14.8 0l.5.5c.2.2.2.5 0 .7l-1.7 1.6c-.1.1-.3.1-.4 0l-.7-.7c-2.8-2.8-7.4-2.8-10.2 0l-.7.7c-.1.1-.3.1-.4 0l-1.7-1.6c-.2-.2-.2-.5 0-.7l.5-.5zm18.3 3.4l1.5 1.5c.2.2.2.5 0 .7l-6.8 6.6c-.2.2-.5.2-.7 0l-4.8-4.7c-.1-.1-.2-.1-.2 0l-4.8 4.7c-.2.2-.5.2-.7 0l-6.8-6.6c-.2-.2-.2-.5 0-.7l1.5-1.5c.2-.2.5-.2.7 0l4.8 4.7c.1.1.2.1.2 0l4.8-4.7c.2-.2.5-.2.7 0l4.8 4.7c.1.1.2.1.2 0l4.8-4.7c.2-.2.5-.2.7 0z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'atomic':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={`atomic-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#2E90FA" />
                <stop offset="100%" stopColor="#1B55B5" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill="#182238" />
            <path
              d="M20 8.5L10.2 27.8c-.4.8.2 1.7 1.1 1.7h4.2c.6 0 1.2-.4 1.5-.9l3-5.9 3 5.9c.3.5.9.9 1.5.9h4.2c.9 0 1.5-.9 1.1-1.7L20 8.5z"
              fill={`url(#atomic-${uid})`}
            />
            <circle cx="20" cy="18.2" r="2.6" fill="#FFFFFF" />
          </svg>
        );

      case 'metamask':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#FFFFFF" />
            <polygon points="31.5,9 21.8,16.2 23.6,12" fill="#E2761B" />
            <polygon points="8.5,9 18.1,16.3 16.4,12" fill="#E4761B" />
            <polygon points="28,24.8 25.4,28.8 30.9,30.3 32.5,24.9" fill="#E4761B" />
            <polygon points="7.5,24.9 9.1,30.3 14.6,28.8 12,24.8" fill="#E4761B" />
            <polygon points="14.3,18.7 12.8,21 18.2,21.2 18,15.3" fill="#E4761B" />
            <polygon points="25.7,18.7 21.9,15.2 21.8,21.2 27.2,21" fill="#E4761B" />
            <polygon points="14.6,28.8 17.9,27.2 15,24.9" fill="#E4761B" />
            <polygon points="22.1,27.2 25.4,28.8 25,24.9" fill="#E4761B" />
            <polygon points="25.4,28.8 22.1,27.2 22.4,29.4 22.3,30.3" fill="#D7C1B3" />
            <polygon points="14.6,28.8 17.7,30.3 17.6,29.4 17.9,27.2" fill="#D7C1B3" />
            <polygon points="17.8,23.5 15.1,22.7 17,21.8" fill="#233447" />
            <polygon points="22.2,23.5 23,21.8 24.9,22.7" fill="#233447" />
            <polygon points="14.6,28.8 15.1,24.8 12,24.9" fill="#CD6116" />
            <polygon points="24.9,24.8 25.4,28.8 28,24.9" fill="#CD6116" />
            <polygon points="27.2,21 21.8,21.2 22.2,23.5 23,21.8 24.9,22.7" fill="#CD6116" />
            <polygon points="15.1,22.7 17,21.8 17.8,23.5 18.2,21.2 12.8,21" fill="#CD6116" />
            <polygon points="12.8,21 15,25 14.9,23" fill="#E4751F" />
            <polygon points="25.1,23 25,25 27.2,21" fill="#E4751F" />
            <polygon points="18.2,21.2 17.8,23.5 18.4,26.8 18.5,22.6" fill="#E4751F" />
            <polygon points="21.8,21.2 21.5,22.6 21.6,26.8 22.2,23.5" fill="#E4751F" />
            <polygon points="22.2,23.5 21.6,26.8 22.1,27.2 25,24.9 25.1,23" fill="#F6851B" />
            <polygon points="15,22.7 15,24.9 17.9,27.2 18.4,26.8 17.8,23.5" fill="#F6851B" />
            <polygon points="22.3,30.3 22.4,29.4 22.1,29.1 17.9,29.1 17.6,29.4 17.7,30.3 14.6,28.8 15.7,29.7 17.9,31.2 22.1,31.2 24.3,29.7 25.4,28.8" fill="#C0AD9E" />
            <polygon points="22.1,27.2 21.6,26.8 18.4,26.8 17.9,27.2 17.6,29.4 17.9,29.1 22.1,29.1 22.4,29.4" fill="#161616" />
            <polygon points="32,16.7 32.8,12.8 31.5,9 22.1,16 25.7,18.7 30.8,20.2 31.9,18.9 31.4,18.5 32.2,17.8 31.6,17.3 32.4,16.7" fill="#763D16" />
            <polygon points="7.2,12.8 8,16.7 7.5,17.1 8.3,17.7 7.7,18.2 8.5,18.9 8.1,19.3 9.2,20.2 14.3,18.7 17.9,16 8.5,9" fill="#763D16" />
            <polygon points="30.8,20.2 25.7,18.7 27.2,21 25,25 28,24.9 32.5,24.9" fill="#F6851B" />
            <polygon points="14.3,18.7 9.2,20.2 7.5,24.9 12,24.9 15,25 12.8,21" fill="#F6851B" />
            <polygon points="21.8,21.2 22.1,16 23.6,12 16.4,12 17.9,16 18.2,21.2 18.4,26.8 21.6,26.8" fill="#F6851B" />
          </svg>
        );

      case 'rainbow':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#001E59" />
            <path d="M11 26a11 11 0 0 1 18-8.5" fill="none" stroke="#FF494A" strokeWidth="3.8" strokeLinecap="round" />
            <path d="M14.5 26a7.5 7.5 0 0 1 12.3-5.8" fill="none" stroke="#FFD600" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M18 26a4 4 0 0 1 6.5-3.1" fill="none" stroke="#18A8FF" strokeWidth="3" strokeLinecap="round" />
          </svg>
        );

      case 'argent':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#FF875B" />
            <path
              d="M20 9.5l-9.2 20h4.2l5-11.3 5 11.3h4.2L20 9.5z"
              fill="#FFFFFF"
            />
            <circle cx="20" cy="24.8" r="2.1" fill="#FFFFFF" />
          </svg>
        );

      case 'phantom':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#AB9FF2" />
            <path
              d="M11.8 25.6c0-8.1 5.4-14.6 12-14.6 3.7 0 6.2 2.4 6.2 6.1 0 6.3-4.3 12.1-9.6 12.1-1.9 0-3-.8-3.6-2-.6.9-1.6 1.6-2.7 1.6-1.4 0-2.3-1.2-2.3-3.2z"
              fill="#FFFFFF"
            />
            <circle cx="22.8" cy="17.8" r="1.45" fill="#3C315B" />
            <circle cx="26.7" cy="17.8" r="1.45" fill="#3C315B" />
          </svg>
        );

      case 'coinbase':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#0052FF" />
            <circle cx="20" cy="20" r="10.5" fill="#FFFFFF" />
            <rect x="16.2" y="16.2" width="7.6" height="7.6" rx="1.6" fill="#0052FF" />
          </svg>
        );

      case 'ledger':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#0B0B0F" />
            <path
              d="M10.5 16v-5.5H16M24 10.5h5.5V16M29.5 24v5.5H24M16 29.5h-5.5V24"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="square"
            />
            <path d="M16.5 15.5v9h7" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="square" />
          </svg>
        );

      case 'trezor':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#0D1612" />
            <path
              d="M16 16v-2.2a4 4 0 0 1 8 0V16"
              fill="none"
              stroke="#00C66B"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M12.5 16h15v8.2c0 3.3-3.4 6-7.5 7.3-4.1-1.3-7.5-4-7.5-7.3V16z"
              fill="#FFFFFF"
            />
            <circle cx="20" cy="22" r="1.8" fill="#0D1612" />
          </svg>
        );

      case 'safepal':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#4A21EF" />
            <path
              d="M12 13l8-3.8 8 3.8v4.2l-8 3.5-4.4-1.9v3.1l12.4 5.4v.5l-8 3.8-8-3.8v-4.2l8-3.4 4.4 1.9v-3.1L12 17.5V13z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'exodus':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={`exodus-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#8B5CF6" />
                <stop offset="100%" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill="#121428" />
            <path
              d="M28.5 10.5l-7 5.2v2.9l5.2-1.8-1.4 3.2 1.4 3.2-5.2-1.8v2.9l7 5.2-10-4.4V14.9l10-4.4zM11.5 10.5l7 5.2v2.9l-5.2-1.8 1.4 3.2-1.4 3.2 5.2-1.8v2.9l-7 5.2 10-4.4V14.9l-10-4.4z"
              fill={`url(#exodus-${uid})`}
            />
          </svg>
        );

      case 'okx':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#000000" />
            <rect x="10.5" y="10.5" width="6.2" height="6.2" rx="1" fill="#FFFFFF" />
            <rect x="23.3" y="10.5" width="6.2" height="6.2" rx="1" fill="#FFFFFF" />
            <rect x="16.9" y="16.9" width="6.2" height="6.2" rx="1" fill="#FFFFFF" />
            <rect x="10.5" y="23.3" width="6.2" height="6.2" rx="1" fill="#FFFFFF" />
            <rect x="23.3" y="23.3" width="6.2" height="6.2" rx="1" fill="#FFFFFF" />
          </svg>
        );

      case 'bitget':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#0A101B" />
            <path d="M11 18l7.5-7.5h4.8L15.8 18l5 5h-4.8L11 18z" fill="#00F0FF" />
            <path d="M29 22l-7.5 7.5h-4.8L24.2 22l-5-5h4.8L29 22z" fill="#00F0FF" fillOpacity="0.82" />
          </svg>
        );

      case '1inch':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#10182B" />
            <path
              d="M11.5 27.5c1-5.5 4.2-9.5 8.5-11.2l4.8-6.8-.4 7.5c2.2 1.2 4 3.4 4.2 6.2-.9-.7-2.2-1-3.6-.8-1.4.2-2.6 1.2-3.4 2.5-.8 1.2-1.8 2.6-3.8 2.6h-6.3z"
              fill="#E53935"
            />
            <circle cx="23.6" cy="19.5" r="1.2" fill="#FFFFFF" />
          </svg>
        );

      case 'rabby':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#7084FF" />
            <path
              d="M14.5 11.5c1.5 0 3.2 2.4 4.2 5.4h2.6c1-3 2.7-5.4 4.2-5.4 1.2 0 1.8 1.8 1.1 4.2-.4 1.4-1.2 2.5-2 3.3 2.2 1.2 3.4 3.3 3.4 5.6 0 3.1-3.5 5-8 5s-8-1.9-8-5c0-2.3 1.2-4.4 3.4-5.6-.8-.8-1.6-1.9-2-3.3-.7-2.4-.1-4.2 1.1-4.2z"
              fill="#FFFFFF"
            />
            <circle cx="17.3" cy="22.8" r="1.2" fill="#7084FF" />
            <circle cx="22.7" cy="22.8" r="1.2" fill="#7084FF" />
          </svg>
        );

      case 'zerion':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#2962EF" />
            <path
              d="M12.5 12h15v3.4l-9.6 9.2h9.6V28h-15v-3.4l9.6-9.2h-9.6V12z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'keplr':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={`keplr-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#3B82F6" />
                <stop offset="50%" stopColor="#8B5CF6" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill={`url(#keplr-${uid})`} />
            <path
              d="M14 11.5h3.6v7.1l6.9-7.1h4.6l-7.7 7.8 8.1 9.2h-4.7l-6.1-7-1.1 1.1v5.9H14V11.5z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'leap':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#18A96A" />
            <path
              d="M20 9.5l9.5 10.5-9.5 10.5-9.5-10.5L20 9.5zm0 5.3L15.3 20l4.7 5.2 4.7-5.2L20 14.8z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'solflare':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#14141B" />
            <path
              d="M20 8.5l3.2 7 7.3 1-5.3 5.2 1.3 7.3-6.5-3.4-6.5 3.4 1.3-7.3-5.3-5.2 7.3-1 3.2-7z"
              fill="#FC7228"
            />
            <circle cx="20" cy="20.2" r="3.4" fill="#FFD166" />
          </svg>
        );

      case 'backpack':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#E33E3F" />
            <path
              d="M16.5 13v-1.5a3.5 3.5 0 0 1 7 0V13"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <rect x="12.5" y="13.5" width="15" height="16.5" rx="5.5" fill="#FFFFFF" />
            <circle cx="20" cy="19" r="2.2" fill="#E33E3F" />
            <rect x="15.5" y="23.2" width="9" height="4.2" rx="2" fill="#E33E3F" />
          </svg>
        );

      case 'unisat':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#1A130F" />
            <circle cx="20" cy="20" r="10.5" fill="#F7931A" />
            <path
              d="M23.5 14.8c-1-.9-2.3-1.4-3.8-1.4-3 0-5.1 1.7-5.1 4.1 0 2.5 2.1 3.5 4.9 4.1 2.4.5 3.4 1.1 3.4 2.4 0 1.4-1.3 2.3-3.2 2.3-1.7 0-3.1-.7-4.1-1.7"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        );

      case 'xverse':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={`xverse-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F48024" />
                <stop offset="100%" stopColor="#E13C55" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill="#12131A" />
            <path
              d="M11 11.5h5.2l3.8 5.6 3.8-5.6H29l-6.4 8.5 6.4 8.5h-5.2L20 22.9l-3.8 5.6H11l6.4-8.5L11 11.5z"
              fill={`url(#xverse-${uid})`}
            />
          </svg>
        );

      case 'coin98':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#17171B" />
            <circle cx="20" cy="20" r="10.2" fill="none" stroke="#E5B842" strokeWidth="2.6" />
            <circle cx="20" cy="20" r="5" fill="none" stroke="#E5B842" strokeWidth="2.2" />
            <circle cx="20" cy="20" r="1.8" fill="#E5B842" />
          </svg>
        );

      case 'imtoken':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={`imtoken-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#14C8D6" />
                <stop offset="100%" stopColor="#0D7AE0" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill={`url(#imtoken-${uid})`} />
            <path
              d="M27 12.2c-4.7 1.3-7.8 4.4-8.4 8.5-.4 2.7-2.6 4.7-5.4 4.7-1.6 0-3-.7-4-1.8 1.4 3.4 4.8 5.8 8.7 5.8 5.3 0 9.6-4.3 9.6-9.6 0-2.9-.1-5.4-.5-7.6z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'tokenpocket':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#2980FE" />
            <path
              d="M10.5 14h10.5v3.2h-3.6v10.3h-3.3V17.2h-3.6V14zm11.8 0h4.9c2.7 0 4.3 1.5 4.3 4.1 0 2.5-1.6 4.1-4.3 4.1h-1.7v5.3h-3.2V14zm3.2 5.4h1.4c1.1 0 1.7-.5 1.7-1.3 0-.9-.6-1.4-1.7-1.4h-1.4v2.7z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'safe':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#12FF80" />
            <rect x="11" y="11" width="7.5" height="7.5" rx="1.8" fill="#121312" />
            <rect x="21.5" y="11" width="7.5" height="7.5" rx="1.8" fill="#121312" />
            <rect x="11" y="21.5" width="7.5" height="7.5" rx="1.8" fill="#121312" />
            <rect x="16.2" y="16.2" width="7.6" height="7.6" rx="1.8" fill="#121312" />
          </svg>
        );

      case 'mathwallet':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#0F1014" />
            <polygon points="20,9.5 29.5,14.8 29.5,25.2 20,30.5 10.5,25.2 10.5,14.8" fill="none" stroke="#FFFFFF" strokeWidth="2.1" strokeLinejoin="round" />
            <path d="M10.5 14.8L20 20l9.5-5.2M20 20v10.5" fill="none" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="20" cy="14.5" r="1.4" fill="#FFFFFF" />
            <circle cx="15.2" cy="22.5" r="1.4" fill="#FFFFFF" />
            <circle cx="24.8" cy="22.5" r="1.4" fill="#FFFFFF" />
          </svg>
        );

      case 'ellipal':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#111827" />
            <circle cx="20" cy="20" r="8.5" fill="none" stroke="#00F0FF" strokeWidth="2.2" />
            <path d="M15 20h10M20 15v10" stroke="#00F0FF" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        );

      case 'dcent':
      case 'dcent-x':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#0A0F1D" />
            <rect x="13" y="13" width="14" height="14" rx="3" fill="none" stroke="#10B981" strokeWidth="2.2" />
            <circle cx="20" cy="20" r="3.5" fill="#10B981" />
          </svg>
        );

      case 'onekey':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#000000" />
            <circle cx="20" cy="20" r="9" fill="none" stroke="#FFFFFF" strokeWidth="2.4" />
            <circle cx="20" cy="20" r="3.5" fill="#FFFFFF" />
          </svg>
        );

      case 'keepkey':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#1E1B4B" />
            <polygon points="20,10 28,26 12,26" fill="none" stroke="#6366F1" strokeWidth="2.4" strokeLinejoin="round" />
          </svg>
        );

      case 'keystone':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#0F172A" />
            <path d="M12 16l8-4 8 4v8l-8 4-8-4v-8z" fill="none" stroke="#38BDF8" strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx="20" cy="20" r="2.5" fill="#38BDF8" />
          </svg>
        );

      case 'tangem':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#FF5500" />
            <circle cx="20" cy="20" r="7.5" fill="none" stroke="#FFFFFF" strokeWidth="2.4" />
            <path d="M20 13.5v13" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        );

      case 'arculus':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#0D1117" />
            <path d="M14 13h12v14H14z" fill="none" stroke="#F59E0B" strokeWidth="2.2" strokeLinejoin="round" />
            <circle cx="20" cy="20" r="3.5" fill="#F59E0B" />
          </svg>
        );

      case 'ledger-stax':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#18181B" />
            <path d="M12 14h16v3H12zm0 6h16v3H12zm0 6h16v3H12z" fill="#FFFFFF" />
          </svg>
        );

      case 'bitbox':
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#042F2E" />
            <rect x="12" y="12" width="16" height="16" rx="4" fill="#2DD4BF" />
            <path d="M16 20h8M20 16v8" stroke="#042F2E" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
            <rect width="40" height="40" rx="11" fill="#1E293B" />
            <text
              x="20"
              y="24"
              textAnchor="middle"
              fill="#38BDF8"
              fontSize="12"
              fontWeight="700"
              fontFamily="sans-serif"
            >
              {name.slice(0, 2).toUpperCase()}
            </text>
          </svg>
        );
    }
  };

  return (
    <span
      className={`${sizeClass} rounded-xl overflow-hidden inline-flex items-center justify-center shrink-0 ring-1 ring-white/15 shadow-sm ${className}`}
    >
      {renderBrandMark()}
    </span>
  );
};
