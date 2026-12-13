import React from 'react';

interface VaultLogoProps {
  dark?: boolean;
}

export const VaultLogo: React.FC<VaultLogoProps> = ({ dark = false }) => {
  return (
    <span
      className={`w-9 h-9 rounded inline-flex items-center justify-center shrink-0 ${
        dark
          ? 'bg-operator-canvas border border-operator-border'
          : 'bg-primary text-on-primary'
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
          stroke={dark ? '#F8FAFC' : '#FFFFFF'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
};
