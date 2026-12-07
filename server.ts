import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProduction = process.env.NODE_ENV === 'production';
const PORT = isProduction
  ? Number(process.env.PORT || process.env.DEFAULT_APP_PORT) || 3000
  : Number(process.env.DEFAULT_APP_PORT) || 3000;
const DEFAULT_ADMIN_EMAIL = 'mayurisingh392@gmail.com';

// Read Firebase public web API key from firebase-applet-config.json for verifying ID tokens
function getFirebaseApiKey(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    return typeof parsed.apiKey === 'string' ? parsed.apiKey : null;
  } catch {
    return null;
  }
}

async function verifyFirebaseToken(idToken: string): Promise<{ uid: string; email: string | null; emailVerified: boolean } | null> {
  const apiKey = getFirebaseApiKey();
  if (!apiKey || !idToken) return null;

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return {
      uid: user.localId,
      email: user.email ?? null,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface CandidateItemPayload {
  id: string;
  title: string;
  category: string;
  color: string;
  size: string;
  locationFound: string;
  foundAt: string;
  description: string;
  status: string;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const SEMANTIC_SYNONYMS: Record<string, string[]> = {
  necklace: ['chain', 'pendant', 'jewelry', 'locket', 'choker'],
  chain: ['necklace', 'pendant', 'gold'],
  bag: ['backpack', 'purse', 'sling', 'crossbody', 'tote', 'satchel'],
  dark: ['black', 'navy', 'charcoal', 'grey'],
  phone: ['smartphone', 'mobile', 'iphone', 'android', 'cell'],
  earbuds: ['airpods', 'headphones', 'earphones', 'wireless', 'charging case'],
  shoes: ['sneakers', 'running', 'footwear', 'trainers'],
  bottle: ['flask', 'thermos', 'insulated', 'water'],
  id: ['card', 'lanyard', 'badge', 'student'],
  seminar: ['auditorium', 'foyer', 'hall', 'registration'],
  library: ['study', 'reading', 'booth', 'quiet'],
  cafeteria: ['canteen', 'cafe', 'dining', 'food'],
};

function runFallbackSemanticMatch(params: {
  description: string;
  lostLocation: string;
  category: string;
  color: string;
  size: string;
  items: CandidateItemPayload[];
}) {
  const queryText = `${params.description} ${params.lostLocation}`.toLowerCase();
  const rawTokens = queryText
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !['the', 'and', 'with', 'near', 'from', 'lost', 'my', 'was', 'in', 'on', 'at'].includes(w));

  const expandedTokens = new Set<string>(rawTokens);
  for (const tok of rawTokens) {
    const syns = SEMANTIC_SYNONYMS[tok];
    if (syns) syns.forEach((s) => expandedTokens.add(s));
  }

  const scored = params.items
    .map((item) => {
      let score = 0;
      const haystack = `${item.title} ${item.category} ${item.color} ${item.size} ${item.locationFound} ${item.description}`.toLowerCase();
      const matchedTerms: string[] = [];

      if (params.category !== 'All') {
        score += item.category === params.category ? 26 : -10;
      }
      if (params.color !== 'All') {
        score += item.color.toLowerCase() === params.color.toLowerCase() ? 20 : -5;
      }
      if (params.size !== 'All') {
        score += item.size === params.size ? 14 : -4;
      }

      for (const tok of expandedTokens) {
        if (haystack.includes(tok)) {
          score += rawTokens.includes(tok) ? 14 : 8;
          if (matchedTerms.length < 4) matchedTerms.push(tok);
        }
      }

      if (item.status === 'Available') score += 6;
      const clamped = Math.max(0, Math.min(97, Math.round(score)));
      return { item, score: clamped, matchedTerms };
    })
    .filter((entry) => entry.score >= 25)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const matches = scored.map(({ item, score, matchedTerms }) => ({
    itemId: item.id,
    matchScore: score,
    locationAndDetailReason: `Aligned with ${item.category} (${item.color}, ${item.size}) cataloged at ${item.locationFound}${
      matchedTerms.length > 0 ? ` — matching clues: ${matchedTerms.join(', ')}.` : '.'
    }`,
    keyDetailsToVerify: [
      `Confirm item color (${item.color}) and size (${item.size})`,
      `Verify exact discovery area: ${item.locationFound}`,
      `Describe unique markings noted in: ${item.title}`,
    ],
  }));

  const topScore = matches[0]?.matchScore ?? 0;
  const owlMood: 'happy' | 'curious' | 'sorry' =
    topScore >= 60 ? 'happy' : matches.length > 0 ? 'curious' : 'sorry';

  const owlMessage =
    owlMood === 'happy'
      ? `Hoo-ray! I located a strong match — "${scored[0].item.title}" cataloged near ${scored[0].item.locationFound}. Kindly verify the details below and submit your claim!`
      : owlMood === 'curious'
      ? `Hmm, I spotted ${matches.length} possible ledger lead(s) worth inspecting closely. Review the verification notes below.`
      : `I searched the archival ledger carefully, but no close match turned up for those exact clues. Try setting filters to "All" or check the full catalog.`;

  return { owlMood, owlMessage, matches };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Semantic & multimodal lost-item matching powered by Google Gemini API
  app.post('/api/match-items', async (req, res) => {
    try {
      const {
        description = '',
        lostLocation = '',
        category = 'All',
        color = 'All',
        size = 'All',
        imageBase64 = '',
        imageMimeType = '',
        items = [],
      } = req.body as {
        description?: string;
        lostLocation?: string;
        category?: string;
        color?: string;
        size?: string;
        imageBase64?: string;
        imageMimeType?: string;
        items?: CandidateItemPayload[];
      };

      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'No found items available to compare against.' });
        return;
      }

      const trimmedDesc = String(description).slice(0, 1000).trim();
      const trimmedLoc = String(lostLocation).slice(0, 400).trim();
      const hasImage =
        typeof imageBase64 === 'string' &&
        imageBase64.length > 0 &&
        typeof imageMimeType === 'string' &&
        ALLOWED_IMAGE_MIME_TYPES.has(imageMimeType.toLowerCase());

      if (!trimmedDesc && !trimmedLoc && !hasImage && category === 'All' && color === 'All' && size === 'All') {
        res.status(400).json({
          error: 'Please enter a description, lost location, filter, or reference photo for the White Owl to search.',
        });
        return;
      }

      const sanitizedItems = items.slice(0, 60).map((it) => ({
        id: String(it.id),
        title: String(it.title).slice(0, 120),
        category: String(it.category).slice(0, 40),
        color: String(it.color).slice(0, 40),
        size: String(it.size).slice(0, 20),
        locationFound: String(it.locationFound).slice(0, 160),
        foundAt: String(it.foundAt).slice(0, 80),
        description: String(it.description).slice(0, 600),
        status: String(it.status).slice(0, 20),
      }));

      const promptText = `You are Hedwig, the Archival Owl & Lost-and-Found Keeper of the campus archive.
Your job is to semantically compare a scholar's lost-item clues (description, where they lost it, selected filters, and optional reference photo) against the campus archival ledger of found items and rank the top matches.

Scholar Clues:
- Specific Description: ${trimmedDesc || '(not specified)'}
- Where User Lost It: ${trimmedLoc || '(not specified)'}
- Selected Category Filter: ${category}
- Selected Color Filter: ${color}
- Selected Size Filter: ${size}
- Reference Photo Provided: ${hasImage ? 'Yes (inspect the attached image carefully for visual type, color, material, shape, and details)' : 'No'}

Found Items Archival Ledger (JSON):
${JSON.stringify(sanitizedItems, null, 2)}

Matching Rules:
1. Evaluate semantic similarity even with approximate wording (e.g., "dark bag" -> Black laptop backpack; "thin gold necklace" -> Gold chain / pendant necklace; "near the main seminar hall" -> Seminar Hall / Auditorium / adjacent lobby).
2. If an image is provided, visually match its object type, color, texture, and silhouette against the inventory items.
3. Respect selected filters strongly when they are not "All", while still surfacing close semantic matches if a user slightly misjudged size/color.
4. Prefer items with status "Available", though if a strong match is "Claimed" or "Returned", you may still include it with a note so the scholar knows it was logged.
5. Return up to 5 top matches sorted from highest matchScore (0-100 integer) to lowest. Only include matches with matchScore >= 25. If nothing reasonably matches, return an empty matches array.
6. Write "owlMessage" in the warm, scholarly, attentive voice of Hedwig, the Archival Owl & Lost-and-Found Keeper:
   - If strong match(es) are found (top matchScore >= 60): set owlMood to "happy" and warmly announce the best match(es), where they were cataloged, and invite the scholar to verify ownership and claim it!
   - If partial/uncertain matches (top matchScore between 25 and 59): set owlMood to "curious" and gently point out possible archival entries to inspect closely.
   - If no matches found: set owlMood to "sorry" and kindly advise broadening the ledger filters or checking back after evening rounds.`;

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (hasImage) {
        parts.push({
          inlineData: {
            mimeType: imageMimeType.toLowerCase(),
            data: imageBase64,
          },
        });
      }
      parts.push({ text: promptText });

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              owlMood: {
                type: Type.STRING,
                description: 'Must be one of: happy, curious, sorry',
              },
              owlMessage: {
                type: Type.STRING,
                description: 'Warm, concise 1-3 sentence message from the White Owl assistant summarizing the search outcome.',
              },
              matches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemId: {
                      type: Type.STRING,
                      description: 'Exact id of the matched found item from the inventory.',
                    },
                    matchScore: {
                      type: Type.INTEGER,
                      description: 'Confidence score from 0 to 100.',
                    },
                    locationAndDetailReason: {
                      type: Type.STRING,
                      description: 'Clear explanation of how the description, visual photo clues, and lost location align with this item.',
                    },
                    keyDetailsToVerify: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: '2-3 specific physical details or ownership checks the claimant should confirm before pickup.',
                    },
                  },
                  required: ['itemId', 'matchScore', 'locationAndDetailReason', 'keyDetailsToVerify'],
                },
              },
            },
            required: ['owlMood', 'owlMessage', 'matches'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        owlMood?: string;
        owlMessage?: string;
        matches?: Array<{
          itemId: string;
          matchScore: number;
          locationAndDetailReason: string;
          keyDetailsToVerify: string[];
        }>;
      };

      const validItemIds = new Set(sanitizedItems.map((i) => i.id));
      const cleanMatches = (parsed.matches ?? [])
        .filter((m) => validItemIds.has(m.itemId))
        .map((m) => ({
          itemId: m.itemId,
          matchScore: Math.max(0, Math.min(100, Math.round(Number(m.matchScore) || 0))),
          locationAndDetailReason: String(m.locationAndDetailReason || '').slice(0, 500),
          keyDetailsToVerify: Array.isArray(m.keyDetailsToVerify)
            ? m.keyDetailsToVerify.slice(0, 4).map((d) => String(d).slice(0, 160))
            : [],
        }))
        .sort((a, b) => b.matchScore - a.matchScore);

      const mood =
        parsed.owlMood === 'happy' || parsed.owlMood === 'curious' || parsed.owlMood === 'sorry'
          ? parsed.owlMood
          : cleanMatches.length > 0 && cleanMatches[0].matchScore >= 60
          ? 'happy'
          : cleanMatches.length > 0
          ? 'curious'
          : 'sorry';

      res.json({
        owlMood: mood,
        owlMessage:
          parsed.owlMessage ||
          (cleanMatches.length > 0
            ? `Hoo-ray! I found ${cleanMatches.length} likely match(es) in the campus Lost & Found catalog.`
            : 'I searched high and low, but I could not spot a close match yet. Try adjusting your filters or checking back soon!'),
        matches: cleanMatches,
      });
    } catch (error) {
      console.error('Gemini match error (checking semantic fallback):', error);
      const message = error instanceof Error ? error.message : 'Failed to evaluate lost item matches.';
      const isTransient =
        message.includes('503') ||
        message.includes('UNAVAILABLE') ||
        message.includes('429') ||
        message.includes('RESOURCE_EXHAUSTED') ||
        message.includes('GEMINI_API_KEY') ||
        message.includes('fetch');

      if (isTransient && Array.isArray(req.body?.items) && req.body.items.length > 0) {
        const fallback = runFallbackSemanticMatch({
          description: String(req.body.description || ''),
          lostLocation: String(req.body.lostLocation || ''),
          category: String(req.body.category || 'All'),
          color: String(req.body.color || 'All'),
          size: String(req.body.size || 'All'),
          items: req.body.items as CandidateItemPayload[],
        });
        res.json(fallback);
        return;
      }

      const status = message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') ? 403 : 500;
      res.status(status).json({ error: message });
    }
  });

  // Claim email notification endpoint (validates payload & sends SMTP or logs fallback)
  app.post('/api/notify-claim', async (req, res) => {
    try {
      const {
        claimId = '',
        itemId = '',
        itemTitle = '',
        locationFound = '',
        claimantName = '',
        claimantEmail = '',
        claimantScholarId = '',
        claimantPhone = '',
        verificationNote = '',
        recipientEmail = '',
      } = req.body as Record<string, string>;

      if (
        typeof itemId !== 'string' ||
        !itemId.trim() ||
        typeof itemTitle !== 'string' ||
        !itemTitle.trim() ||
        typeof claimantName !== 'string' ||
        !claimantName.trim() ||
        typeof verificationNote !== 'string' ||
        verificationNote.trim().length < 5
      ) {
        res.status(400).json({ error: 'Missing required claim notification fields.' });
        return;
      }

      const targetEmail =
        typeof recipientEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim())
          ? recipientEmail.trim()
          : process.env.ADMIN_NOTIFICATION_EMAIL || DEFAULT_ADMIN_EMAIL;

      const subject = `[Campus Lost & Found] New Claim Request: ${String(itemTitle).slice(0, 100)}`;
      const bodyText = [
        `A scholar has submitted a claim via Campus Lost & Found Assistant.`,
        ``,
        `Claim Reference: ${String(claimId).slice(0, 80)}`,
        `Item: ${String(itemTitle).slice(0, 120)} (ID: ${String(itemId).slice(0, 80)})`,
        `Location Found: ${String(locationFound).slice(0, 160)}`,
        ``,
        `Claimant Information:`,
        `- Name: ${String(claimantName).slice(0, 100)}`,
        `- Scholar ID: ${String(claimantScholarId || 'Not provided').slice(0, 40)}`,
        `- Email: ${String(claimantEmail || 'Not provided').slice(0, 160)}`,
        `- Phone: ${String(claimantPhone || 'Not provided').slice(0, 30)}`,
        ``,
        `Verification / Ownership Details:`,
        `${String(verificationNote).slice(0, 600)}`,
        ``,
        `Please review this claim in the Campus Lost & Found Admin Desk.`,
      ].join('\n');

      const mailtoUrl = `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(bodyText)}`;

      const smtpHost = process.env.SMTP_HOST;
      const smtpUser = process.env.SMTP_USER;
      const smtpPass = process.env.SMTP_PASS;
      const smtpPort = Number(process.env.SMTP_PORT || 587);

      if (smtpHost && smtpUser && smtpPass) {
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          connectionTimeout: 5000,
          greetingTimeout: 5000,
          socketTimeout: 5000,
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
        });

        await transporter.sendMail({
          from: process.env.SMTP_FROM || smtpUser,
          to: targetEmail,
          replyTo: claimantEmail || undefined,
          subject,
          text: bodyText,
        });

        res.json({
          ok: true,
          deliveryMethod: 'smtp',
          deliveryStatus: 'sent',
          recipientEmail: targetEmail,
          mailtoUrl,
        });
        return;
      }

      res.json({
        ok: true,
        deliveryMethod: 'recorded_fallback',
        deliveryStatus: 'recorded',
        recipientEmail: targetEmail,
        mailtoUrl,
      });
    } catch (error) {
      console.error('Claim notification error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to dispatch claim notification.',
      });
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
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Campus Lost & Found server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
