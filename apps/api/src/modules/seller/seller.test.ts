import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { getPrisma } from '../../lib/prisma.js';

const app = createApp();
const prisma = getPrisma();
const png = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000049454e44ae426082',
  'hex',
);

describe('seller application and admin approval', () => {
  const buyerEmail = `seller-app-buyer-${Date.now()}@test.local`;
  const adminEmail = `seller-app-admin-${Date.now()}@test.local`;
  const password = 'TestPassword123!';
  let buyerToken: string;
  let adminToken: string;
  let storeId: string;
  const storeSlug = `test-store-${Date.now()}`;

  beforeAll(async () => {
    await prisma.productImage.deleteMany({});
    await prisma.product.deleteMany({});
    await prisma.store.deleteMany({});
    await prisma.user.deleteMany({});

    const buyerRes = await request(app).post('/api/register').send({
      name: 'Buyer Applicant',
      email: buyerEmail,
      phone: '09123456789',
      password,
    });
    buyerToken = buyerRes.body.data.token;

    const adminRes = await request(app).post('/api/register').send({
      name: 'Admin User',
      email: adminEmail,
      phone: '09999999999',
      password,
    });
    await prisma.user.update({
      where: { id: adminRes.body.data.user.id },
      data: { role: 'ADMIN' },
    });
    const adminLogin = await request(app).post('/api/login').send({ email: adminEmail, password });
    adminToken = adminLogin.body.data.token;
  });

  afterAll(async () => {
    await prisma.productImage.deleteMany({});
    await prisma.product.deleteMany({});
    await prisma.store.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.$disconnect();
  });

  it('rejects seller apply without auth', async () => {
    const res = await request(app).post('/api/seller/apply').send({ name: 'X', slug: 'x' });
    expect(res.status).toBe(401);
  });

  it('requires an NRC back image', async () => {
    const res = await request(app)
      .post('/api/seller/apply')
      .set('Authorization', `Bearer ${buyerToken}`)
      .field({
        name: 'Test Store',
        slug: storeSlug,
        nrcNumber: '12/ABC(N)123456',
        pickupAddress: '123 Test Street, Yangon',
        payoutAccountName: 'Buyer Applicant',
        payoutAccountNumber: '1234567890',
      })
      .attach('nrcFront', png, { filename: 'nrc.png', contentType: 'image/png' })
      .attach('selfieWithNrc', png, { filename: 'selfie.png', contentType: 'image/png' });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain('NRC back');
  });

  it('creates a pending store application', async () => {
    const res = await request(app)
      .post('/api/seller/apply')
      .set('Authorization', `Bearer ${buyerToken}`)
      .field({
        name: 'Test Store',
        slug: storeSlug,
        description: 'A test store',
        nrcNumber: '12/ABC(N)123456',
        pickupAddress: '123 Test Street, Yangon',
        payoutAccountName: 'Buyer Applicant',
        payoutAccountNumber: '1234567890',
      })
      .attach('nrcFront', png, { filename: 'nrc.png', contentType: 'image/png' })
      .attach('nrcBack', png, { filename: 'nrc-back.png', contentType: 'image/png' })
      .attach('selfieWithNrc', png, { filename: 'selfie.png', contentType: 'image/png' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.slug).toBe(storeSlug);
    storeId = res.body.data.id;
  });

  it('surfaces pending status to applicant', async () => {
    const res = await request(app)
      .get('/api/seller/store')
      .set('Authorization', `Bearer ${buyerToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data[0].status).toBe('PENDING');
  });

  it('does not expose pending store publicly', async () => {
    const res = await request(app).get(`/api/stores/${storeSlug}`);
    expect(res.status).toBe(404);
  });

  it('rejects admin sellers list for non-admin', async () => {
    const res = await request(app)
      .get('/api/admin/sellers')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(res.status).toBe(403);
  });

  it('lists sellers for admin', async () => {
    const res = await request(app)
      .get('/api/admin/sellers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    const seller = res.body.data.find((item: { slug: string }) => item.slug === storeSlug);
    expect(seller).toMatchObject({
      name: 'Test Store',
      slug: storeSlug,
      description: 'A test store',
      owner: { name: 'Buyer Applicant', email: buyerEmail, phone: '09123456789', status: 'ACTIVE' },
    });
    expect(seller.nrcMasked).not.toContain('123456');
    expect(seller.verificationDocuments).toHaveLength(3);
    expect(
      seller.verificationDocuments.map(
        (document: { documentType: string }) => document.documentType,
      ),
    ).toEqual(expect.arrayContaining(['NRC_FRONT', 'NRC_BACK', 'SELFIE_WITH_NRC']));
    expect(seller.verificationDocuments[0].url).toContain('/api/admin/sellers/');
    expect(seller.owner.createdAt).toEqual(expect.any(String));
  });

  it('only permits seller-verification admins to retrieve private documents', async () => {
    const sellers = await request(app)
      .get('/api/admin/sellers')
      .set('Authorization', `Bearer ${adminToken}`);
    const seller = sellers.body.data.find((item: { id: string }) => item.id === storeId);
    const documentUrl = seller.verificationDocuments[0].url;
    expect(
      (await request(app).get(documentUrl).set('Authorization', `Bearer ${buyerToken}`)).status,
    ).toBe(403);
    const response = await request(app)
      .get(documentUrl)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('private, no-store');
  });

  it('requires valid status on update', async () => {
    const res = await request(app)
      .patch(`/api/admin/sellers/${storeId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INVALID' });
    expect(res.status).toBe(422);
  });

  it('admin approval activates store', async () => {
    const res = await request(app)
      .patch(`/api/admin/sellers/${storeId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED', reason: 'Seller verification approved' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('APPROVED');

    const publicRes = await request(app).get(`/api/stores/${storeSlug}`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.status).toBe('APPROVED');
  });

  it('rejected status is surfaced to applicant', async () => {
    const rejRes = await request(app)
      .patch(`/api/admin/sellers/${storeId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'REJECTED', reason: 'Verification details were incomplete' });
    expect(rejRes.status).toBe(200);
    expect(rejRes.body.data.status).toBe('REJECTED');

    const statusRes = await request(app)
      .get('/api/seller/store')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(statusRes.body.data[0].status).toBe('REJECTED');
  });
});
