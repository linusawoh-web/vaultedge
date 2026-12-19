import type { AppScreen } from '../context/VaultContext';

export interface SupportMessage {
  id: string;
  threadId: string;
  sender: 'visitor' | 'admin' | 'system';
  channel: 'web' | 'telegram';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface SupportThread {
  id: string;
  shortCode: string;
  visitorName: string;
  visitorEmail: string;
  userId: string;
  isGuest: boolean;
  country: string;
  countryCode: string;
  city: string;
  flag: string;
  page: string;
  status: 'open' | 'resolved';
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  lastMessagePreview: string;
  unreadForAdmin: number;
  unreadForVisitor: number;
  visitorOnline: boolean;
  messages: SupportMessage[];
}

export interface TelegramStatusInfo {
  configured: boolean;
  hasBotToken: boolean;
  hasChatId: boolean;
  botUsername: string;
  mode: 'polling' | 'webhook' | 'disabled' | 'error';
  lastError: string;
  ntfyConfigured?: boolean;
  ntfyLastError?: string;
}

export interface SupportVisitorAlert {
  type: 'visitor_open' | 'visitor_message';
  thread: SupportThread;
  message?: SupportMessage;
  summary: string;
}

export const SCREEN_LABELS: Record<AppScreen, string> = {
  landing: 'Landing Page',
  auth: 'Sign In / Create Account',
  dashboard: 'Dashboard',
  wallet: 'Wallet & Assets',
  swap: 'Swap',
  stake: 'Stake',
  'qfs-card': 'QFS Card',
  profile: 'Profile',
  'defi-wallets': 'Backup Wallets',
  'recovery-walkthrough': 'Recovery Guide',
  'admin-secops': 'Admin Console',
};

export function formatRelativeSupportTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatChatClock(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
