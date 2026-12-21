
// ── API helpers — ported from script.js ──────────────────────────

function resolveApiBase(): string {
    const runtime = typeof window !== 'undefined' ? (window as any).__API_BASE__ : '';
    const fromEnv = import.meta.env.VITE_API_URL as string | undefined;
    const raw = (runtime || fromEnv || '').trim();
    if (raw) return raw.replace(/\/$/, '');
    return '';
}

export const API_BASE = resolveApiBase();

export function apiUrl(path: string): string {
    const p = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE}${p}`;
}

export function getToken(): string | null {
    return localStorage.getItem('sf_token');
}

const DEFAULT_REQUEST_TIMEOUT_MS = 30000;

export class ApiError extends Error {
    status: number;
    code?: string;
    details?: unknown;

    constructor(message: string, status: number, details?: unknown, code?: string) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.details = details;
        this.code = code;
    }
}

let activeReqs = 0;

function emitLoaderState(active: boolean) {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('global-loader', { detail: active }));
    }
}

function toggleLoader(show: boolean) {
    activeReqs = show ? activeReqs + 1 : Math.max(0, activeReqs - 1);
    emitLoaderState(activeReqs > 0);
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function extractErrorMessage(payload: unknown): string | undefined {
    if (typeof payload === 'string') {
        const trimmed = payload.trim();
        if (!trimmed || trimmed.startsWith('<')) return undefined;
        return trimmed.length > 240 ? `${trimmed.slice(0, 237)}...` : trimmed;
    }
    if (!isRecord(payload)) return undefined;

    const directKeys = ['error', 'message', 'detail', 'title'] as const;
    for (const key of directKeys) {
        const val = payload[key];
        if (typeof val === 'string' && val.trim()) return val.trim();
        if (isRecord(val) && typeof val.message === 'string' && val.message.trim()) {
            return val.message.trim();
        }
    }
    return undefined;
}

function extractErrorCode(payload: unknown): string | undefined {
    if (!isRecord(payload)) return undefined;
    if (typeof payload.code === 'string' && payload.code.trim()) return payload.code.trim();
    if (isRecord(payload.error) && typeof payload.error.code === 'string' && payload.error.code.trim()) {
        return payload.error.code.trim();
    }
    return undefined;
}

function defaultErrorMessage(status: number, statusText: string): string {
    if (status === 401) return 'Your session has expired. Please sign in again.';
    if (status === 403) return 'You do not have permission to perform this action.';
    if (status === 404) return 'The requested resource was not found.';
    if (status >= 500) return `Server error (${status}). Please try again later.`;
    return statusText ? `Request failed (${status} ${statusText})` : `Request failed (${status})`;
}

async function readResponsePayload(response: Response, strictJson: boolean): Promise<unknown> {
    const raw = await response.text();
    if (!raw.trim()) return null;
    try {
        return JSON.parse(raw) as unknown;
    } catch {
        const contentType = response.headers.get('content-type') || '';
        if (strictJson && contentType.toLowerCase().includes('application/json')) {
            throw new ApiError(
                'Received an invalid JSON response from the server.',
                response.status,
                raw,
                'INVALID_JSON'
            );
        }
        return raw;
    }
}

export async function api(method: string, path: string, body?: unknown, silent: boolean = false): Promise<any> {
    const token = getToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
        // Send in both standard and legacy header for maximum compatibility
        headers['Authorization'] = `Bearer ${token}`;
        headers['x-demo-auth'] = token;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), DEFAULT_REQUEST_TIMEOUT_MS);
    const opts: RequestInit = { method, headers, signal: controller.signal };
    let loaderStarted = false;

    try {
        if (body !== undefined && body !== null) {
            opts.body = JSON.stringify(body);
        }
        if (!silent) {
            loaderStarted = true;
            toggleLoader(true);
        }

        const r = await fetch(apiUrl(path), opts);
        if (!r.ok) {
            const payload = await readResponsePayload(r, false);
            const message = extractErrorMessage(payload) || defaultErrorMessage(r.status, r.statusText);
            const code = extractErrorCode(payload);
            if (r.status === 401 && typeof window !== 'undefined') {
                window.dispatchEvent(new Event('auth-expired'));
            }
            throw new ApiError(message, r.status, payload, code);
        }
        if (r.status === 204 || r.status === 205) return null;
        return await readResponsePayload(r, true);
    } catch (err) {
        if (err instanceof ApiError) throw err;
        if (isRecord(err) && err.name === 'AbortError') {
            throw new ApiError('Request timed out. Please try again.', 408, err, 'REQUEST_TIMEOUT');
        }
        if (err instanceof Error) {
            throw err;
        }
        throw new ApiError('Network request failed. Please check your connection.', 0, err, 'NETWORK_ERROR');
    } finally {
        clearTimeout(timeoutId);
        if (loaderStarted) {
            loaderStarted = false;
            toggleLoader(false);
        }
    }
}

// ── Toast ─────────────────────────────────────────────────────────
export function toast(msg: string, type: string = 'success') {
    let el = document.getElementById('_toast');
    if (!el) {
        el = document.createElement('div');
        el.id = '_toast';
        el.className = 'toast';
        document.body.appendChild(el);
    }
    const cls: Record<string, string> = { success: 't-s', error: 't-e', info: 't-i', warning: 't-w' };
    el.textContent = (type === 'success' ? '✓ ' : type === 'error' ? '✕ ' : 'ℹ ') + msg;
    el.className = `toast ${cls[type] || 't-i'} show`;
    if ((el as any)._t) clearTimeout((el as any)._t);
    (el as any)._t = setTimeout(() => el!.classList.remove('show'), 3500);
}

// ── Formatters ────────────────────────────────────────────────────
export const fmt = (n: number | string | undefined | null): string =>
    '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function fmtDate(d: string | undefined | null): string {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

// ── Status Tags ───────────────────────────────────────────────────
export function statusTag(s: string | undefined): string {
    if (!s) return '';
    const map: Record<string, string> = {
        Paid: 't-paid', Partial: 't-partial', Pending: 't-pending',
        Draft: 't-pending', Overdue: 't-overdue', Active: 't-active',
        'Expiring Soon': 't-expiring', Expired: 't-expired',
        Converted: 't-converted', Registered: 't-registered',
        Composition: 't-composition', Unregistered: 't-unregistered',
        Sent: 't-partial', Cancelled: 't-draft', Inactive: 't-draft',
        // Quotation lifecycle statuses
        Quoted: 't-quoted',
        Invoiced: 't-invoiced',
        'Ready for Approval': 't-partial',
        'Documents Pending': 't-orange',
        Approved: 't-paid',
        Rejected: 't-overdue',
        'Converted to Invoice': 't-invoiced',
        
        // Advance Payment Workflow
        'Quotation Sent': 't-partial',
        'Advance Pending': 't-orange',
        'Advance Received': 't-partial',
        'Confirmed Order': 't-paid',
        'Invoice Generated': 't-invoiced',
        'Installation': 't-active',
        'Completed': 't-paid'
    };
    return `<span class="tag ${map[s] || 't-draft'}">${s || 'Draft'}</span>`;
}

// ── Avatar helpers ─────────────────────────────────────────────────
const AV_COLORS = ['avc-0', 'avc-1', 'avc-2', 'avc-3', 'avc-4', 'avc-5', 'avc-6', 'avc-7', 'avc-8', 'avc-9'];

export function avColor(name: string): string {
    const n = typeof name === 'object' ? ((name as any)?.name || '') : String(name || '');
    let h = 0;
    for (const c of n) h = (h * 31 + c.charCodeAt(0)) & 0xff;
    return AV_COLORS[h % AV_COLORS.length];
}

export function avInitials(name: string): string {
    const n = typeof name === 'object' ? ((name as any)?.name || '') : String(name || '');
    const p = n.trim().split(/\s+/);
    return p.length > 1 ? (p[0][0] + p[1][0]).toUpperCase() : p[0] ? p[0].slice(0, 2).toUpperCase() : '??';
}

export function avEl(name: string, cls: string = ''): string {
    return `<div class="av ${avColor(name)} ${cls}">${avInitials(name)}</div>`;
}

// ── Safe display name extractor ────────────────────────────────────
// API may return nested objects (e.g. customer: {id, name, ...})
// instead of plain strings. Safely extract a displayable string.
export function displayName(val: unknown): string {
    if (val == null) return '—';
    if (typeof val === 'string') return val || '—';
    if (typeof val === 'object') {
        const obj = val as Record<string, unknown>;
        return String(obj.name || obj.customerName || obj.productName || obj.label || obj.id || '—');
    }
    return String(val);
}

// ── Number to Words (Indian Format) ───────────────────────────────
export function numberToWords(num: number): string {
    if (num === 0) return "Zero";
    const a = ["", "One ", "Two ", "Three ", "Four ", "Five ", "Six ", "Seven ", "Eight ", "Nine ", "Ten ", "Eleven ", "Twelve ", "Thirteen ", "Fourteen ", "Fifteen ", "Sixteen ", "Seventeen ", "Eighteen ", "Nineteen "];
    const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
    
    const n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
    if (!n) return "";

    let str = "";
    str += (Number(n[1]) !== 0) ? (a[Number(n[1])] || b[n[1][0] as any] + " " + a[n[1][1] as any]) + "Crore " : "";
    str += (Number(n[2]) !== 0) ? (a[Number(n[2])] || b[n[2][0] as any] + " " + a[n[2][1] as any]) + "Lakh " : "";
    str += (Number(n[3]) !== 0) ? (a[Number(n[3])] || b[n[3][0] as any] + " " + a[n[3][1] as any]) + "Thousand " : "";
    str += (Number(n[4]) !== 0) ? (a[Number(n[4])] || b[n[4][0] as any] + " " + a[n[4][1] as any]) + "Hundred " : "";
    
    // Add "And" before the final two digits if the number is greater than 100
    const hasHigherDigits = Number(n[1]) !== 0 || Number(n[2]) !== 0 || Number(n[3]) !== 0 || Number(n[4]) !== 0;
    
    if (Number(n[5]) !== 0) {
        if (hasHigherDigits) str += "And ";
        str += (a[Number(n[5])] || b[n[5][0] as any] + " " + a[n[5][1] as any]);
    }
    
    return str.trim() + " Only";
}
