import { config } from '../config.js';

export interface GeminiOptions {
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}

export function isGeminiEnabled(): boolean {
  return config.gemini.apiKey.length > 0;
}

export function isBackgroundGeminiEnabled(): boolean {
  return isGeminiEnabled() && config.gemini.background;
}

type GeminiOutcome = 'untried' | 'ok' | 'http-error' | 'empty' | 'timeout' | 'request-error';
let lastOutcome: GeminiOutcome = 'untried';

export function getGeminiHealth() {
  const enabled = isGeminiEnabled();
  return {
    ai: enabled && lastOutcome === 'ok' ? 'gemini' : 'grounded-fallback',
    gemini: {
      model: config.gemini.model,
      background: isBackgroundGeminiEnabled(),
      lastRequest: enabled ? lastOutcome : 'disabled',
    },
  };
}

function failed(outcome: Exclude<GeminiOutcome, 'ok' | 'untried'>, status?: number): null {
  // Avoid logging keys, prompts, upstream response bodies or full request URLs.
  if (lastOutcome !== outcome) {
    console.warn('[gemini] Using grounded fallback', { model: config.gemini.model, outcome, status });
  }
  lastOutcome = outcome;
  return null;
}

export async function generateWithGemini(
  prompt: string,
  options: GeminiOptions = {}
): Promise<string | null> {
  if (!config.gemini.apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.gemini.model
  )}:generateContent`;

  const body: Record<string, unknown> = {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      temperature: options.temperature ?? 0.3,
      maxOutputTokens: options.maxOutputTokens ?? 160,
    },
  };

  if (options.systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: options.systemInstruction }],
    };
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.gemini.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(options.timeoutMs ?? config.gemini.timeoutMs),
    });

    if (!res.ok) {
      return failed('http-error', res.status);
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string; thought?: boolean }>;
        };
      }>;
    };

    const text = data.candidates?.[0]?.content?.parts
      ?.filter((part) => !part.thought)
      .map((part) => part.text ?? '')
      .join('')
      .trim();
    if (!text) return failed('empty');
    lastOutcome = 'ok';
    return text;
  } catch (error) {
    return failed(error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'request-error');
  }
}
