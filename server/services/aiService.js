import { GoogleGenAI } from '@google/genai';
import { find, findOne, insertOne, newId, now } from '../store.js';

/**
 * STUDYLF AI — server-side Gemini integration.
 *
 * GEMINI_API_KEY is a server secret. It is never placed in a URL, response,
 * log line, error message, or VITE_* variable. The official Google GenAI SDK
 * sends it in request headers.
 */

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS || 25000);

export class AiConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AiConfigurationError';
    this.statusCode = 503;
    this.code = 'AI_NOT_CONFIGURED';
  }
}

export class AiProviderError extends Error {
  constructor(message, code = 'AI_PROVIDER_ERROR') {
    super(message);
    this.name = 'AiProviderError';
    this.statusCode = 502;
    this.code = code;
  }
}

let client = null;

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!client) client = new GoogleGenAI({ apiKey });
  return client;
}

export function getAiProviderStatus() {
  return {
    configured: Boolean(process.env.GEMINI_API_KEY),
    provider: process.env.GEMINI_API_KEY ? 'gemini' : null,
    model: process.env.GEMINI_API_KEY ? MODEL : null,
  };
}

function isTransient(err) {
  const message = String(err?.message || '');
  return /429|500|502|503|504|timeout|temporarily|ECONNRESET|ETIMEDOUT/i.test(message);
}

async function callGemini(systemPrompt, userPrompt) {
  const ai = getClient();
  if (!ai) {
    throw new AiConfigurationError('STUDYLF AI is not configured on the server.');
  }

  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await ai.models.generateContent(
        {
          model: MODEL,
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json',
            temperature: 0.25,
            abortSignal: controller.signal,
          },
        },
        { timeout: TIMEOUT_MS }
      );
      clearTimeout(timer);
      const text = typeof response?.text === 'function' ? response.text() : response?.text;
      if (!text) throw new AiProviderError('AI returned an empty response.');
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new AiProviderError('AI returned an unstructured response.');
      }
      return { provider: 'gemini', model: MODEL, parsed };
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      // Never log provider internals that could contain credentials/prompts.
      if (attempt === 0 && isTransient(err)) continue;
      break;
    }
  }
  if (lastError instanceof AiProviderError) throw lastError;
  throw new AiProviderError('AI service is temporarily unavailable.');
}

/**
 * Gathers ONLY the workspace records that the authenticated user is authorized to view.
 * Reads go through store.js so the same authorization filters run against MongoDB
 * (and the in-memory MongoDB-compatible test store) with no SQLite dependency.
 */
async function buildAuthorizedContext({ user, startupId, applicationId, shortlistId }) {
  // Equivalent to SQL: is_verified = 1 OR owner_user_id IS NULL OR id IN (investor's applications).
  const authorizedStartupFilter = (authorizedStartupIds) => ({
    $or: [
      { is_verified: { $in: [1, true] } },
      { owner_user_id: null },
      { owner_user_id: { $exists: false } },
      { id: { $in: authorizedStartupIds } },
    ],
  });

  if (user.role === 'investor') {
    const investorProfile = await findOne('investor_profiles', { user_id: user.id });

    const investorStartupIds = (
      await find('startup_applications', { investor_user_id: user.id }, { projection: { startup_id: 1 } })
    ).map((row) => row.startup_id).filter((id) => id != null);

    const startup = startupId
      ? await findOne('startup_profiles', {
          id: startupId,
          ...authorizedStartupFilter(investorStartupIds),
        })
      : null;

    const application = applicationId
      ? await findOne('startup_applications', { id: applicationId, investor_user_id: user.id })
      : null;

    // Was: startup_applications a JOIN startup_profiles sp ON sp.id = a.startup_id
    const myApplicationRows = await find('startup_applications', { investor_user_id: user.id });
    const myApplications = (await Promise.all(myApplicationRows.map(async (a) => {
      const sp = await findOne('startup_profiles', { id: a.startup_id });
      if (!sp) return null;
      return {
        id: a.id,
        status: a.status,
        pitch_note: a.pitch_note,
        created_at: a.created_at,
        startup_id: sp.id,
        startup_name: sp.name ?? null,
        industry: sp.industry ?? null,
        headquarters: sp.headquarters ?? null,
        state_name: sp.state_name ?? null,
        funding_stage: sp.funding_stage ?? null,
        funding_requirements: sp.funding_requirements ?? null,
      };
    }))).filter(Boolean);

    const shortlist = shortlistId
      ? await findOne('shortlists', { id: shortlistId, investor_user_id: user.id })
      : null;

    // Was: shortlist_items si JOIN startup_profiles sp ON sp.id = si.startup_id
    const shortlistStartups = shortlist
      ? (await Promise.all(
          (await find('shortlist_items', { shortlist_id: shortlist.id })).map(async (si) => {
            const sp = await findOne('startup_profiles', { id: si.startup_id });
            if (!sp) return null;
            return {
              id: sp.id,
              name: sp.name,
              industry: sp.industry ?? null,
              headquarters: sp.headquarters ?? null,
              state_name: sp.state_name ?? null,
              funding_stage: sp.funding_stage ?? null,
              description: sp.description ?? null,
            };
          })
        )).filter(Boolean)
      : [];

    const catalogStartups = await find(
      'startup_profiles',
      authorizedStartupFilter(investorStartupIds),
      {
        limit: 60,
        projection: {
          id: 1, name: 1, industry: 1, sub_industry: 1, headquarters: 1,
          state_name: 1, funding_stage: 1, funding_requirements: 1,
          business_model: 1, b2b_b2c: 1, description: 1,
          verification_status: 1, source_name: 1,
        },
      }
    );

    return { role: 'investor', investorProfile, startup, application, myApplications, shortlist, shortlistStartups, catalogStartups };
  }

  const startup = await findOne('startup_profiles', { owner_user_id: user.id });

  // Was: startup_applications a JOIN users u ON u.id = a.investor_user_id
  //      LEFT JOIN investor_profiles ip ON ip.user_id = a.investor_user_id
  const founderApplicationRows = await find('startup_applications', { founder_user_id: user.id });
  const myApplications = (await Promise.all(founderApplicationRows.map(async (a) => {
    const investor = await findOne('users', { id: a.investor_user_id });
    if (!investor) return null;
    const investorProfile = await findOne('investor_profiles', { user_id: a.investor_user_id });
    return {
      id: a.id,
      status: a.status,
      pitch_note: a.pitch_note,
      info_request_message: a.info_request_message,
      created_at: a.created_at,
      investor_name: investor.full_name ?? null,
      investor_org: investorProfile?.organization ?? null,
    };
  }))).filter(Boolean);

  // Was: users u JOIN investor_profiles ip ON ip.user_id = u.id WHERE u.role = 'investor'
  const investorUsers = await find('users', { role: 'investor' });
  const availableInvestors = (await Promise.all(investorUsers.map(async (u) => {
    const ip = await findOne('investor_profiles', { user_id: u.id });
    if (!ip) return null;
    return {
      id: u.id,
      full_name: u.full_name,
      organization: ip.organization ?? null,
      investor_type: ip.investor_type ?? null,
      location: ip.location ?? null,
      preferred_industries_json: ip.preferred_industries_json ?? null,
      investment_stages_json: ip.investment_stages_json ?? null,
      investment_preferences: ip.investment_preferences ?? null,
    };
  }))).filter(Boolean);

  const publicGrants = await find('grants', {}, {
    projection: {
      id: 1, title: 1, provider: 1, grant_type: 1, industry: 1,
      startup_stage: 1, eligibility: 1, deadline: 1, source_url: 1,
    },
  });

  return { role: 'founder', startup, myApplications, availableInvestors, publicGrants };
}

export async function executeStudylfAi({
  user,
  taskType,
  prompt,
  startupId = null,
  applicationId = null,
  shortlistId = null,
}) {
  if (!getAiProviderStatus().configured) {
    throw new AiConfigurationError(
      'STUDYLF AI is not configured on the server.'
    );
  }

  const authorizedContext = await buildAuthorizedContext({ user, startupId, applicationId, shortlistId });
  const systemPrompt = `You are STUDYLF AI, a rigorous analytical assistant for India's startup and investment ecosystem.
Rules:
1. Use ONLY the authorized database records provided in the JSON context. Never invent startup records, funding numbers, valuations, revenue, customers, or grant deadlines.
2. If required information is absent in the records, list it explicitly under "missingInformation".
3. Clearly separate: (a) "sourcedFacts" (verified public/source records), (b) "userProvidedInfo" (submitted by founder/investor), and (c) "aiSuggestions" (your analytical recommendations/questions).
4. Support human decision-making only — never claim an application or investment is automatically approved or rejected.
Return strictly valid JSON with schema:
{ "headline": "string", "summary": "string", "sourcedFacts": ["string"], "userProvidedInfo": ["string"], "aiSuggestions": ["string"], "missingInformation": ["string"], "sections": [{"title": "string", "items": ["string"]}], "suggestedTags": ["string"], "matchedStartups": [{"id": "string", "name": "string", "reason": "string"}], "draftText": "string" }`;

  const llmPayload = JSON.stringify({ taskType, prompt, context: authorizedContext });
  const llmRes = await callGemini(systemPrompt, llmPayload);

  const convId = newId('aic');
  await insertOne('ai_conversations', {
    id: convId,
    user_id: user.id,
    role: user.role,
    startup_id: startupId,
    application_id: applicationId,
    task_type: taskType,
    prompt: prompt || taskType,
    response_json: JSON.stringify(llmRes.parsed),
    model_used: `${llmRes.provider}:${llmRes.model}`,
    created_at: now(),
  });

  return {
    configured: true,
    aiMode: `${llmRes.provider} (${llmRes.model})`,
    conversationId: convId,
    ...llmRes.parsed,
  };
}
