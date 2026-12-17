import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import { ArrowRight, Check, Home, Lock, ShieldCheck, X } from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { isValidEmailAddress } from '../utils/wallet';
import heroVaultImg from '../assets/images/vault_mpc_hero_1797170583464.jpg';
import { CoinLogo } from './CoinLogo';

const HERO_ROTATING_WORDS = [
  'CRYSTALS-Kyber Protected',
  'Multi-Currency Ready',
  'MPC Shard Secured',
  'Quantum-Resistant',
];

interface SecurityLayerInfo {
  id: 'pqc' | 'qkd' | 'mpc';
  title: string;
  badge: string;
  detail: string;
}

const SECURITY_LAYERS: SecurityLayerInfo[] = [
  {
    id: 'pqc',
    title: 'Post-Quantum Cryptography',
    badge: 'NIST ML-KEM / CRYSTALS-Kyber',
    detail: 'Lattice-based key encapsulation engineered to resist future quantum decryption.',
  },
  {
    id: 'qkd',
    title: 'Quantum Key Distribution',
    badge: 'Hardware Quantum Entropy',
    detail: 'Keys derive from unpredictable quantum noise sources with zero deterministic replay.',
  },
  {
    id: 'mpc',
    title: 'Multi-Party Computation',
    badge: '2-of-3 Isolated Enclaves',
    detail: 'Private key shares remain separated across secure enclaves—never assembled in one place.',
  },
];

interface Web3DotGlobeProps {
  compact?: boolean;
  reduceMotion: boolean;
}

const Web3DotGlobe: React.FC<Web3DotGlobeProps> = ({ compact = false, reduceMotion }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerTiltRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pointCount = compact ? 520 : 880;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const points: { x: number; y: number; z: number; accent: boolean }[] = [];

    for (let i = 0; i < pointCount; i++) {
      const y = 1 - (i / (pointCount - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;
      // Subtle continental clustering wave so dot density evokes a mapped planet
      const wave =
        Math.sin(x * 4.2 + z * 2.5) * Math.cos(y * 3.8 - z * 1.9) +
        0.35 * Math.sin(theta * 3 + y * 5);
      if (wave > -0.28) {
        points.push({ x, y, z, accent: wave > 0.45 });
      }
    }

    let rafId = 0;
    let angle = 0.55;

    const renderFrame = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width === 0 || height === 0) return;

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.min(width, height) * (compact ? 0.37 : 0.39);

      // Faint wireframe orbital circles
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      for (const rScale of [1.08, 1.24, 1.42]) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * rScale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // Atmospheric inner halo
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius * 1.15);
      halo.addColorStop(0, 'rgba(6, 182, 212, 0.16)');
      halo.addColorStop(0.65, 'rgba(14, 165, 233, 0.07)');
      halo.addColorStop(1, 'rgba(4, 6, 10, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Globe rim
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      const yaw = angle + pointerTiltRef.current.x * 0.35;
      const pitch = 0.22 + pointerTiltRef.current.y * 0.22;
      const cosYaw = Math.cos(yaw);
      const sinYaw = Math.sin(yaw);
      const cosPitch = Math.cos(pitch);
      const sinPitch = Math.sin(pitch);

      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const rx = p.x * cosYaw - p.z * sinYaw;
        const rz1 = p.x * sinYaw + p.z * cosYaw;
        const ry = p.y * cosPitch - rz1 * sinPitch;
        const rz = p.y * sinPitch + rz1 * cosPitch;

        if (rz < -0.15) continue;

        const depth = (rz + 1) / 2;
        const px = cx + rx * radius;
        const py = cy + ry * radius;
        const dotSize = (compact ? 1.1 : 1.35) + depth * (compact ? 1.15 : 1.4);
        const alpha = Math.max(0.08, Math.min(0.95, depth * (p.accent ? 1 : 0.72)));

        ctx.fillStyle = p.accent
          ? `rgba(103, 232, 249, ${alpha.toFixed(2)})`
          : `rgba(14, 165, 233, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, dotSize, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduceMotion) {
        angle += 0.0045;
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    const onResize = () => renderFrame();
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [compact, reduceMotion]);

  return (
    <div
      onMouseMove={(e) => {
        if (reduceMotion) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        pointerTiltRef.current = { x: nx, y: ny };
      }}
      onMouseLeave={() => {
        pointerTiltRef.current = { x: 0, y: 0 };
      }}
      className="relative w-full h-full flex items-center justify-center overflow-hidden bg-[#04060B] select-none"
    >
      {/* Faint hex / radial backdrop */}
      <div
        className="absolute inset-0 opacity-30 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 50%, rgba(56,189,248,0.16) 0%, transparent 65%), linear-gradient(rgba(56,189,248,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.05) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 36px 36px, 36px 36px',
        }}
        aria-hidden="true"
      />
      <canvas
        ref={canvasRef}
        className="relative z-10 w-full h-full block"
        aria-label="Interactive rotating Web 3.0 cryptographic network globe"
      />
      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
        <span
          className={`font-display font-bold tracking-[0.14em] text-white drop-shadow-[0_6px_28px_rgba(0,0,0,0.95)] ${
            compact
              ? 'text-2xl sm:text-3xl'
              : 'text-3xl sm:text-5xl md:text-6xl'
          }`}
        >
          WEB 3.0
        </span>
      </div>
    </div>
  );
};

interface MpcEnclaveVisualProps {
  reduceMotion: boolean;
}

const MpcEnclaveVisual: React.FC<MpcEnclaveVisualProps> = ({ reduceMotion }) => {
  const [activeNode, setActiveNode] = useState<'device' | 'cloud' | 'guardian'>('device');

  const nodeDescriptions: Record<'device' | 'cloud' | 'guardian', { title: string; subtitle: string }> = {
    device: {
      title: 'Device Passkey Enclave (SHARD-A1)',
      subtitle: 'Hardware-bound WebAuthn enclave signs locally without exposing private key material.',
    },
    cloud: {
      title: 'Zero-Knowledge Cloud Enclave (SHARD-B2)',
      subtitle: 'Encrypted threshold share distributed across geographically isolated nodes.',
    },
    guardian: {
      title: 'Recovery Guardian Quorum (SHARD-C3)',
      subtitle: '2-of-3 signature threshold ensures zero single point of compromise.',
    },
  };

  return (
    <div className="relative w-full max-w-[540px] mx-auto select-none">
      {/* Ambient radial halo behind 3D sculptural core */}
      <div
        className="absolute inset-8 rounded-full bg-gradient-to-tr from-indigo-600/20 via-sky-500/10 to-purple-500/20 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative rounded-3xl bg-[#07080F]/90 border border-white/10 p-4 sm:p-6 overflow-hidden shadow-2xl">
        {/* SVG Isometric Conduit Architecture + Floating Core */}
        <svg
          viewBox="0 0 520 390"
          className="w-full h-auto"
          role="img"
          aria-label="Multi-Party Computation enclave shard network diagram"
        >
          <defs>
            <linearGradient id="conduitDark" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1B1D29" />
              <stop offset="100%" stopColor="#0D0E16" />
            </linearGradient>
            <linearGradient id="shardCobalt" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#818CF8" />
              <stop offset="100%" stopColor="#4F46E5" />
            </linearGradient>
            <linearGradient id="phoneBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A5B4FC" />
              <stop offset="100%" stopColor="#6366F1" />
            </linearGradient>
            <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(129, 140, 248, 0.45)" />
              <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
            </radialGradient>
          </defs>

          {/* Subtle platform grid floor */}
          <ellipse cx="265" cy="238" rx="220" ry="118" fill="url(#coreGlow)" opacity="0.55" />

          {/* Sculpted obsidian circuit tracks */}
          <path
            d="M 95 100 C 150 130, 190 175, 260 220 C 330 265, 385 288, 438 315"
            fill="none"
            stroke="#1A1C28"
            strokeWidth="26"
            strokeLinecap="round"
          />
          <path
            d="M 105 265 C 165 240, 200 235, 260 220 C 325 202, 365 155, 410 105"
            fill="none"
            stroke="#1A1C28"
            strokeWidth="24"
            strokeLinecap="round"
          />
          <path
            d="M 205 78 C 230 120, 250 165, 260 220"
            fill="none"
            stroke="#161823"
            strokeWidth="20"
            strokeLinecap="round"
          />

          {/* Glowing kinetic signal pulses along conduits */}
          <path
            d="M 95 100 C 150 130, 190 175, 260 220 C 330 265, 385 288, 438 315"
            fill="none"
            stroke="#6366F1"
            strokeWidth="2.5"
            strokeDasharray="10 22"
            strokeLinecap="round"
          >
            {!reduceMotion && (
              <animate
                attributeName="stroke-dashoffset"
                from="64"
                to="0"
                dur="2.8s"
                repeatCount="indefinite"
              />
            )}
          </path>
          <path
            d="M 105 265 C 165 240, 200 235, 260 220 C 325 202, 365 155, 410 105"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeDasharray="8 20"
            strokeLinecap="round"
          >
            {!reduceMotion && (
              <animate
                attributeName="stroke-dashoffset"
                from="0"
                to="56"
                dur="3.2s"
                repeatCount="indefinite"
              />
            )}
          </path>

          {/* Central Glass Enclave Dome Base */}
          <ellipse cx="268" cy="242" rx="76" ry="44" fill="#232635" stroke="#475569" strokeWidth="1.5" />
          <ellipse cx="268" cy="233" rx="64" ry="35" fill="#11131C" stroke="#818CF8" strokeOpacity="0.4" strokeWidth="1.5" />
          <ellipse cx="268" cy="222" rx="54" ry="28" fill="rgba(165, 180, 252, 0.14)" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />

          {/* Floating Enclave Core Spheres inside glass dome */}
          <circle cx="242" cy="232" r="14" fill="url(#shardCobalt)" />
          <circle cx="278" cy="238" r="12" fill="#E2E8F0" fillOpacity="0.85" />
          <circle cx="305" cy="224" r="11" fill="#6366F1" fillOpacity="0.9" />

          {/* Floating Smartphone Vault Node */}
          <g
            transform="translate(248, 66) rotate(11)"
            style={{ cursor: 'pointer' }}
            onClick={() => setActiveNode('device')}
          >
            {!reduceMotion && (
              <animateTransform
                attributeName="transform"
                type="translate"
                values="248 66; 248 56; 248 66"
                dur="4.5s"
                repeatCount="indefinite"
                additive="replace"
              />
            )}
            <rect x="0" y="0" width="66" height="122" rx="14" fill="#4338CA" />
            <rect x="3" y="2" width="62" height="118" rx="12" fill="url(#phoneBody)" />
            <rect x="9" y="10" width="50" height="82" rx="7" fill="#CBD5E1" fillOpacity="0.9" />
            <circle cx="20" cy="105" r="4.5" fill="#312E81" />
            <circle cx="34" cy="105" r="4.5" fill="#312E81" />
            <circle cx="48" cy="105" r="4.5" fill="#312E81" />
          </g>

          {/* Left Interactive Shard Node (Cloud Enclave) */}
          <g
            transform="translate(62, 232)"
            style={{ cursor: 'pointer' }}
            onClick={() => setActiveNode('cloud')}
          >
            <rect
              x="0"
              y="0"
              width="52"
              height="44"
              rx="12"
              fill={activeNode === 'cloud' ? '#6366F1' : '#4F46E5'}
              stroke="#C7D2FE"
              strokeWidth={activeNode === 'cloud' ? '2' : '1'}
            />
            <circle cx="26" cy="22" r="9" fill="none" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx="26" cy="22" r="3" fill="#FFFFFF" />
          </g>

          {/* Top-Left Anchor Node */}
          <g transform="translate(174, 52)">
            <rect x="0" y="0" width="44" height="32" rx="8" fill="#818CF8" fillOpacity="0.9" />
          </g>

          {/* Right Interactive Guardian Node */}
          <g
            transform="translate(384, 146)"
            style={{ cursor: 'pointer' }}
            onClick={() => setActiveNode('guardian')}
          >
            <rect
              x="0"
              y="0"
              width="52"
              height="44"
              rx="12"
              fill={activeNode === 'guardian' ? '#38BDF8' : '#6366F1'}
              stroke="#E0F2FE"
              strokeWidth={activeNode === 'guardian' ? '2' : '1'}
            />
            <circle cx="19" cy="22" r="4" fill="#FFFFFF" />
            <circle cx="33" cy="22" r="4" fill="#FFFFFF" />
          </g>

          {/* Bottom-right Capsule Endcap */}
          <rect x="415" y="295" width="38" height="24" rx="12" fill="#475569" />
          <rect x="68" y="82" width="38" height="24" rx="12" fill="#475569" />
        </svg>

        {/* Interactive Shard Inspector Strip */}
        <div className="mt-2 pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs font-semibold text-indigo-300">
              {nodeDescriptions[activeNode].title}
            </span>
            <span className="text-xs text-zinc-400">
              {nodeDescriptions[activeNode].subtitle}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(['device', 'cloud', 'guardian'] as const).map((key, idx) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveNode(key)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap ${
                  activeNode === key
                    ? 'bg-white text-[#05050A]'
                    : 'bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10'
                }`}
              >
                Shard {idx + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const LandingView: React.FC = () => {
  const {
    user,
    isAdmin,
    cryptoCatalog,
    navigate,
    openProfileSection,
    openAuthGate,
    setPendingSignupEmail,
    showToast,
  } = useVault();

  const shouldReduceMotion = !!useReducedMotion();
  const [wordIndex, setWordIndex] = useState(0);
  const [activeLayerId, setActiveLayerId] = useState<'pqc' | 'qkd' | 'mpc'>('pqc');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadError, setLeadError] = useState('');
  const [showWhitepaper, setShowWhitepaper] = useState(false);

  const showcaseRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: pageProgress } = useScroll();
  const { scrollYProgress: showcaseProgress } = useScroll({
    target: showcaseRef,
    offset: ['start end', 'end start'],
  });

  const showcaseScale = useTransform(showcaseProgress, [0, 0.45, 1], [0.95, 1, 0.98]);
  const showcaseGlowOpacity = useTransform(showcaseProgress, [0, 0.5, 1], [0.6, 1, 0.7]);

  // Kinetic hero badge phrase rotation
  useEffect(() => {
    if (shouldReduceMotion) return;
    const id = window.setInterval(() => {
      setWordIndex((prev) => (prev + 1) % HERO_ROTATING_WORDS.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [shouldReduceMotion]);

  useEffect(() => {
    if (!showWhitepaper) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowWhitepaper(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showWhitepaper]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: shouldReduceMotion ? 'auto' : 'smooth' });
  };

  const handleCreateWalletClick = () => {
    if (user) {
      navigate('dashboard');
    } else {
      openAuthGate();
    }
  };

  const handleAccessWalletClick = () => {
    if (user) {
      navigate('dashboard');
    } else {
      openAuthGate();
    }
  };

  const handleLeadEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = leadEmail.trim();
    if (!isValidEmailAddress(cleaned)) {
      setLeadError('Enter a valid email address to continue.');
      return;
    }
    setLeadError('');
    setPendingSignupEmail(cleaned);
    showToast(
      'Email saved for onboarding',
      `Continue setting up your quantum-protected wallet as ${cleaned}.`,
      'emerald'
    );
    if (user) {
      navigate('dashboard');
    } else {
      openAuthGate();
    }
  };

  const marqueeItems = useMemo(() => {
    const assetItems = cryptoCatalog.map((item) => ({
      key: item.symbol,
      symbol: item.symbol,
      name: item.name,
      metric:
        item.priceUsd > 0
          ? `$${item.priceUsd.toLocaleString('en-US', {
              minimumFractionDigits: item.priceUsd < 10 ? 2 : 0,
              maximumFractionDigits: item.priceUsd < 10 ? 3 : 0,
            })}`
          : item.networkLabel,
    }));
    const standards = [
      { key: 'kyber', symbol: 'PQC', name: 'CRYSTALS-Kyber', metric: 'NIST Approved' },
      { key: 'mpc', symbol: 'MPC', name: '2-of-3 Enclaves', metric: 'Zero Plaintext' },
      { key: 'qkd', symbol: 'QKD', name: 'Quantum Entropy', metric: 'EVM Compatible' },
    ];
    return [...assetItems, ...standards];
  }, [cryptoCatalog]);

  const activeLayer =
    SECURITY_LAYERS.find((layer) => layer.id === activeLayerId) ?? SECURITY_LAYERS[0];

  const heroLineWords1 = ['Your', 'Web3-Protected', 'Asset'];
  const heroLineWords2 = ['Account.'];

  return (
    <div className="min-h-screen flex flex-col bg-[#05050A] text-white selection:bg-violet-500/40 selection:text-white">
      {/* Subtle Top Scroll Progress Bar */}
      <motion.div
        style={{ scaleX: shouldReduceMotion ? 0 : pageProgress }}
        className="fixed top-0 left-0 right-0 h-[2px] origin-left bg-gradient-to-r from-cyan-400 via-violet-500 to-rose-500 z-50 pointer-events-none"
        aria-hidden="true"
      />

      {/* Sticky Obsidian Single-Row Three-Zone Navbar */}
      <header className="sticky top-0 z-40 bg-[#05050A]/80 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' })}
            className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded"
          >
            Webthreeledgerbackup
          </button>

          {/* Zone 2: Clean Typographic Nav Links */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-400">
            <button
              type="button"
              onClick={() => scrollTo('platforms')}
              className="hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-white after:transition-all after:duration-200"
            >
              Platforms
            </button>
            <button
              type="button"
              onClick={() => scrollTo('features')}
              className="hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-white after:transition-all after:duration-200"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollTo('integrations')}
              className="hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0 relative py-1 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1px] after:w-0 hover:after:w-full after:bg-white after:transition-all after:duration-200"
            >
              Integrations
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleCreateWalletClick}
              className="min-h-[42px] px-5 sm:px-6 py-2 rounded-full bg-white text-[#05050A] text-sm font-semibold transition-all duration-200 hover:bg-zinc-100 hover:shadow-[0_0_24px_rgba(255,255,255,0.28)] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              {user ? 'Dashboard' : 'Create Wallet'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 relative overflow-x-clip">
        {/* Ambient Web3 Background Glows */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[760px] overflow-hidden" aria-hidden="true">
          <div className="absolute left-1/2 -top-40 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-gradient-to-r from-cyan-500/10 via-violet-500/12 to-rose-500/10 blur-[120px]" />
          <div
            className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
              backgroundSize: '64px 64px',
            }}
          />
        </div>

        {/* SECTION 1: Hero */}
        <section id="hero" className="relative z-10 max-w-5xl mx-auto px-4 sm:px-8 pt-14 sm:pt-24 pb-12 sm:pb-16 text-center">
          {/* Kinetic cycling protection phrase */}
          <div className="h-7 mb-5 flex items-center justify-center overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.span
                key={HERO_ROTATING_WORDS[wordIndex]}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="text-xs sm:text-sm font-medium tracking-[0.18em] uppercase bg-gradient-to-r from-cyan-300 via-violet-300 to-rose-300 bg-clip-text text-transparent"
              >
                {HERO_ROTATING_WORDS[wordIndex]}
              </motion.span>
            </AnimatePresence>
          </div>

          {/* Staggered Kinetic Word Reveal Hero Headline */}
          <h1
            className="font-display font-bold tracking-tight text-white text-balance mx-auto max-w-4xl"
            style={{ fontSize: 'clamp(2.45rem, 6vw, 4.75rem)', lineHeight: 1.07 }}
          >
            <span className="block">
              {heroLineWords1.map((word, idx) => (
                <motion.span
                  key={word}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.52,
                    delay: idx * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className={`inline-block mr-[0.26em] ${
                    word === 'Web3-Protected'
                      ? 'bg-gradient-to-r from-white via-cyan-200 to-violet-300 bg-clip-text text-transparent'
                      : ''
                  }`}
                >
                  {word}
                </motion.span>
              ))}
            </span>
            <span className="block">
              {heroLineWords2.map((word) => (
                <motion.span
                  key={word}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.52,
                    delay: 0.26,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="inline-block"
                >
                  {word}
                </motion.span>
              ))}
            </span>
          </h1>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto leading-relaxed text-pretty"
          >
            Create your <strong className="text-white font-semibold">WEBTHREELEDGERBACKUP account</strong> today and
            experience quantum-secured storage for{' '}
            <strong className="text-white font-semibold">XRP, XLM, Bitcoin, Ethereum</strong> and 100+ digital
            assets. Your account is protected by post-quantum cryptography, ensuring your funds remain safe even
            against future quantum computers.
          </motion.p>

          {/* Hero CTAs */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="mt-9 flex flex-wrap items-center justify-center gap-4"
          >
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="min-h-[48px] px-7 py-3 rounded-full bg-white text-[#05050A] text-sm font-semibold transition-all duration-200 hover:bg-zinc-100 hover:shadow-[0_0_28px_rgba(255,255,255,0.3)] active:scale-[0.98] whitespace-nowrap inline-flex items-center gap-2"
                >
                  <span>Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate('wallet')}
                  className="min-h-[48px] px-7 py-3 rounded-full border border-white/25 bg-white/[0.03] text-white text-sm font-semibold transition-all duration-200 hover:bg-white/[0.1] hover:border-white/50 active:scale-[0.98] whitespace-nowrap"
                >
                  Open Wallet
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCreateWalletClick}
                  className="min-h-[48px] px-7 py-3 rounded-full bg-white text-[#05050A] text-sm font-semibold transition-all duration-200 hover:bg-zinc-100 hover:shadow-[0_0_28px_rgba(255,255,255,0.3)] active:scale-[0.98] whitespace-nowrap"
                >
                  Create Wallet
                </button>

                <button
                  type="button"
                  onClick={handleAccessWalletClick}
                  className="min-h-[48px] px-7 py-3 rounded-full border border-white/25 bg-white/[0.03] text-white text-sm font-semibold transition-all duration-200 hover:bg-white/[0.1] hover:border-white/50 active:scale-[0.98] whitespace-nowrap"
                >
                  Access Wallet
                </button>
              </>
            )}
          </motion.div>

          {/* Continuous Web3 Market & Protocol Marquee */}
          <div className="mt-10 relative max-w-4xl mx-auto overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
            <div className={`flex w-max items-center gap-8 ${shouldReduceMotion ? '' : 'animate-web3-marquee'}`}>
              {[...marqueeItems, ...marqueeItems].map((item, idx) => (
                <div
                  key={`${item.key}-${idx}`}
                  className="inline-flex items-center gap-2.5 text-xs text-zinc-400 whitespace-nowrap"
                >
                  <CoinLogo symbol={item.symbol} size="xs" />
                  <span className="font-mono font-semibold text-white">{item.symbol}</span>
                  <span>{item.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{item.metric}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 2: Glowing WEB 3.0 Showcase Card (Teal-to-Coral Backlight + Rotating Dotted Globe) */}
        <section ref={showcaseRef} className="max-w-6xl mx-auto px-4 sm:px-8 pb-20 sm:pb-28">
          <motion.div
            style={shouldReduceMotion ? undefined : { scale: showcaseScale }}
            className="relative rounded-[28px] overflow-hidden border border-white/10 bg-[#070910] p-3 sm:p-5 md:p-7 shadow-[0_30px_90px_rgba(0,0,0,0.8)]"
          >
            {/* Atmospheric Left Teal & Right Coral-Orange Glow */}
            <motion.div
              style={shouldReduceMotion ? undefined : { opacity: showcaseGlowOpacity }}
              className="pointer-events-none absolute inset-0"
              aria-hidden="true"
            >
              <div className="absolute -left-20 top-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-teal-500/35 blur-[110px]" />
              <div className="absolute -right-20 top-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-orange-500/40 blur-[120px]" />
            </motion.div>

            {/* Centered Dark Frame Housing the Rotating WEB 3.0 Particle Globe */}
            <div className="relative z-10 max-w-4xl mx-auto aspect-[16/10] sm:aspect-[16/9] rounded-2xl overflow-hidden border border-white/10 bg-[#04060B]">
              <Web3DotGlobe reduceMotion={shouldReduceMotion} />
            </div>
          </motion.div>
        </section>

        {/* SECTION 3: Scale For Global Adoption */}
        <section id="platforms" className="max-w-6xl mx-auto px-4 sm:px-8 py-16 sm:py-24 text-center">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl mx-auto"
          >
            <p className="text-[11px] sm:text-xs font-medium uppercase tracking-[0.22em] text-zinc-400">
              Trusted by many across the world
            </p>
            <h2
              className="mt-4 font-display font-bold tracking-tight text-white text-balance"
              style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.35rem)', lineHeight: 1.12 }}
            >
              Scale For Global Adoption
            </h2>
            <p className="mt-4 text-sm sm:text-base text-zinc-300">
              Every account comes with advanced quantum protection and multi-currency support
            </p>
          </motion.div>

          <div className="mt-14 sm:mt-16 grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12">
            {/* Pillar 1: Quantum-Protected (purple glow tile) */}
            <motion.article
              initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.45, delay: 0.04 }}
              whileHover={shouldReduceMotion ? undefined : { y: -4 }}
              className="group flex flex-col items-center text-center"
            >
              <div className="relative w-14 h-14 rounded-xl bg-[#11121A] border border-purple-400/25 flex items-center justify-center shadow-[0_0_40px_rgba(168,85,247,0.45)] group-hover:shadow-[0_0_52px_rgba(168,85,247,0.7)] transition-shadow duration-200">
                <Lock className="w-6 h-6 text-white" strokeWidth={1.75} />
              </div>
              <h3 className="mt-7 text-base sm:text-lg font-semibold text-white">Quantum-Protected</h3>
              <p className="mt-3 text-sm text-zinc-400 leading-relaxed max-w-xs">
                Your account uses NIST-approved post-quantum cryptography, ensuring your assets remain secure even
                against future quantum computers.
              </p>
            </motion.article>

            {/* Pillar 2: Multi-Currency Account */}
            <motion.article
              initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.45, delay: 0.12 }}
              whileHover={shouldReduceMotion ? undefined : { y: -4 }}
              className="group flex flex-col items-center text-center"
            >
              <div className="w-14 h-14 rounded-xl bg-[#11121A] border border-white/10 flex items-center justify-center group-hover:border-cyan-400/40 group-hover:shadow-[0_0_36px_rgba(34,211,238,0.3)] transition-all duration-200">
                <Home className="w-6 h-6 text-white" strokeWidth={1.75} />
              </div>
              <h3 className="mt-7 text-base sm:text-lg font-semibold text-white">Multi-Currency Account</h3>
              <p className="mt-3 text-sm text-zinc-400 leading-relaxed max-w-xs">
                Manage XRP, XLM, Bitcoin, Ethereum and 100+ assets from a single quantum-secured account. No need for
                multiple wallets.
              </p>
              <div className="mt-4 flex items-center justify-center -space-x-2" aria-hidden="true">
                {['BTC', 'ETH', 'SOL', 'XRP', 'XLM', 'USDC'].map((sym) => (
                  <CoinLogo key={sym} symbol={sym} size="xs" className="ring-2 ring-[#05050A]" />
                ))}
              </div>
            </motion.article>

            {/* Pillar 3: Dedicated Account Support */}
            <motion.article
              initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.45, delay: 0.2 }}
              whileHover={shouldReduceMotion ? undefined : { y: -4 }}
              className="group flex flex-col items-center text-center"
            >
              <div className="w-14 h-14 rounded-xl bg-[#11121A] border border-white/10 flex items-center justify-center group-hover:border-emerald-400/40 group-hover:shadow-[0_0_36px_rgba(16,185,129,0.3)] transition-all duration-200">
                <ShieldCheck className="w-6 h-6 text-white" strokeWidth={1.75} />
              </div>
              <h3 className="mt-7 text-base sm:text-lg font-semibold text-white">Dedicated Account Support</h3>
              <p className="mt-3 text-sm text-zinc-400 leading-relaxed max-w-xs">
                24/7 support for all account holders. Average 2-minute response time for account-related inquiries.
              </p>
            </motion.article>
          </div>
        </section>

        {/* SECTION 4: Join the fastest growing ecosystem + Purple-Magenta-Crimson Gradient Card */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-8 pt-14 pb-10 sm:pt-20 sm:pb-12">
          <motion.h2
            initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="text-center font-display font-bold tracking-tight text-white text-balance max-w-2xl mx-auto mb-12 sm:mb-14"
            style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.35rem)', lineHeight: 1.12 }}
          >
            Join the fastest growing ecosystem
          </motion.h2>

          {/* Mesh Gradient Card */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="relative rounded-[28px] overflow-hidden border border-white/15 p-7 sm:p-12 lg:p-14 animate-web3-gradient"
            style={{
              backgroundImage:
                'radial-gradient(circle at 8% 12%, #4338CA 0%, transparent 45%), radial-gradient(circle at 92% 85%, #BE123C 0%, transparent 48%), linear-gradient(125deg, #4C1D95 0%, #86198F 46%, #9F1239 100%)',
            }}
          >
            {/* Floating geometric torus accent */}
            <div
              className="pointer-events-none hidden md:block absolute left-[46%] bottom-6 w-20 h-20 rounded-full border-[10px] border-amber-300/75 shadow-[0_12px_36px_rgba(251,146,60,0.45)] animate-web3-float"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none hidden md:block absolute left-[46.5%] bottom-[68px] w-7 h-7 rounded-full border-[6px] border-white/90 animate-web3-float"
              aria-hidden="true"
            />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy & Interactive Layer Selectors */}
              <div className="lg:col-span-6 flex flex-col items-start text-left">
                <h3
                  className="font-display font-bold tracking-tight text-white text-balance"
                  style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)', lineHeight: 1.15 }}
                >
                  How Your Account Stays Quantum-Secure
                </h3>
                <p className="mt-4 text-sm sm:text-base text-white/85 leading-relaxed max-w-lg">
                  Your WEBTHREELEDGERBACKUP account utilizes CRYSTALS-Kyber, the NIST-approved quantum-resistant
                  algorithm. This ensures your private keys cannot be broken by quantum computers.
                </p>

                <div className="mt-7 flex flex-col gap-3 w-full max-w-md">
                  {SECURITY_LAYERS.map((layer) => {
                    const isSelected = activeLayerId === layer.id;
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        onClick={() => setActiveLayerId(layer.id)}
                        className={`flex items-center gap-3 text-left rounded-xl px-3 py-2 transition-all duration-150 ${
                          isSelected ? 'bg-white/15' : 'hover:bg-white/10'
                        }`}
                      >
                        <span className="w-6 h-6 rounded-full bg-white/30 text-white inline-flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                        </span>
                        <span className="text-sm sm:text-base font-medium text-white">{layer.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Holographic Cyber-Lock Showcase */}
              <div className="lg:col-span-6 flex justify-center lg:justify-end">
                <div className="relative w-full max-w-md rounded-2xl overflow-hidden border border-white/25 bg-[#090B14] shadow-[0_24px_70px_rgba(0,0,0,0.55)]">
                  <div className="aspect-[16/10] w-full overflow-hidden relative">
                    <img
                      src={heroVaultImg}
                      alt="Holographic post-quantum padlock securing Webthreeledgerbackup assets"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-85"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-tr from-[#05060C]/85 via-cyan-500/15 to-transparent"
                      aria-hidden="true"
                    />
                    {/* Glowing padlock hologram focal overlay */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <motion.div
                        animate={shouldReduceMotion ? undefined : { scale: [1, 1.04, 1] }}
                        transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                        className="w-20 h-20 rounded-2xl bg-cyan-400/20 backdrop-blur-md border border-cyan-300/60 flex items-center justify-center shadow-[0_0_40px_rgba(34,211,238,0.45)]"
                      >
                        <Lock className="w-9 h-9 text-cyan-200" strokeWidth={1.75} />
                      </motion.div>
                    </div>
                  </div>

                  {/* Interactive Detail Footer inside card */}
                  <div className="p-4 border-t border-white/10 bg-[#070911]/95">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-cyan-300">{activeLayer.badge}</span>
                      <span className="text-[11px] font-medium text-white/60">Active layer</span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-300 leading-relaxed">{activeLayer.detail}</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* SECTION 5: Quantum Key Distribution (Silver -> Violet -> Pink -> Peach Gradient Card) */}
        <section className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-[28px] overflow-hidden border border-white/15 p-7 sm:p-12 lg:p-14 animate-web3-gradient"
            style={{
              backgroundImage:
                'linear-gradient(118deg, #C7D0DA 0%, #B8C4E0 28%, #9D8DF1 48%, #D946EF 72%, #F43F5E 86%, #FDBA74 100%)',
            }}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Dark WEB 3.0 Visual Frame */}
              <div className="lg:col-span-6">
                <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-white/20 shadow-[0_24px_60px_rgba(15,23,42,0.4)] bg-[#04060B]">
                  <Web3DotGlobe compact reduceMotion={shouldReduceMotion} />
                </div>
              </div>

              {/* Right Content */}
              <div className="lg:col-span-6 flex flex-col items-start text-left">
                <h3
                  className="font-display font-bold tracking-tight text-white drop-shadow-sm"
                  style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)', lineHeight: 1.15 }}
                >
                  Quantum Key Distribution
                </h3>
                <p className="mt-4 text-sm sm:text-base text-white/95 leading-relaxed max-w-lg">
                  When you create an account, your keys are generated using quantum entropy sources, providing true
                  randomness that cannot be predicted or replicated.
                </p>

                <ul className="mt-7 flex flex-col gap-3.5">
                  {['ETH Compatibility', 'Scalability', 'Developer Experience'].map((label) => (
                    <li key={label} className="flex items-center gap-3 text-sm sm:text-base font-medium text-white">
                      <span className="w-6 h-6 rounded-full bg-white/30 text-white inline-flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                      </span>
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        </section>

        {/* SECTION 6: Multi-Party Computation Asymmetric Split */}
        <section id="integrations" className="max-w-6xl mx-auto px-4 sm:px-8 py-16 sm:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-5 flex flex-col items-start text-left"
            >
              <h2
                className="font-display font-bold tracking-tight text-white text-balance"
                style={{ fontSize: 'clamp(2.1rem, 4.2vw, 3.25rem)', lineHeight: 1.1 }}
              >
                Multi-Party Computation
              </h2>
              <p className="mt-5 text-sm sm:text-base text-zinc-400 leading-relaxed max-w-md">
                Your account&apos;s private keys are split into shards distributed across secure enclaves. No single
                entity ever has access to your complete key.
              </p>

              <button
                type="button"
                onClick={() => (user ? navigate('wallet') : openAuthGate())}
                className="group mt-8 min-h-[48px] px-6 py-3 rounded-full bg-white text-[#05050A] text-sm font-semibold inline-flex items-center gap-2.5 transition-all duration-200 hover:bg-zinc-100 hover:shadow-[0_0_28px_rgba(255,255,255,0.25)] active:scale-[0.98] whitespace-nowrap"
              >
                <span>Explore Integrations</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            </motion.div>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7"
            >
              <MpcEnclaveVisual reduceMotion={shouldReduceMotion} />
            </motion.div>
          </div>
        </section>

        {/* SECTION 7: Try Webthreeledgerbackup! CTA Card */}
        <section className="max-w-6xl mx-auto px-4 sm:px-8 pb-20 sm:pb-24">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-[28px] overflow-hidden border border-white/15 px-6 py-14 sm:px-12 sm:py-20 text-center animate-web3-gradient"
            style={{
              backgroundImage:
                'radial-gradient(circle at 12% 85%, #BE123C 0%, transparent 45%), radial-gradient(circle at 90% 15%, #38BDF8 0%, transparent 45%), linear-gradient(115deg, #881337 0%, #4C1D95 52%, #1D4ED8 100%)',
            }}
          >
            <h2
              className="font-display font-bold tracking-tight text-white text-balance"
              style={{ fontSize: 'clamp(2rem, 4.5vw, 3.25rem)', lineHeight: 1.12 }}
            >
              Try Webthreeledgerbackup!
            </h2>
            <p className="mt-3 text-sm sm:text-base text-white/85">
              Your Web3-Protected Asset Account.
            </p>

            {user ? (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="min-h-[48px] px-8 py-3 rounded-full bg-white text-[#05050A] text-sm font-semibold transition-all duration-200 hover:bg-zinc-100 hover:shadow-[0_0_28px_rgba(255,255,255,0.28)] active:scale-[0.98] whitespace-nowrap inline-flex items-center gap-2"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              /* Glassmorphic Pill Email Form */
              <form
                onSubmit={handleLeadEmailSubmit}
                className="mt-8 max-w-md mx-auto flex flex-col gap-2"
                noValidate
              >
                <div className="flex items-center rounded-full bg-white/15 backdrop-blur-md border border-white/25 p-1.5 pl-5 focus-within:border-white/60 transition-colors">
                  <label htmlFor="landing-email-start" className="sr-only">
                    Enter your email
                  </label>
                  <input
                    id="landing-email-start"
                    type="email"
                    value={leadEmail}
                    onChange={(e) => {
                      setLeadEmail(e.target.value);
                      if (leadError) setLeadError('');
                    }}
                    placeholder="Enter your email"
                    className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-white/75 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-6 py-2 rounded-full bg-white text-[#05050A] text-sm font-semibold transition-all duration-200 hover:bg-zinc-100 active:scale-[0.98] whitespace-nowrap shrink-0"
                  >
                    Start here
                  </button>
                </div>
                {leadError && <span className="text-xs text-rose-200 font-medium">{leadError}</span>}
              </form>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm text-white/90">
              {['Quantum Protected', 'Global Access', 'Encryption'].map((badge) => (
                <div key={badge} className="inline-flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-white/25 inline-flex items-center justify-center">
                    <Check className="w-3 h-3 text-white" strokeWidth={2.5} />
                  </span>
                  <span>{badge}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </section>
      </main>

      {/* SECTION 8: Minimal Obsidian Footer */}
      <footer className="border-t border-white/10 bg-[#05050A] pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-12 pb-10 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5">
            <span className="text-base font-medium text-zinc-400">Webthreeledgerbackup</span>
          </div>

          <div className="md:col-span-3 flex flex-col gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              About
            </span>
            <button
              type="button"
              onClick={() => scrollTo('platforms')}
              className="text-left text-sm text-zinc-400 hover:text-white transition-colors"
            >
              About us
            </button>
            <button
              type="button"
              onClick={() => scrollTo('features')}
              className="text-left text-sm text-zinc-400 hover:text-white transition-colors"
            >
              Our vision
            </button>
            <button
              type="button"
              onClick={() => navigate('recovery-walkthrough')}
              className="text-left text-sm text-zinc-400 hover:text-white transition-colors"
            >
              Careers
            </button>
          </div>

          <div className="md:col-span-4 flex flex-col gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              Support
            </span>
            <button
              type="button"
              onClick={handleAccessWalletClick}
              className="text-left text-sm text-zinc-400 hover:text-white transition-colors"
            >
              Support Center
            </button>
            <button
              type="button"
              onClick={() => setShowWhitepaper(true)}
              className="text-left text-sm text-zinc-400 hover:text-white transition-colors"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => openProfileSection('activity')}
              className="text-left text-sm text-zinc-400 hover:text-white transition-colors"
            >
              Security
            </button>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth' })}
              className="text-left text-sm text-zinc-400 hover:text-white transition-colors"
            >
              Sitemap
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('admin-secops')}
                className="text-left text-sm text-cyan-400 hover:text-cyan-300 transition-colors"
              >
                SecOps Console
              </button>
            )}
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 border-t border-white/[0.06]">
          <p className="text-xs text-zinc-500">
            Copyright: © Webthreeledgerbackup. All Rights Reserved.
          </p>
        </div>
      </footer>

      {/* Quantum Security & Terms Modal */}
      {showWhitepaper && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="whitepaper-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowWhitepaper(false);
          }}
        >
          <div className="bg-[#0D0F18] border border-white/15 rounded-2xl max-w-xl w-full max-h-[85vh] overflow-y-auto overscroll-contain p-5 sm:p-7 flex flex-col gap-5 text-white">
            <header className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <h3 id="whitepaper-title" className="text-lg font-semibold text-white">
                  Webthreeledgerbackup Post-Quantum Architecture
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  CRYSTALS-Kyber Post-Quantum Cryptography + Quantum Key Distribution + 2-of-3 MPC
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWhitepaper(false)}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            <div className="flex flex-col gap-3 text-sm text-zinc-300 leading-relaxed">
              <p>
                <strong className="text-white">1. NIST CRYSTALS-Kyber Protection:</strong> Account keys leverage
                lattice-based post-quantum cryptography paired with quantum entropy sources so XRP, XLM, Bitcoin,
                Ethereum, and 100+ digital assets stay safe against future quantum computers.
              </p>
              <p>
                <strong className="text-white">2. Distributed Enclave MPC Sharding:</strong> Private keys are split
                into 2-of-3 shards across your Passkey enclave (SHARD-A1), zero-knowledge encrypted cloud backup
                (SHARD-B2), and trusted guardian or timelock (SHARD-C3)—no single entity holds the full key.
              </p>
              <p>
                <strong className="text-white">3. Isolated Asset &amp; Yield Accounts:</strong> Every account connects
                cleanly to EVM integrations and DeFi backups while preserving strict non-custodial ownership.
              </p>
            </div>

            <footer className="pt-4 border-t border-white/10 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowWhitepaper(false);
                  showToast('Security specification downloaded', 'Webthreeledgerbackup_PQC_Architecture.pdf', 'blue');
                }}
                className="min-h-[42px] px-4 py-2 rounded-full border border-white/20 text-sm font-medium text-white hover:bg-white/10"
              >
                Download PDF summary
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowWhitepaper(false);
                  handleCreateWalletClick();
                }}
                className="min-h-[42px] px-5 py-2 rounded-full bg-white text-[#05050A] text-sm font-semibold hover:bg-zinc-100"
              >
                {user ? 'Dashboard' : 'Create Wallet'}
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
};
