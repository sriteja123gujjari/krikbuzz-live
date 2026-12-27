import { generateWithGemini, isBackgroundGeminiEnabled } from './gemini.js';

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
  method: 'rule' | 'gemini';
}

const BLOCKED_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  {
    re: /\b(fuck|f[\*\.\-_#@]+ck|fck|fucking|fucker|motherfucker|shit|sh[\*\.\-_#@]+t|bullshit|bitch|b[\*\.\-_#@]+tch|bastard|asshole|dickhead|cunt|slut|whore|retard|nigger|nigga|faggot|kike|chink)\b/i,
    reason: 'Abusive or profane language is not allowed.',
  },
  {
    re: /\b(kill yourself|kys|go die|i will kill you|murder you|rape|suicide)\b/i,
    reason: 'Threats or harmful content are not allowed.',
  },
  {
    re: /\b(madarchod|bhenchod|behenchod|chutiya|chutiye|gandu|bsdk|harami|randi|kamina|kutte|sala\s+bc)\b/i,
    reason: 'Abusive language is not allowed.',
  },
  {
    re: /\b(stupid idiot|you are trash|die you|hate all)\b/i,
    reason: 'Harassment is not allowed.',
  },
];

function normalizeForModeration(input: string): string {
  return input
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[7]/g, 't')
    .replace(/[\*\._\-]+/g, '');
}

export function checkModerationRules(text: string): ModerationResult {
  const raw = text.trim();
  for (const rule of BLOCKED_PATTERNS) {
    if (rule.re.test(raw)) {
      return { allowed: false, reason: rule.reason, method: 'rule' };
    }
  }
  const normalized = normalizeForModeration(raw);
  for (const rule of BLOCKED_PATTERNS) {
    if (rule.re.test(normalized)) {
      return { allowed: false, reason: rule.reason, method: 'rule' };
    }
  }
  return { allowed: true, method: 'rule' };
}

export async function moderateChatMessage(text: string): Promise<ModerationResult> {
  // Fast deterministic filter runs first (< 0.1ms)
  const ruleCheck = checkModerationRules(text);
  if (!ruleCheck.allowed) {
    return ruleCheck;
  }

  // Optional Gemini moderation for subtle harassment/toxicity
  if (isBackgroundGeminiEnabled()) {
    const verdict = await generateWithGemini(
      `Classify this live cricket fan chat message.\nMessage: "${text.replace(/"/g, '\\"')}"\n\nReply with ONLY "ALLOW" or "BLOCK: <short reason>". Block abuse, hate speech, harassment, threats, sexual content, or slurs. Allow passionate cricket banter like "What a six!", "Oh no terrible bowling", "Come on India!".`,
      {
        temperature: 0,
        maxOutputTokens: 24,
        timeoutMs: 2500,
      }
    );

    if (verdict) {
      const upper = verdict.trim().toUpperCase();
      if (upper.startsWith('BLOCK')) {
        const reason = verdict.replace(/^BLOCK\s*:?\s*/i, '').trim() || 'Message flagged by AI moderation.';
        return { allowed: false, reason, method: 'gemini' };
      }
      return { allowed: true, method: 'gemini' };
    }
  }

  return ruleCheck;
}
