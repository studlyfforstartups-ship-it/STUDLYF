import crypto from 'node:crypto';
import { db } from '../db.js';

export class AiConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AiConfigurationError';
    this.statusCode = 503;
    this.code = 'AI_NOT_CONFIGURED';
  }
}

export function getAiProviderStatus() {
  if (process.env.GEMINI_API_KEY) {
    return { configured: true, provider: 'gemini', model: 'gemini-2.5-flash' };
  }
  if (process.env.OPENAI_API_KEY) {
    return { configured: true, provider: 'openai', model: 'gpt-4o-mini' };
  }
  return {
    configured: false,
    provider: null,
    requiredEnv: ['GEMINI_API_KEY', 'OPENAI_API_KEY'],
    message:
      'STUDYLF AI requires GEMINI_API_KEY or OPENAI_API_KEY configured on the backend server.',
  };
}

async function callConfiguredModel(systemPrompt, userPrompt) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    if (process.env.GEMINI_API_KEY) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          process.env.GEMINI_API_KEY
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.25 },
          }),
          signal: controller.signal,
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || `Gemini API returned HTTP ${res.status}`);
      }
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Gemini returned an empty response.');
      return { provider: 'gemini', model: 'gemini-2.5-flash', parsed: JSON.parse(text) };
    }

    if (process.env.OPENAI_API_KEY) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          temperature: 0.25,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error?.message || `OpenAI API returned HTTP ${res.status}`);
      }
      const text = data.choices?.[0]?.message?.content;
      if (!text) throw new Error('OpenAI returned an empty response.');
      return { provider: 'openai', model: 'gpt-4o-mini', parsed: JSON.parse(text) };
    }

    throw new AiConfigurationError(
      'STUDYLF AI is not configured. Set GEMINI_API_KEY or OPENAI_API_KEY in server environment variables.'
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Gathers ONLY the workspace records that the authenticated user is authorized to view.
 */
async function buildAuthorizedContext({ user, startupId, applicationId, shortlistId }) {
  if (user.role === 'investor') {
    const investorProfile = await db
      .prepare('SELECT * FROM investor_profiles WHERE user_id = ?')
      .get(user.id);

    // Authorized startups: verified/public startups OR startups that applied to this investor
    const startup = startupId
      ? await db
          .prepare(`
            SELECT * FROM startup_profiles
            WHERE id = ?
              AND (is_verified = 1 OR owner_user_id IS NULL OR id IN (
                SELECT startup_id FROM startup_applications WHERE investor_user_id = ?
              ))
          `)
          .get(startupId, user.id)
      : null;

    const application = applicationId
      ? await db
          .prepare('SELECT * FROM startup_applications WHERE id = ? AND investor_user_id = ?')
          .get(applicationId, user.id)
      : null;

    const myApplications = await db
      .prepare(`
        SELECT a.id, a.status, a.pitch_note, a.created_at, sp.id AS startup_id, sp.name AS startup_name,
               sp.industry, sp.headquarters, sp.state_name, sp.funding_stage, sp.funding_requirements
        FROM startup_applications a
        JOIN startup_profiles sp ON sp.id = a.startup_id
        WHERE a.investor_user_id = ?
      `)
      .all(user.id);

    const shortlist = shortlistId
      ? await db
          .prepare('SELECT id, name FROM shortlists WHERE id = ? AND investor_user_id = ?')
          .get(shortlistId, user.id)
      : null;

    const shortlistStartups = shortlist
      ? await db
          .prepare(`
            SELECT sp.id, sp.name, sp.industry, sp.headquarters, sp.state_name, sp.funding_stage, sp.description
            FROM shortlist_items si
            JOIN startup_profiles sp ON sp.id = si.startup_id
            WHERE si.shortlist_id = ?
          `)
          .all(shortlist.id)
      : [];

    const catalogStartups = await db
      .prepare(`
        SELECT id, name, industry, sub_industry, headquarters, state_name, funding_stage,
               funding_requirements, business_model, b2b_b2c, description, verification_status, source_name
        FROM startup_profiles
        WHERE is_verified = 1 OR owner_user_id IS NULL OR id IN (
          SELECT startup_id FROM startup_applications WHERE investor_user_id = ?
        )
        LIMIT 60
      `)
      .all(user.id);

    return {
      role: 'investor',
      investorProfile,
      startup,
      application,
      myApplications,
      shortlist,
      shortlistStartups,
      catalogStartups,
    };
  }

  // Founder context: strictly their own startup, applications, and public grants/investors
  const startup = await db
    .prepare('SELECT * FROM startup_profiles WHERE owner_user_id = ? LIMIT 1')
    .get(user.id);

  const myApplications = await db
    .prepare(`
      SELECT a.id, a.status, a.pitch_note, a.info_request_message, a.created_at,
             u.full_name AS investor_name, ip.organization AS investor_org
      FROM startup_applications a
      JOIN users u ON u.id = a.investor_user_id
      LEFT JOIN investor_profiles ip ON ip.user_id = a.investor_user_id
      WHERE a.founder_user_id = ?
    `)
    .all(user.id);

  const availableInvestors = await db
    .prepare(`
      SELECT u.id, u.full_name, ip.organization, ip.investor_type, ip.location,
             ip.preferred_industries_json, ip.investment_stages_json, ip.investment_preferences
      FROM users u
      JOIN investor_profiles ip ON ip.user_id = u.id
      WHERE u.role = 'investor'
    `)
    .all();

  const publicGrants = await db
    .prepare('SELECT id, title, provider, grant_type, industry, startup_stage, eligibility, deadline, source_url FROM grants')
    .all();

  return {
    role: 'founder',
    startup,
    myApplications,
    availableInvestors,
    publicGrants,
  };
}

export async function executeStudylfAi({
  user,
  taskType,
  prompt,
  startupId = null,
  applicationId = null,
  shortlistId = null,
}) {
  const status = getAiProviderStatus();
  if (!status.configured) {
    throw new AiConfigurationError(
      'STUDYLF AI is not configured. Set GEMINI_API_KEY or OPENAI_API_KEY in your backend environment to run live AI analysis.'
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
{
  "headline": "string",
  "summary": "string",
  "sourcedFacts": ["string"],
  "userProvidedInfo": ["string"],
  "aiSuggestions": ["string"],
  "missingInformation": ["string"],
  "sections": [{"title": "string", "items": ["string"]}],
  "suggestedTags": ["string"],
  "matchedStartups": [{"id": "string", "name": "string", "reason": "string"}],
  "draftText": "string"
}`;

  const llmPayload = JSON.stringify({
    taskType,
    prompt,
    context: authorizedContext,
  });

  const llmRes = await callConfiguredModel(systemPrompt, llmPayload);
  const now = new Date().toISOString();

  // Persist AI conversation & report in SQLite
  const convId = `aic-${crypto.randomUUID()}`;
  await db.prepare(`
    INSERT INTO ai_conversations (id, user_id, role, startup_id, application_id, task_type, prompt, response_json, model_used, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    convId,
    user.id,
    user.role,
    startupId,
    applicationId,
    taskType,
    prompt || taskType,
    JSON.stringify(llmRes.parsed),
    `${llmRes.provider}:${llmRes.model}`,
    now
  );

  return {
    configured: true,
    aiMode: `${llmRes.provider} (${llmRes.model})`,
    conversationId: convId,
    ...llmRes.parsed,
  };
}
