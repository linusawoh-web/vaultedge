import { toChecksumAddress } from './wallet';

export interface Eip1193Provider {
  isMetaMask?: boolean;
  isTrust?: boolean;
  isTrustWallet?: boolean;
  isCoinbaseWallet?: boolean;
  isRabby?: boolean;
  providers?: Eip1193Provider[];
  request: (args: { method: string; params?: unknown[] | Record<string, unknown> }) => Promise<unknown>;
}

export interface DiscoveredWallet {
  id: string;
  name: string;
  rdns: string;
  provider: Eip1193Provider;
}

export interface ConnectedWalletSession {
  address: string;
  walletLabel: string;
  chainIdHex: string;
  chainName: string;
  nativeSymbol: string;
  nativeBalance: number;
  provider: Eip1193Provider;
}

export const SUPPORTED_CHAINS: Record<
  string,
  { chainIdHex: string; name: string; nativeSymbol: string; approxUsdRate: number }
> = {
  '0xaa36a7': {
    chainIdHex: '0xaa36a7',
    name: 'Sepolia Testnet',
    nativeSymbol: 'ETH',
    approxUsdRate: 3000,
  },
  '0x1': {
    chainIdHex: '0x1',
    name: 'Ethereum Mainnet',
    nativeSymbol: 'ETH',
    approxUsdRate: 3006,
  },
  '0x2105': {
    chainIdHex: '0x2105',
    name: 'Base Mainnet',
    nativeSymbol: 'ETH',
    approxUsdRate: 3006,
  },
  '0x38': {
    chainIdHex: '0x38',
    name: 'BNB Smart Chain',
    nativeSymbol: 'BNB',
    approxUsdRate: 620,
  },
};

export function getChainMeta(chainIdHex: string) {
  const normalized = chainIdHex.toLowerCase();
  return (
    SUPPORTED_CHAINS[normalized] ?? {
      chainIdHex: normalized,
      name: `EVM Chain (${normalized})`,
      nativeSymbol: 'ETH',
      approxUsdRate: 3000,
    }
  );
}

export function inferWalletLabel(provider: Eip1193Provider, fallbackName?: string): string {
  if (fallbackName) return fallbackName;
  if (provider.isTrust || provider.isTrustWallet) return 'Trust Wallet';
  if (provider.isCoinbaseWallet) return 'Coinbase Wallet';
  if (provider.isRabby) return 'Rabby Wallet';
  if (provider.isMetaMask) return 'MetaMask';
  return 'DeFi Web3 Wallet';
}

export async function discoverInjectedWallets(): Promise<DiscoveredWallet[]> {
  if (typeof window === 'undefined') return [];

  const found: DiscoveredWallet[] = [];
  const seenProviders = new Set<Eip1193Provider>();

  const addWallet = (id: string, name: string, rdns: string, provider: Eip1193Provider) => {
    if (!provider || typeof provider.request !== 'function' || seenProviders.has(provider)) return;
    seenProviders.add(provider);
    found.push({ id, name, rdns, provider });
  };

  await new Promise<void>((resolve) => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{
        info?: { uuid?: string; name?: string; rdns?: string };
        provider?: Eip1193Provider;
      }>;
      if (custom.detail?.provider) {
        addWallet(
          custom.detail.info?.uuid || custom.detail.info?.rdns || `wallet-${found.length}`,
          inferWalletLabel(custom.detail.provider, custom.detail.info?.name),
          custom.detail.info?.rdns || 'eip6963',
          custom.detail.provider
        );
      }
    };
    window.addEventListener('eip6963:announceProvider', handler);
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    setTimeout(() => {
      window.removeEventListener('eip6963:announceProvider', handler);
      resolve();
    }, 120);
  });

  const winEth = (window as unknown as { ethereum?: Eip1193Provider }).ethereum;
  if (winEth) {
    if (Array.isArray(winEth.providers) && winEth.providers.length > 0) {
      winEth.providers.forEach((p, idx) => {
        addWallet(`injected-${idx}`, inferWalletLabel(p), 'window.ethereum.providers', p);
      });
    } else {
      addWallet('injected-default', inferWalletLabel(winEth), 'window.ethereum', winEth);
    }
  }

  return found;
}

export async function connectInjectedWallet(
  provider: Eip1193Provider,
  explicitLabel?: string
): Promise<ConnectedWalletSession> {
  const accounts = (await provider.request({ method: 'eth_requestAccounts' })) as string[];
  const rawAddress = accounts?.[0];
  if (!rawAddress || !/^0x[a-fA-F0-9]{40}$/.test(rawAddress)) {
    throw new Error('No EVM wallet account was authorized.');
  }

  const address = toChecksumAddress(rawAddress);
  const chainIdHex = String(await provider.request({ method: 'eth_chainId' })).toLowerCase();
  const balanceHex = String(
    await provider.request({
      method: 'eth_getBalance',
      params: [address, 'latest'],
    })
  );

  const wei = BigInt(balanceHex || '0x0');
  const nativeBalance = Number(wei) / 1e18;
  const meta = getChainMeta(chainIdHex);

  return {
    address,
    walletLabel: inferWalletLabel(provider, explicitLabel),
    chainIdHex,
    chainName: meta.name,
    nativeSymbol: meta.nativeSymbol,
    nativeBalance,
    provider,
  };
}

export async function switchEvmChain(provider: Eip1193Provider, chainIdHex: string): Promise<void> {
  await provider.request({
    method: 'wallet_switchEthereumChain',
    params: [{ chainId: chainIdHex }],
  });
}

export async function sendNativeTreasuryDeposit(params: {
  provider: Eip1193Provider;
  fromAddress: string;
  toTreasuryAddress: string;
  nativeAmount: number;
}): Promise<string> {
  const { provider, fromAddress, toTreasuryAddress, nativeAmount } = params;
  if (!Number.isFinite(nativeAmount) || nativeAmount <= 0) {
    throw new Error('Deposit amount must be greater than zero.');
  }

  // Convert decimal native token amount to Wei cleanly via 9-decimal Gwei precision
  const gwei = BigInt(Math.max(1, Math.round(nativeAmount * 1e9)));
  const wei = gwei * 1_000_000_000n;
  const valueHex = `0x${wei.toString(16)}`;

  const txHash = (await provider.request({
    method: 'eth_sendTransaction',
    params: [
      {
        from: fromAddress,
        to: toTreasuryAddress,
        value: valueHex,
      },
    ],
  })) as string;

  if (!txHash || typeof txHash !== 'string') {
    throw new Error('Wallet did not return a transaction hash.');
  }
  return txHash;
}

export function getWalletDeepLinks(appUrl: string) {
  return {
    trustWallet: `https://link.trustwallet.com/open_url?coin_id=60&url=${encodeURIComponent(appUrl)}`,
    metaMask: `https://metamask.app.link/dapp/${appUrl.replace(/^https?:\/\//, '')}`,
  };
}
