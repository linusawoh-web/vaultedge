import React, { useEffect, useRef, useState } from 'react';
import { SecurityVoiceAlert, useVault } from '../context/VaultContext';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionAlternativeLike>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const VoiceSecurityAgent: React.FC = () => {
  const {
    voiceAgentOpen,
    closeVoiceAgent,
    voiceAutoSpeak,
    setVoiceAutoSpeak,
    voiceAlertLoading,
    activeVoiceAlert,
    voiceAlertHistory,
    vaultFrozen,
    shortWalletAddress,
    triggerSecurityVoiceAlert,
    toggleVaultFreeze,
  } = useVault();

  const [questionInput, setQuestionInput] = useState('');
  const [listening, setListening] = useState(false);
  const [playingAudio, setPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (!voiceAgentOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeVoiceAgent();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [voiceAgentOpen, closeVoiceAgent]);

  if (!voiceAgentOpen) return null;

  const playAlertAudio = (alert: SecurityVoiceAlert | null) => {
    if (!alert?.audioBase64) return;
    try {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(`data:${alert.mimeType};base64,${alert.audioBase64}`);
      audioRef.current = audio;
      setPlayingAudio(true);
      audio.onended = () => setPlayingAudio(false);
      audio.onerror = () => setPlayingAudio(false);
      void audio.play().catch(() => setPlayingAudio(false));
    } catch {
      setPlayingAudio(false);
    }
  };

  const handleAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = questionInput.trim();
    if (!q) return;
    setQuestionInput('');
    await triggerSecurityVoiceAlert({
      eventType: activeVoiceAlert?.eventType || 'Owner Security Inquiry',
      details:
        activeVoiceAlert?.spokenScript ||
        `Vault ${shortWalletAddress} owner requesting live security posture briefing.`,
      userQuestion: q,
    });
  };

  const handleVoiceMicToggle = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        void triggerSecurityVoiceAlert({
          eventType: activeVoiceAlert?.eventType || 'Voice Command Security Check',
          details:
            activeVoiceAlert?.spokenScript ||
            `Vault ${shortWalletAddress} security inquiry via voice command.`,
          userQuestion: transcript,
        });
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const hasBrowserSpeechRec =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const scenarios = [
    {
      label: 'Phishing Drain Attempt',
      eventType: 'Malicious Token Approval Detected',
      details:
        'Unverified spender 0x99F1...D04A requested unlimited setApprovalForAll access from a mismatched browser fingerprint.',
    },
    {
      label: 'Foreign IP Recovery Hijack',
      eventType: 'Unauthorized Recovery Attempt',
      details:
        'Unknown device attempted 2-of-3 cloud shard decryption from an unrecognized VPN node without local passkey confirmation.',
    },
    {
      label: 'Suspicious Large Drain',
      eventType: 'Anomalous Outbound Transfer Blocked',
      details:
        'Rapid attempt to unstake and sweep 95% of vault assets outside your normal device schedule.',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/55 flex items-center justify-center p-gutter-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-guardian-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeVoiceAgent();
      }}
    >
      <article className="bg-surface border border-border rounded-md max-w-2xl w-full p-gutter-lg flex flex-col gap-gutter-md my-auto">
        <header className="flex items-start justify-between gap-gutter-md pb-gutter-sm border-b border-border">
          <div className="flex items-center gap-gutter-sm">
            <span
              className={`w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 ${
                vaultFrozen
                  ? 'bg-alert-red-container text-on-alert-red-container'
                  : 'bg-vault-blue-container text-on-vault-blue-container'
              }`}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-title-lg">record_voice_over</span>
            </span>
            <div className="flex flex-col">
              <h2 id="voice-guardian-title" className="font-title text-title-lg text-on-surface">
                VaultGuard AI Voice Security Guardian
              </h2>
              <p className="font-body text-body-sm text-on-surface-muted">
                Real-time audible intrusion warnings &amp; instant vault freeze for {shortWalletAddress}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeVoiceAgent}
            className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface"
            aria-label="Close voice guardian"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </header>

        {/* Status & Controls Bar */}
        <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-md ${
                vaultFrozen
                  ? 'bg-alert-red-container text-on-alert-red-container'
                  : 'bg-emerald-container text-on-emerald-container'
              }`}
            >
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                {vaultFrozen ? 'lock' : 'shield'}
              </span>
              <span>{vaultFrozen ? 'Vault Frozen (Protected)' : 'Live Monitoring Active'}</span>
            </span>

            <label className="inline-flex items-center gap-1.5 font-label text-label-md text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={voiceAutoSpeak}
                onChange={(e) => setVoiceAutoSpeak(e.target.checked)}
                className="accent-vault-blue"
              />
              <span>Auto-speak alerts</span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => void toggleVaultFreeze(!vaultFrozen)}
            className={`px-3.5 py-1.5 rounded font-label text-label-md transition-opacity hover:opacity-90 ${
              vaultFrozen
                ? 'bg-emerald text-on-emerald'
                : 'bg-alert-red text-on-alert-red'
            }`}
          >
            {vaultFrozen ? 'Unfreeze My Vault' : 'Emergency Freeze Vault'}
          </button>
        </div>

        {/* Active AI Voice Alert Display */}
        {voiceAlertLoading ? (
          <div className="bg-canvas border border-vault-blue rounded-md p-gutter-lg flex items-center gap-gutter-md">
            <span className="material-symbols-outlined text-title-lg text-vault-blue animate-spin" aria-hidden="true">
              progress_activity
            </span>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-on-surface">
                AI Security Officer Analyzing Threat &amp; Generating Voice Alert...
              </span>
              <span className="font-body text-body-sm text-on-surface-muted">
                Synthesizing real-time spoken warning via Gemini Voice
              </span>
            </div>
          </div>
        ) : activeVoiceAlert ? (
          <div
            className={`border rounded-md p-gutter-md flex flex-col gap-gutter-sm ${
              activeVoiceAlert.severity === 'critical' || activeVoiceAlert.severity === 'high'
                ? 'bg-alert-red-container border-alert-red text-on-alert-red-container'
                : 'bg-vault-blue-container border-vault-blue text-on-vault-blue-container'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  warning
                </span>
                <span className="font-title text-title-md">{activeVoiceAlert.headline}</span>
              </div>
              <span className="font-mono text-mono-sm uppercase">
                {activeVoiceAlert.severity} · {activeVoiceAlert.timestampUtc}
              </span>
            </div>

            <p className="font-body text-body-sm bg-surface text-on-surface border border-border rounded p-3">
              &ldquo;{activeVoiceAlert.spokenScript}&rdquo;
            </p>

            {activeVoiceAlert.error && (
              <span className="font-body text-body-sm text-alert-red bg-surface px-3 py-1.5 rounded border border-border">
                Voice notice: {activeVoiceAlert.error}
              </span>
            )}

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-1">
              <span className="font-label text-label-sm">
                Recommended: {activeVoiceAlert.actionSummary}
              </span>
              {activeVoiceAlert.audioBase64 && (
                <button
                  type="button"
                  onClick={() => playAlertAudio(activeVoiceAlert)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-surface text-on-surface border border-border font-label text-label-md hover:bg-surface-subtle shrink-0"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    {playingAudio ? 'graphic_eq' : 'volume_up'}
                  </span>
                  <span>{playingAudio ? 'Speaking...' : 'Play Voice Warning'}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-canvas border border-border rounded-md p-gutter-md flex flex-col gap-1">
            <span className="font-title text-title-md text-on-surface">
              No active intrusion detected
            </span>
            <p className="font-body text-body-sm text-on-surface-muted">
              Trigger a hack simulation below or ask the AI Voice Guardian a question to hear how instant threat warnings work.
            </p>
          </div>
        )}

        {/* Test Hack / Intrusion Scenarios */}
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-surface-muted">
            Test Real-Time AI Voice Hack Alerts
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            {scenarios.map((s) => (
              <button
                key={s.label}
                type="button"
                disabled={voiceAlertLoading}
                onClick={() =>
                  void triggerSecurityVoiceAlert({
                    eventType: s.eventType,
                    details: s.details,
                  })
                }
                className="px-3 py-2 rounded bg-surface-subtle border border-border font-label text-label-md text-on-surface hover:border-alert-red text-left disabled:opacity-60"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Talk or Type to AI Voice Guardian */}
        <form onSubmit={(e) => void handleAskSubmit(e)} className="flex flex-wrap items-center gap-gutter-sm pt-2 border-t border-border">
          {hasBrowserSpeechRec && (
            <button
              type="button"
              onClick={handleVoiceMicToggle}
              disabled={voiceAlertLoading}
              className={`inline-flex items-center gap-1 px-3 py-2.5 rounded border font-label text-label-md ${
                listening
                  ? 'bg-alert-red text-on-alert-red border-alert-red'
                  : 'bg-surface-subtle text-on-surface border-border hover:bg-canvas'
              }`}
              title="Speak to AI Voice Guardian"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                {listening ? 'mic' : 'mic_none'}
              </span>
              <span>{listening ? 'Listening...' : 'Speak'}</span>
            </button>
          )}
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder="Ask AI Voice Guardian (e.g. 'Is my wallet safe?' or 'What happened?')"
            className="flex-1 min-w-48 rounded border border-border bg-canvas text-on-surface font-body text-body-sm px-3 py-2.5 focus:border-vault-blue focus:outline-none"
          />
          <button
            type="submit"
            disabled={voiceAlertLoading || !questionInput.trim()}
            className="px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 disabled:opacity-50"
          >
            Ask Voice AI
          </button>
        </form>

        {voiceAlertHistory.length > 1 && (
          <div className="flex flex-col gap-1 border-t border-border pt-gutter-sm">
            <span className="font-label text-label-sm text-on-surface-muted">
              Recent Voice Alerts ({voiceAlertHistory.length})
            </span>
            <div className="flex flex-col gap-1 max-h-24 overflow-y-auto">
              {voiceAlertHistory.slice(1, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => playAlertAudio(item)}
                  className="text-left px-2.5 py-1.5 rounded bg-canvas border border-border hover:border-vault-blue flex items-center justify-between gap-2"
                >
                  <span className="font-body text-body-sm text-on-surface truncate">{item.headline}</span>
                  <span className="font-mono text-mono-sm text-vault-blue shrink-0">Replay</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </article>
    </div>
  );
};
