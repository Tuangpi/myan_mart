import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { getPrisma } from '../../lib/prisma.js';

const app = createApp();
const prisma = getPrisma();

describe('auth endpoints', () => {
  const unique = `${Date.now()}@example.com`;
  const password = 'TestPassword123!';

  beforeAll(async () => {
    await prisma.user.deleteMany({});
  });

  afterAll(async () => {
    await prisma.user.deleteMany({});
    await prisma.$disconnect();
  });

  it('registers a new user', async () => {
    const res = await request(app).post('/api/register').send({
      name: 'Test User',
      email: unique,
      phone: '09123456789',
      password,
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(unique);
    expect(res.body.data.user.role).toBe('BUYER');
    expect(res.body.data.token).toBeDefined();
  });

  it('rejects duplicate email', async () => {
    const res = await request(app).post('/api/register').send({
      name: 'Test User',
      email: unique,
      phone: '09123456789',
      password,
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('rejects short password', async () => {
    const res = await request(app).post('/api/register').send({
      name: 'Short',
      email: 'short@example.com',
      phone: '09123456789',
      password: 'short',
    });

    expect(res.status).toBe(422);
  });

  it('logs in with valid credentials', async () => {
    const res = await request(app).post('/api/login').send({
      email: unique,
      password,
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
  });

  it('rejects login with wrong password', async () => {
    const res = await request(app).post('/api/login').send({
      email: unique,
      password: 'wrongpassword',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('accesses /me with valid token', async () => {
    const loginRes = await request(app).post('/api/login').send({
      email: unique,
      password,
    });
    const token = loginRes.body.data.token;

    const res = await request(app).get('/api/me').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(unique);
  });

  it('updates a profile and manages only the signed-in user addresses', async () => {
    const loginRes = await request(app).post('/api/login').send({ email: unique, password });
    const token = loginRes.body.data.token;
    const updated = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated User', phone: null });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ name: 'Updated User', phone: null, email: unique });

    const addressInput = {
      recipientName: 'Updated User',
      phone: '09999999999',
      region: 'Yangon',
      city: 'Hlaing',
      address: '123 Main Street',
      notes: 'Call first',
    };
    const created = await request(app)
      .post('/api/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send(addressInput);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject(addressInput);

    const listed = await request(app).get('/api/addresses').set('Authorization', `Bearer ${token}`);
    expect(listed.status).toBe(200);
    expect(listed.body.data).toHaveLength(1);

    const other = await request(app)
      .post('/api/register')
      .send({
        name: 'Other User',
        email: `other-${Date.now()}@example.com`,
        phone: '09888888888',
        password,
      });
    const otherToken = other.body.data.token;
    expect(
      (
        await request(app)
          .patch(`/api/addresses/${created.body.data.id}`)
          .set('Authorization', `Bearer ${otherToken}`)
          .send(addressInput)
      ).status,
    ).toBe(404);

    const changed = await request(app)
      .patch(`/api/addresses/${created.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...addressInput, city: 'Kamayut', notes: '' });
    expect(changed.status).toBe(200);
    expect(changed.body.data).toMatchObject({ city: 'Kamayut', notes: null });

    expect(
      (
        await request(app)
          .delete(`/api/addresses/${created.body.data.id}`)
          .set('Authorization', `Bearer ${token}`)
      ).status,
    ).toBe(200);
    expect(
      (await request(app).get('/api/addresses').set('Authorization', `Bearer ${token}`)).body.data,
    ).toEqual([]);
  });

  it('rejects /me without token', async () => {
    const res = await request(app).get('/api/me');

    expect(res.status).toBe(401);
  });

  it('rejects /admin for buyer role', async () => {
    const loginRes = await request(app).post('/api/login').send({
      email: unique,
      password,
    });
    const token = loginRes.body.data.token;

    const res = await request(app).get('/api/admin').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(403);
  });
});
