import express, { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = process.cwd();

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  try {
    const raw = fs.readFileSync(path.join(ROOT_DIR, 'firebase-applet-config.json'), 'utf8');
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return {};
  }
}

const firebaseConfig = loadFirebaseConfig();

function getGeminiClients() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  const ttsAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return { ai, ttsAi };
}

let cachedClients: ReturnType<typeof getGeminiClients> | undefined;
function getOrCreateClients() {
  if (cachedClients === undefined || cachedClients === null) {
    cachedClients = getGeminiClients();
  }
  return cachedClients;
}

interface AuthedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
  };
}

async function requireFirebaseAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to use the AI Voice Security Agent.' });
    return;
  }
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken || !firebaseConfig.apiKey) {
    res.status(401).json({ error: 'Invalid authentication session.' });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Expired or invalid Firebase session token.' });
      return;
    }
    const payload = (await verifyRes.json()) as {
      users?: { localId?: string; email?: string; emailVerified?: boolean }[];
    };
    const verifiedUser = payload.users?.[0];
    if (!verifiedUser?.localId) {
      res.status(401).json({ error: 'Unable to verify authenticated user.' });
      return;
    }
    req.authUser = {
      uid: verifiedUser.localId,
      email: verifiedUser.email || '',
    };
    next();
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Authentication verification request failed.',
    });
  }
}

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function formatUpstreamError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Gemini API key permission denied or invalid. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 502,
    message: raw || 'AI Voice Security Agent service error.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'vaultguard-security-voice' });
  });

  app.post('/api/security-voice/alert', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
    const clients = getOrCreateClients();
    if (!clients) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI voice alerts.',
      });
      return;
    }

    const eventType = clampText(req.body?.eventType, 120) || 'Suspicious Vault Activity';
    const details = clampText(req.body?.details, 500) || 'Unrecognized signing or withdrawal request detected.';
    const walletShort = clampText(req.body?.walletShort, 48) || 'your vault';
    const userQuestion = clampText(req.body?.userQuestion, 300);
    const vaultFrozen = Boolean(req.body?.vaultFrozen);

    const prompt = userQuestion
      ? `The user (${walletShort}, vault currently ${vaultFrozen ? 'FROZEN' : 'ACTIVE'}) asks the VaultGuard AI Voice Security Guardian: "${userQuestion}". Latest security event context: [${eventType}] ${details}. Provide a concise, reassuring, actionable voice response.`
      : `Security alert triggered on VaultGuard wallet ${walletShort} (vault currently ${vaultFrozen ? 'FROZEN' : 'ACTIVE'}). Event: ${eventType}. Details: ${details}. Speak directly to the account owner immediately to warn them about the potential hack/intrusion attempt and tell them whether to freeze the vault or block the request.`;

    try {
      const analysisResponse = await clients.ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are VaultGuard Voice Guardian, an authoritative, calm, real-time crypto security officer. Speak clearly in 2 to 3 short sentences suitable for immediate spoken audio warning. Never repeat raw private keys or seed words.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: {
                type: Type.STRING,
                description: 'Short 3-6 word alert title.',
              },
              severity: {
                type: Type.STRING,
                description: 'One of: critical, high, medium, low.',
              },
              spokenScript: {
                type: Type.STRING,
                description: 'Direct 2-3 sentence spoken warning for the user.',
              },
              recommendedAction: {
                type: Type.STRING,
                description: 'One of: freeze_vault, block_tx, verify_device.',
              },
              actionSummary: {
                type: Type.STRING,
                description: 'One concise sentence summarizing the protective step.',
              },
            },
            required: ['headline', 'severity', 'spokenScript', 'recommendedAction', 'actionSummary'],
          },
        },
      });

      const parsed = JSON.parse((analysisResponse.text ?? '{}').trim() || '{}') as {
        headline?: string;
        severity?: string;
        spokenScript?: string;
        recommendedAction?: string;
        actionSummary?: string;
      };

      const spokenScript =
        clampText(parsed.spokenScript, 450) ||
        `Security alert on ${walletShort}. ${details} Please freeze your vault immediately if you did not authorize this action.`;
      const severity = ['critical', 'high', 'medium', 'low'].includes(parsed.severity || '')
        ? parsed.severity!
        : 'critical';
      const recommendedAction = ['freeze_vault', 'block_tx', 'verify_device'].includes(
        parsed.recommendedAction || ''
      )
        ? parsed.recommendedAction!
        : 'freeze_vault';

      const voiceName = severity === 'critical' || severity === 'high' ? 'Fenrir' : 'Kore';

      const ttsResponse = await clients.ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: spokenScript,
                speechMetadata: {
                  style:
                    severity === 'critical'
                      ? 'Urgent, calm, authoritative security operations officer warning a user of a hack attempt'
                      : 'Clear, reassuring security officer briefing a vault owner',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const audioBase64 = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? '';

      res.json({
        headline: clampText(parsed.headline, 100) || eventType,
        severity,
        spokenScript,
        recommendedAction,
        actionSummary:
          clampText(parsed.actionSummary, 220) ||
          'Freeze your vault or reject the unrecognized signing request immediately.',
        audioBase64,
        mimeType: 'audio/wav',
      });
    } catch (err) {
      const formatted = formatUpstreamError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/security-voice/speak', requireFirebaseAuth, async (req: AuthedRequest, res: Response) => {
    const clients = getOrCreateClients();
    if (!clients) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const text = clampText(req.body?.text, 480);
    if (!text) {
      res.status(400).json({ error: 'Text to synthesize is required.' });
      return;
    }

    const requestedVoice = clampText(req.body?.voiceName, 20);
    const voiceName = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'].includes(requestedVoice)
      ? requestedVoice
      : 'Fenrir';

    try {
      const ttsResponse = await clients.ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: 'Calm, authoritative security operations officer',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const audioBase64 = ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data ?? '';
      res.json({ audioBase64, mimeType: 'audio/wav' });
    } catch (err) {
      const formatted = formatUpstreamError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`VaultGuard server listening on http://${HOST}:${PORT}`);
  });
}

void startServer();
