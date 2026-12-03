import { TRAEndpoints, VFDReceiptData } from './vfdTra';

export const DIRM_DEFAULT_BASE_URL = 'https://api.dirmvfd.co.tz';

function baseUrl(config: { provider_base_url?: string }): string {
  const base = String(config.provider_base_url || DIRM_DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
  return base;
}

export function getDirmEndpoints(config: { provider_base_url?: string; provider_receipt_path?: string }): TRAEndpoints {
  const base = baseUrl(config);
  const receiptPath = String(config.provider_receipt_path || '/api/receipt').trim();
  const receipt = `${base}${receiptPath.startsWith('/') ? '' : '/'}${receiptPath}`;
  return {
    // TRA-style paths used as defaults - confirm against DIRM's API docs when received
    register: `${base}/api/register`,
    // Confirmed: Laravel Passport OAuth2 server
    token: `${base}/oauth/token`,
    receipt,
    zreport: `${base}/api/zreport`,
    // QR verification still resolves against TRA's public verifier
    verify: 'https://verify.tra.go.tz/',
  };
}

export function hasDirmCredentials(config: any): boolean {
  return !!(
    config?.provider_api_key ||
    (config?.api_username && config?.api_password && config?.provider_client_id && config?.provider_client_secret)
  );
}

function extractToken(json: any): string {
  return (
    json?.access_token ||
    json?.token ||
    json?.api_token ||
    json?.data?.access_token ||
    json?.data?.token ||
    ''
  );
}

function extractExpiresIn(json: any): number {
  const raw = json?.expires_in ?? json?.data?.expires_in ?? 3600;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 3600;
}

export async function fetchDirmToken(config: any): Promise<{ access_token: string; expires_in: number; token_type: string }> {
  // Static API key mode: the key itself is used as the bearer token, no login required
  if (config.provider_api_key) {
    return { access_token: config.provider_api_key, expires_in: 86400 * 30, token_type: 'Bearer' };
  }

  const username = config.api_username || '';
  const password = config.api_password || '';
  const clientId = config.provider_client_id || '';
  const clientSecret = config.provider_client_secret || '';

  if (!username || !password) {
    throw new Error('DIRM account email and password are not configured');
  }
  if (!clientId || !clientSecret) {
    throw new Error(
      'DIRM OAuth Client ID and Client Secret are required. DIRM\'s API (api.dirmvfd.co.tz) uses an OAuth2 password grant - ' +
        'contact DIRM (+255 788 809 966) to be issued API client credentials, then save them under VFD Configuration.'
    );
  }

  const endpoints = getDirmEndpoints(config);
  const form = new URLSearchParams();
  form.append('grant_type', 'password');
  form.append('username', username);
  form.append('password', password);
  form.append('client_id', clientId);
  form.append('client_secret', clientSecret);

  const res = await fetch(endpoints.token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form.toString(),
  });
  const text = await res.text();

  if (!res.ok) {
    if (/<html/i.test(text)) {
      throw new Error(
        `DIRM token request failed (${res.status}) - the server returned an HTML page. ` +
          `Check the API Base URL in Configuration (currently "${baseUrl(config)}").`
      );
    }
    let msg = text.slice(0, 300);
    let hint = '';
    try {
      const j = JSON.parse(text);
      msg = j.error_description || j.message || j.error || msg;
      if (j.error === 'invalid_client') hint = ' The Client ID / Client Secret issued by DIRM are not valid.';
      if (j.error === 'invalid_grant') hint = ' The DIRM account email / password are not valid.';
    } catch {}
    throw new Error(`DIRM token request failed (${res.status}): ${msg}${hint}`);
  }

  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`DIRM token response was not valid JSON: ${text.slice(0, 300)}`);
  }

  const token = extractToken(json);
  if (!token) {
    throw new Error(`DIRM token response missing a token: ${text.slice(0, 300)}`);
  }
  return { access_token: token, expires_in: extractExpiresIn(json), token_type: json.token_type || 'Bearer' };
}

export interface DirmSubmitResult {
  ok: boolean;
  ack: { ackCode: number; ackMsg: string; rawXml: string };
  verificationUrl?: string;
  rctvnum?: string;
}

export async function submitDirmReceipt(config: any, receipt: VFDReceiptData, token: string): Promise<DirmSubmitResult> {
  const endpoints = getDirmEndpoints(config);

  const payload = {
    tin: config.tin || '',
    vrn: config.vrn || '',
    regid: config.regid || '',
    efd_serial: config.efd_serial || config.certkey || '',
    receipt_code: config.receipt_code || '',
    date: receipt.date,
    time: receipt.time,
    rctnum: receipt.rctNum,
    dc: receipt.dc,
    gc: receipt.gc,
    znum: receipt.zNum,
    rctvnum: receipt.rctvNum,
    customer: {
      name: receipt.customerName,
      id_type: receipt.customerIdType,
      id: receipt.customerId || '',
      mobile: receipt.customerMobile || '',
    },
    items: receipt.items.map((it) => ({
      id: it.id,
      description: it.description,
      quantity: it.quantity,
      tax_code: it.taxCode,
      amount: Number(it.amount.toFixed(2)),
      discount: it.discount || 0,
    })),
    totals: {
      total_tax_excl: Number(receipt.totals.totalTaxExcl.toFixed(2)),
      total_tax_incl: Number(receipt.totals.totalTaxIncl.toFixed(2)),
      discount: Number(receipt.totals.discount.toFixed(2)),
    },
    payments: receipt.payments.map((p) => ({ type: p.type, amount: Number(p.amount.toFixed(2)) })),
    vat_totals: receipt.vatTotals.map((v) => ({
      rate: v.rate,
      net_amount: Number(v.netAmount.toFixed(2)),
      tax_amount: Number(v.taxAmount.toFixed(2)),
    })),
  };

  const res = await fetch(endpoints.receipt, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();

  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  if (!res.ok && !json) {
    throw new Error(
      res.status === 401
        ? 'DIRM rejected the credentials (401). Re-fetch the token or check API key / email / password.'
        : `DIRM receipt submission failed (${res.status}): ${text.slice(0, 300)}`
    );
  }

  // Tolerant ack parsing - DIRM's exact response shape is pending their API docs
  const ackCode = Number(
    json?.ack_code ?? json?.ACKCODE ?? json?.code ?? (json?.status === 'success' || json?.status === 'accepted' || json?.ok === true ? 0 : undefined)
  );
  const ok = json?.ok === true || json?.success === true || ackCode === 0;
  const ackMsg =
    json?.ack_msg ||
    json?.ACKMSG ||
    json?.message ||
    json?.msg ||
    (ok ? 'Accepted by DIRM VFD' : 'Rejected by DIRM VFD');

  const rctvnum = json?.rctvnum || json?.rcptvnum || json?.data?.rctvnum || undefined;
  const verificationUrl = json?.verification_url || json?.verify_url || json?.data?.verification_url || undefined;

  return {
    ok,
    ack: {
      ackCode: ok ? 0 : Number.isFinite(ackCode) ? ackCode : 1,
      ackMsg,
      rawXml: text.slice(0, 4000),
    },
    verificationUrl,
    rctvnum,
  };
}
