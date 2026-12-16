import { afterEach, describe, expect, it } from 'vitest';
import client, { getAccessToken, setAccessToken } from './client.js';

const originalAdapter = client.defaults.adapter;

afterEach(() => {
  client.defaults.adapter = originalAdapter;
  setAccessToken(null);
  localStorage.removeItem('assetrak_had_session');
});

describe('API authentication retry', () => {
  it('expires the session when a retried request still returns 401', async () => {
    let documentRequestCount = 0;
    let expiredEventCount = 0;
    const onExpired = () => {
      expiredEventCount += 1;
    };
    window.addEventListener('auth:expired', onExpired);
    localStorage.setItem('assetrak_had_session', '1');
    setAccessToken('expired-access-token');

    client.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return {
          config,
          data: { accessToken: 'refreshed-access-token' },
          headers: {},
          status: 200,
          statusText: 'OK',
        };
      }

      documentRequestCount += 1;
      const error = new Error('Unauthorized');
      error.config = config;
      error.response = { config, data: {}, headers: {}, status: 401, statusText: 'Unauthorized' };
      throw error;
    };

    try {
      await expect(client.get('/documents')).rejects.toMatchObject({
        response: { status: 401 },
      });
      expect(documentRequestCount).toBe(2);
      expect(getAccessToken()).toBeNull();
      expect(localStorage.getItem('assetrak_had_session')).toBeNull();
      expect(expiredEventCount).toBe(1);
    } finally {
      window.removeEventListener('auth:expired', onExpired);
    }
  });
});
