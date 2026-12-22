/**
 * ClauseGuard — Zero-Permission Country & Policy Auto-Detection API
 * Reads Vercel Edge Geo headers (x-vercel-ip-country / x-vercel-ip-country-region)
 * and maps them to ClauseGuard's applicable statutory law & consumer-protection policy.
 */

const EU_COUNTRIES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR',
  'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK',
  'SI', 'ES', 'SE'
]);

const COUNTRY_TO_JURISDICTION = {
  GB: 'uk',
  NG: 'ng-lagos',
  CA: 'ca',
  IN: 'in',
  AU: 'au',
  ZA: 'za',
  KE: 'ke',
  GH: 'gh',
  AE: 'ae',
  SG: 'sg'
};

export function resolveJurisdictionFromGeo(countryCode = '', regionCode = '') {
  const cc = String(countryCode || '').trim().toUpperCase();
  const rc = String(regionCode || '').trim().toUpperCase();
  if (!cc) return { detected: false, jurisdiction: null, countryCode: '', countryName: '' };

  let countryName = cc;
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    countryName = dn.of(cc) || cc;
  } catch {}

  if (cc === 'US') {
    if (rc === 'CA') return { detected: true, jurisdiction: 'us-ca', countryCode: cc, countryName: 'United States (California)' };
    if (rc === 'NY') return { detected: true, jurisdiction: 'us-ny', countryCode: cc, countryName: 'United States (New York)' };
    if (rc === 'TX') return { detected: true, jurisdiction: 'us-tx', countryCode: cc, countryName: 'United States (Texas)' };
    return { detected: false, jurisdiction: '', countryCode: cc, countryName: 'United States (pick state)' };
  }
  if (COUNTRY_TO_JURISDICTION[cc]) {
    return { detected: true, jurisdiction: COUNTRY_TO_JURISDICTION[cc], countryCode: cc, countryName };
  }
  if (EU_COUNTRIES.has(cc)) {
    return { detected: true, jurisdiction: 'eu', countryCode: cc, countryName };
  }
  return {
    detected: true,
    jurisdiction: 'custom',
    customJurisdiction: `${countryName} Consumer & Contract Law`,
    countryCode: cc,
    countryName
  };
}

export default function handler(req, res) {
  const country = req.headers['x-vercel-ip-country'] || req.headers['cf-ipcountry'] || '';
  const region = req.headers['x-vercel-ip-country-region'] || '';
  const result = resolveJurisdictionFromGeo(country, region);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ ok: true, ...result }));
}
