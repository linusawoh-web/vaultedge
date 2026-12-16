import React from 'react';

interface VaultLogoProps {
  dark?: boolean;
}

export const VaultLogo: React.FC<VaultLogoProps> = ({ dark = true }) => {
  return (
    <span
      className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 transition-transform duration-300 ${
        dark
          ? 'bg-[#0B0D16] border border-white/15 shadow-[0_0_18px_-4px_rgba(34,211,238,0.28)]'
          : 'bg-[#131625] border border-white/15'
      }`}
      aria-hidden="true"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M12 2L4 5.5V11.5C4 16.85 7.41 21.82 12 23C16.59 21.82 20 16.85 20 11.5V5.5L12 2Z"
          stroke="#10B981"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 12.25L11.25 14L15 10"
          stroke="#F8FAFC"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
};
