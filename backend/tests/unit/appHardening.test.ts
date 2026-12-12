import request from 'supertest';
import { createApp } from '../../src/app';

describe('App hardening (helmet, CORS, 404 handler)', () => {
  const app = createApp({ corsOrigin: 'http://localhost:5173' });

  it('returns 404 NOT_FOUND in standard error format for unknown routes', async () => {
    const res = await request(app).get('/api/unknown-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  it('sets helmet security headers and configured CORS origin', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
});
