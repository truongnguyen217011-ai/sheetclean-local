import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('license.ts — Gumroad v2 verification & Free/Pro row limit gating', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('enforces Free row limit (<= 1,000 allowed, > 1,000 gated) while allowing Pro & Demo', async () => {
    const { isRowLimitExceeded } = await import('../license');
    expect(isRowLimitExceeded(1000, false, false)).toBe(false);
    expect(isRowLimitExceeded(1001, false, false)).toBe(true);
    expect(isRowLimitExceeded(50000, true, false)).toBe(false);
    expect(isRowLimitExceeded(50000, false, true)).toBe(false);
  });

  it('rejects empty key and unconfigured placeholder product ID before making network calls', async () => {
    vi.stubEnv('VITE_GUMROAD_PRODUCT_ID', 'YOUR_GUMROAD_PRODUCT_ID');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { verifyGumroadLicenseKey } = await import('../license');

    const emptyRes = await verifyGumroadLicenseKey('   ');
    expect(emptyRes.ok).toBe(false);
    expect(emptyRes.errorCode).toBe('empty_key');

    const unconfRes = await verifyGumroadLicenseKey('AAAA-BBBB-CCCC-DDDD');
    expect(unconfRes.ok).toBe(false);
    expect(unconfRes.errorCode).toBe('unconfigured_product');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends exact Gumroad v2 POST form-urlencoded payload and activates on success=true', async () => {
    vi.stubEnv('VITE_GUMROAD_PRODUCT_ID', 'prod_sheetclean_123');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        purchase: {
          email: 'buyer@example.com',
          refunded: false,
          chargebacked: false,
          disputed: false,
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { verifyGumroadLicenseKey } = await import('../license');
    const res = await verifyGumroadLicenseKey('  KEY1-KEY2-KEY3-KEY4  ');

    expect(res.ok).toBe(true);
    expect(res.license?.status).toBe('pro');
    expect(res.license?.source).toBe('gumroad');
    expect(res.license?.email).toBe('buyer@example.com');
    expect(res.license?.licenseKeyMasked).toBe('KEY1••••KEY4');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.gumroad.com/v2/licenses/verify');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      'Content-Type': 'application/x-www-form-urlencoded',
    });

    const params = new URLSearchParams(init.body as string);
    expect(params.get('product_id')).toBe('prod_sheetclean_123');
    expect(params.get('license_key')).toBe('KEY1-KEY2-KEY3-KEY4');
    expect(params.get('increment_uses_count')).toBe('true');
  });

  it('rejects refunded, chargebacked, and disputed licenses even when success=true', async () => {
    vi.stubEnv('VITE_GUMROAD_PRODUCT_ID', 'prod_sheetclean_123');

    for (const flag of ['refunded', 'chargebacked', 'disputed'] as const) {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          purchase: {
            email: 'buyer@example.com',
            [flag]: true,
          },
        }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const { verifyGumroadLicenseKey } = await import('../license');
      const res = await verifyGumroadLicenseKey('KEY1-KEY2-KEY3-KEY4');
      expect(res.ok).toBe(false);
      expect(res.errorCode).toBe('refunded_or_disputed');
    }
  });

  it('rejects non-true success responses and handles network failures cleanly', async () => {
    vi.stubEnv('VITE_GUMROAD_PRODUCT_ID', 'prod_sheetclean_123');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ success: false, message: 'That license does not exist.' }),
      })
    );
    const { verifyGumroadLicenseKey } = await import('../license');
    const invalidRes = await verifyGumroadLicenseKey('BAD-KEY-1234');
    expect(invalidRes.ok).toBe(false);
    expect(invalidRes.errorCode).toBe('invalid_key');

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const netRes = await verifyGumroadLicenseKey('KEY1-KEY2-KEY3-KEY4');
    expect(netRes.ok).toBe(false);
    expect(netRes.errorCode).toBe('network_or_cors');
  });
});
