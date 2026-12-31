/**
 * Telegram group notifications for submitted applications.
 *
 * Two transports:
 *   1. VITE_TELEGRAM_PROXY_URL set -> POST there (token stays server-side)
 *   2. otherwise -> call api.telegram.org directly (token is public in the bundle)
 *
 * Notifications are best-effort. A Telegram failure never blocks a submit.
 */
import { formatCurrencyPrecise, toCents } from './fees';

const TOKEN = import.meta.env.VITE_TELEGRAM_BOT_TOKEN as string | undefined;
const CHAT_ID = import.meta.env.VITE_TELEGRAM_CHAT_ID as string | undefined;
const PROXY_URL = import.meta.env.VITE_TELEGRAM_PROXY_URL as string | undefined;

const API_BASE = 'https://api.telegram.org';
const MESSAGE_LIMIT = 3900; // Telegram hard-caps at 4096; leave headroom.

export const isTelegramConfigured = Boolean(CHAT_ID && (TOKEN || PROXY_URL));

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function cut(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

function line(label: string, value: string | number | null | undefined): string {
  const text = value === null || value === undefined || value === '' ? '—' : String(value);
  return `<b>${escapeHtml(label)}:</b> ${escapeHtml(text)}`;
}

export interface ApplicationNotice {
  referenceCode: string;
  grantCode: string;
  grantTitle: string;
  requestedAmount: number;
  matchingAmount: number;
  completionMonths: number;
  farmName: string;
  entityType: string;
  state: string;
  county: string;
  contactPhone: string;
  primaryCommodity: string;
  yearsOperating: number;
  acresAffected: number;
  projectTitle: string;
  projectSummary: string;
  expectedImpact: string;
  budgetBreakdown: string;
  applicantEmail: string;
}

/** Build the group message. Pure — exported so it can be unit-tested. */
export function buildApplicationMessage(notice: ApplicationNotice): string {
  const grantCents = toCents(notice.requestedAmount);
  const feeCents = Math.ceil(grantCents * 0.025);

  const blocks = [
    '<b>New grant application submitted</b>',
    line('Reference', notice.referenceCode),
    line('Program', `${notice.grantCode} — ${notice.grantTitle}`),
    line('Requested', formatCurrencyPrecise(grantCents)),
    line('Authorization fee (2.5%)', `${formatCurrencyPrecise(feeCents)} — due at withdrawal`),
    line('Applicant cost-share', formatCurrencyPrecise(toCents(notice.matchingAmount))),
    line('Timeline', `${notice.completionMonths} months`),
    '',
    '<b>Applicant</b>',
    line('Email', notice.applicantEmail),
    line('Phone', notice.contactPhone),
    '',
    '<b>Operation</b>',
    line('Farm', notice.farmName),
    line('Entity', notice.entityType),
    line('Location', `${notice.county}, ${notice.state}`),
    line('Commodity', notice.primaryCommodity),
    line('Years operating', notice.yearsOperating),
    line('Acres affected', notice.acresAffected),
    '',
    '<b>Project</b>',
    line('Title', notice.projectTitle),
    '',
    '<b>Summary</b>',
    escapeHtml(cut(notice.projectSummary, 700)),
    '',
    '<b>Expected impact</b>',
    escapeHtml(cut(notice.expectedImpact, 500)),
    '',
    '<b>Budget</b>',
    escapeHtml(cut(notice.budgetBreakdown, 400)),
  ];

  let text = blocks.join('\n');
  if (text.length > MESSAGE_LIMIT) {
    text = `${text.slice(0, MESSAGE_LIMIT - 1).trimEnd()}…`;
  }
  return text;
}

export interface TelegramResult {
  ok: boolean;
  error?: string;
}

async function post(text: string): Promise<TelegramResult> {
  const body = {
    chat_id: CHAT_ID,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  };

  const endpoint = PROXY_URL ?? `${API_BASE}/bot${TOKEN}/sendMessage`;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      return { ok: false, error: 'network' };
    }

    if (response.ok) return { ok: true };

    if (response.status === 429) {
      let waitMs = 1200;
      try {
        const payload = (await response.json()) as { parameters?: { retry_after?: number } };
        const retryAfter = payload.parameters?.retry_after;
        if (typeof retryAfter === 'number') waitMs = Math.min(retryAfter * 1000, 5000);
      } catch {
        // fall through to default wait
      }
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      continue;
    }

    let description = `HTTP ${response.status}`;
    try {
      const payload = (await response.json()) as { description?: string };
      if (payload.description) description = payload.description;
    } catch {
      // keep the status code
    }
    return { ok: false, error: description };
  }

  return { ok: false, error: 'rate limited' };
}

/** Fire-and-forget-safe: resolves with a result, never throws. */
export async function notifyNewApplication(notice: ApplicationNotice): Promise<TelegramResult> {
  if (!isTelegramConfigured) return { ok: false, error: 'not configured' };
  try {
    return await post(buildApplicationMessage(notice));
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'unknown' };
  }
}
