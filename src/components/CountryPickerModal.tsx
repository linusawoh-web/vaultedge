import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { COUNTRY_DIAL_OPTIONS, CountryDialOption } from '../utils/countries';

export function countryCodeToFlag(isoCode: string): string {
  const upper = isoCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '🌐';
  return String.fromCodePoint(
    upper.charCodeAt(0) + 127397,
    upper.charCodeAt(1) + 127397
  );
}

interface CountryPickerTriggerProps {
  selectedCountry: CountryDialOption;
  onOpen: () => void;
  ariaLabel?: string;
}

export const CountryPickerTrigger: React.FC<CountryPickerTriggerProps> = ({
  selectedCountry,
  onOpen,
  ariaLabel = 'Select country',
}) => {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      onClick={onOpen}
      className="min-h-[46px] w-full rounded-xl border border-white/15 bg-[#06070D] px-3.5 py-2 text-left text-sm text-white hover:border-white/30 focus-visible:outline-none focus-visible:border-cyan-400 focus-visible:ring-2 focus-visible:ring-cyan-400/25 transition-colors flex items-center justify-between gap-2"
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <span className="text-base leading-none shrink-0" aria-hidden="true">
          {countryCodeToFlag(selectedCountry.code)}
        </span>
        <span className="truncate font-medium text-white">{selectedCountry.name}</span>
        <span className="font-mono text-xs text-cyan-300 shrink-0 tabular-nums">
          {selectedCountry.dialCode}
        </span>
      </span>
      <span className="material-symbols-outlined text-zinc-400 text-body-md shrink-0" aria-hidden="true">
        expand_more
      </span>
    </button>
  );
};

interface CountryPickerModalProps {
  open: boolean;
  selectedCode: string;
  onSelect: (country: CountryDialOption) => void;
  onClose: () => void;
}

export const CountryPickerModal: React.FC<CountryPickerModalProps> = ({
  open,
  selectedCode,
  onSelect,
  onClose,
}) => {
  const shouldReduceMotion = !!useReducedMotion();
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      return;
    }

    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return COUNTRY_DIAL_OPTIONS;
    const normalizedDial = q.replace(/\s+/g, '');
    return COUNTRY_DIAL_OPTIONS.filter((c) => {
      const nameMatch = c.name.toLowerCase().includes(q);
      const codeMatch = c.code.toLowerCase().includes(q);
      const dialMatch = c.dialCode.toLowerCase().includes(normalizedDial);
      return nameMatch || codeMatch || dialMatch;
    });
  }, [searchQuery]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="country-picker-backdrop"
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="country-picker-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            key="country-picker-panel"
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full sm:max-w-md bg-[#0B0D16] border border-white/15 rounded-t-3xl sm:rounded-3xl shadow-[0_32px_90px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[78vh]"
          >
            {/* Top accent hairline */}
            <div
              className="h-[2px] w-full bg-gradient-to-r from-cyan-400 via-violet-500 to-emerald-400 shrink-0"
              aria-hidden="true"
            />

            {/* Header */}
            <div className="px-5 pt-4 pb-3 flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 id="country-picker-title" className="font-display font-bold text-lg text-white">
                  Select Country
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {COUNTRY_DIAL_OPTIONS.length} countries &amp; territories · Alphabetical A–Z
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close country selector"
                className="w-9 h-9 rounded-full bg-white/5 border border-white/10 text-zinc-300 hover:text-white hover:bg-white/15 flex items-center justify-center shrink-0 transition-colors"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {/* Sticky Search Bar on Top */}
            <div className="px-4 pb-3.5 border-b border-white/10 shrink-0">
              <div className="relative flex items-center rounded-2xl border border-white/15 bg-[#06070D] focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-400/20 transition-all">
                <span
                  className="material-symbols-outlined text-cyan-300 text-body-md pl-3.5 shrink-0"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filteredCountries.length === 1) {
                      e.preventDefault();
                      onSelect(filteredCountries[0]);
                      onClose();
                    }
                  }}
                  placeholder="Search country, ISO code, or +dial code..."
                  aria-label="Search country"
                  className="w-full min-h-[46px] bg-transparent pl-2.5 pr-10 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear country search"
                    className="absolute right-2 w-7 h-7 rounded-full bg-white/10 text-zinc-300 hover:text-white hover:bg-white/20 flex items-center justify-center transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      close
                    </span>
                  </button>
                )}
              </div>

              {searchQuery.trim() && (
                <div className="flex items-center justify-between px-1 pt-2 text-[11px] text-zinc-400">
                  <span>
                    {filteredCountries.length === 1
                      ? '1 matching country (press Enter to select)'
                      : `${filteredCountries.length} matching countries`}
                  </span>
                </div>
              )}
            </div>

            {/* Scrollable Country List */}
            <div
              role="listbox"
              aria-label="Countries list"
              className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-1"
            >
              {filteredCountries.length === 0 ? (
                <div className="py-12 px-4 flex flex-col items-center text-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400">
                    <span className="material-symbols-outlined text-2xl" aria-hidden="true">
                      public_off
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-semibold text-white">No country found</span>
                    <span className="text-xs text-zinc-400">
                      Try searching by country name, 2-letter code, or dial prefix.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                    className="min-h-[38px] px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-medium text-white hover:bg-white/15 transition-colors"
                  >
                    Clear Search
                  </button>
                </div>
              ) : (
                filteredCountries.map((country) => {
                  const isSelected = country.code === selectedCode;
                  return (
                    <button
                      key={country.code}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onSelect(country);
                        onClose();
                      }}
                      className={`w-full min-h-[48px] px-3 py-2 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-cyan-500/15 border border-cyan-400/40 text-white'
                          : 'border border-transparent hover:bg-white/[0.06] text-zinc-200'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-8 h-8 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-lg leading-none shrink-0"
                          aria-hidden="true"
                        >
                          {countryCodeToFlag(country.code)}
                        </span>
                        <span className="flex flex-col min-w-0">
                          <span className="text-sm font-medium text-white truncate">
                            {country.name}
                          </span>
                          <span className="font-mono text-[11px] text-zinc-400">
                            {country.code}
                          </span>
                        </span>
                      </span>

                      <span className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            isSelected ? 'text-cyan-300 font-semibold' : 'text-zinc-400'
                          }`}
                        >
                          {country.dialCode}
                        </span>
                        {isSelected && (
                          <span
                            className="material-symbols-outlined text-emerald-400 text-body-md"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
