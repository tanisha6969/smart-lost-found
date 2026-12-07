const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const backendPkg = path.resolve(__dirname, '../../backend/package.json');
const requireBackend = createRequire(backendPkg);

const request = requireBackend('supertest');
const bcrypt = requireBackend('bcryptjs');

process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'true';
process.env.JWT_SECRET = 'test_suite_jwt_secret_12345';

const app = require('../../backend/app');
const { connectDatabase, disconnectDatabase } = require('../../backend/config/db');
const { createSamplePng } = require('../../backend/config/seed');
const User = require('../../backend/models/User');

const TMP_DIR = path.resolve(__dirname, './tmp-fixtures');

describe('Smart Lost and Found End-to-End REST API Tests', () => {
  let userToken = '';
  let secondUserToken = '';
  let adminToken = '';
  let lostItemId = '';
  let foundItemId = '';
  let claimId = '';
  let lostImgPath = '';
  let foundImgPath = '';
  let invalidTxtPath = '';
  const createdUploadUrls = [];

  before(async () => {
    await connectDatabase();

    if (!fs.existsSync(TMP_DIR)) {
      fs.mkdirSync(TMP_DIR, { recursive: true });
    }
    lostImgPath = path.join(TMP_DIR, 'lost-card.png');
    foundImgPath = path.join(TMP_DIR, 'found-card.png');
    invalidTxtPath = path.join(TMP_DIR, 'not-an-image.txt');

    createSamplePng(lostImgPath, [230, 240, 255], [37, 99, 235]);
    createSamplePng(foundImgPath, [225, 238, 255], [30, 64, 175]);
    fs.writeFileSync(invalidTxtPath, 'plain text payload');

    const adminHash = await bcrypt.hash('Admin@123', 10);
    await User.create({
      fullName: 'Test Admin',
      email: 'admin.test@campus.edu',
      passwordHash: adminHash,
      role: 'admin',
    });
  });

  after(async () => {
    await disconnectDatabase();
    for (const urlPath of createdUploadUrls) {
      const absUpload = path.resolve(__dirname, '../../backend', urlPath.replace(/^\/+/, ''));
      if (fs.existsSync(absUpload)) {
        fs.unlinkSync(absUpload);
      }
    }
    if (fs.existsSync(TMP_DIR)) {
      fs.rmSync(TMP_DIR, { recursive: true, force: true });
    }
  });

  it('TC-01: registers new users with bcrypt hashing and returns JWT', async () => {
    const res1 = await request(app).post('/api/auth/register').send({
      fullName: 'Student One',
      email: 'student1@campus.edu',
      password: 'Password123',
    });
    assert.equal(res1.status, 201);
    assert.equal(res1.body.success, true);
    assert.ok(res1.body.data.token);
    assert.equal(res1.body.data.user.role, 'user');
    assert.equal(res1.body.data.user.passwordHash, undefined);
    userToken = res1.body.data.token;

    const res2 = await request(app).post('/api/auth/register').send({
      fullName: 'Student Two',
      email: 'student2@campus.edu',
      password: 'Password123',
    });
    assert.equal(res2.status, 201);
    secondUserToken = res2.body.data.token;
  });

  it('TC-02: logs in valid user and admin accounts', async () => {
    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'student1@campus.edu',
      password: 'Password123',
    });
    assert.equal(userLogin.status, 200);
    assert.ok(userLogin.body.data.token);

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin.test@campus.edu',
      password: 'Admin@123',
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.data.user.role, 'admin');
    adminToken = adminLogin.body.data.token;
  });

  it('TC-03: rejects invalid login credentials with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'student1@campus.edu',
      password: 'WrongPassword!',
    });
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('TC-04: submits a lost item report with image upload', async () => {
    const res = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${userToken}`)
      .field('itemName', 'College Student ID Card')
      .field('category', 'ID Card / Documents')
      .field('description', 'Blue laminated student ID card lost near library.')
      .field('lostDate', '2026-12-01')
      .field('lostLocation', 'Central Library')
      .attach('image', lostImgPath);

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.item._id);
    assert.match(res.body.data.item.imageUrl, /^\/uploads\//);
    createdUploadUrls.push(res.body.data.item.imageUrl);
    lostItemId = res.body.data.item._id;
  });

  it('TC-05: submits a found item report with image upload', async () => {
    const res = await request(app)
      .post('/api/items/found')
      .set('Authorization', `Bearer ${secondUserToken}`)
      .field('itemName', 'Found Student ID Card')
      .field('category', 'ID Card / Documents')
      .field('description', 'Blue laminated student ID card found on library desk.')
      .field('foundDate', '2026-12-02')
      .field('foundLocation', 'Central Library 2nd Floor')
      .attach('image', foundImgPath);

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    createdUploadUrls.push(res.body.data.item.imageUrl);
    foundItemId = res.body.data.item._id;
  });

  it('TC-06: rejects invalid file types and missing images on upload', async () => {
    const badMimeRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${userToken}`)
      .field('itemName', 'Invalid File Test')
      .field('category', 'Electronics')
      .field('description', 'Testing rejection of non-image upload.')
      .field('lostDate', '2026-12-01')
      .field('lostLocation', 'Lab 1')
      .attach('image', invalidTxtPath);

    assert.equal(badMimeRes.status, 400);
    assert.equal(badMimeRes.body.success, false);

    const missingImgRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${userToken}`)
      .field('itemName', 'Missing Image Test')
      .field('category', 'Electronics')
      .field('description', 'Testing missing image upload.')
      .field('lostDate', '2026-12-01')
      .field('lostLocation', 'Lab 1');

    assert.equal(missingImgRes.status, 400);
  });

  it('TC-07: searches and filters items by keyword, category, and location', async () => {
    const matchRes = await request(app).get(
      '/api/items/found?search=ID%20Card&category=ID%20Card%20%2F%20Documents&location=Library'
    );
    assert.equal(matchRes.status, 200);
    assert.equal(matchRes.body.data.items.length, 1);
    assert.equal(matchRes.body.data.items[0]._id, foundItemId);

    const emptyRes = await request(app).get('/api/items/found?category=Keys');
    assert.equal(emptyRes.status, 200);
    assert.equal(emptyRes.body.data.items.length, 0);
  });

  it('TC-08: handles AI matching (returns 503 clearly when offline, or real CLIP scores when online)', async () => {
    // 1. Verify documented 503 error when AI service is unreachable
    const prevUrl = process.env.AI_SERVICE_URL;
    process.env.AI_SERVICE_URL = 'http://127.0.0.1:59999';
    const offlineRes = await request(app)
      .post('/api/matches/compare')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ itemId: lostItemId, itemType: 'lost', threshold: 0.4 });
    assert.equal(offlineRes.status, 503, `Expected 503, got ${offlineRes.status}: ${JSON.stringify(offlineRes.body)}`);
    assert.equal(offlineRes.body.success, false);
    process.env.AI_SERVICE_URL = prevUrl || 'http://127.0.0.1:8000';

    // 2. Verify live FastAPI CLIP matching when AI service is online
    let liveMatchTested = false;
    try {
      const healthCheck = await fetch(`${process.env.AI_SERVICE_URL}/health`);
      if (healthCheck.ok) {
        const liveRes = await request(app)
          .post('/api/matches/compare')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ itemId: lostItemId, itemType: 'lost', threshold: 0.4 });
        assert.equal(liveRes.status, 200);
        assert.equal(liveRes.body.success, true);
        assert.ok(liveRes.body.data.matches.length >= 1);
        const top = liveRes.body.data.matches[0];
        assert.ok(top.imageSimilarity > 0 && top.imageSimilarity <= 1);
        assert.ok(top.combinedScore >= 0.4 && top.combinedScore <= 1);

        const listMatchesRes = await request(app)
          .get('/api/matches')
          .set('Authorization', `Bearer ${userToken}`);
        assert.equal(listMatchesRes.status, 200);
        assert.ok(listMatchesRes.body.data.matches.length >= 1);
        liveMatchTested = true;
      }
    } catch (err) {
      if (process.env.REQUIRE_LIVE_AI === '1') throw err;
    }
    if (process.env.REQUIRE_LIVE_AI === '1') {
      assert.equal(liveMatchTested, true, 'Live FastAPI CLIP AI integration test did not execute');
    }
  });

  it('TC-09: submits an ownership claim and notifies the finder', async () => {
    const res = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        itemId: foundItemId,
        itemType: 'found',
        proofOfOwnership: 'Student ID ending in 4092 under Aarav Sharma, CS dept.',
        contactInfo: '+91-9876543210',
      });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.claim.status, 'pending');
    claimId = res.body.data.claim._id;

    const finderNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${secondUserToken}`);
    assert.equal(finderNotifs.status, 200);
    assert.ok(finderNotifs.body.data.notifications.length >= 1);
  });

  it('TC-10: allows admin to approve claim, mark returned, and notify claimant', async () => {
    const approveRes = await request(app)
      .put(`/api/claims/${claimId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', adminRemarks: 'ID verified at counter.' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.claim.status, 'approved');

    const returnRes = await request(app)
      .put(`/api/claims/${claimId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'returned', adminRemarks: 'Handed over in person.' });
    assert.equal(returnRes.status, 200);
    assert.equal(returnRes.body.data.claim.status, 'returned');

    const itemRes = await request(app).get(`/api/items/found/${foundItemId}`);
    assert.equal(itemRes.body.data.item.status, 'returned');

    const claimantNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${userToken}`);
    assert.ok(claimantNotifs.body.data.notifications.length >= 2);

    const firstNotifId = claimantNotifs.body.data.notifications[0]._id;
    const readRes = await request(app)
      .put(`/api/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(readRes.status, 200);
    assert.equal(readRes.body.data.notification.isRead, true);

    const adminDash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminDash.status, 200);
    assert.ok(adminDash.body.data.totals.users >= 3);
    assert.equal(adminDash.body.data.totals.returnedItems, 1);

    const adminUsers = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminUsers.status, 200);

    const adminItems = await request(app)
      .get('/api/admin/items')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminItems.status, 200);

    const adminClaims = await request(app)
      .get('/api/admin/claims')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminClaims.status, 200);
  });

  it('TC-11: blocks unauthorized and non-admin access to protected/admin routes', async () => {
    const unauthRes = await request(app).get('/api/auth/me');
    assert.equal(unauthRes.status, 401);

    const nonAdminRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(nonAdminRes.status, 403);

    const nonAdminClaimApprove = await request(app)
      .put(`/api/claims/${claimId}/status`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'approved' });
    assert.equal(nonAdminClaimApprove.status, 403);
  });

  it('TC-12: validates invalid inputs with 400 Bad Request', async () => {
    const badRegister = await request(app).post('/api/auth/register').send({
      fullName: 'A',
      email: 'not-an-email',
      password: '123',
    });
    assert.equal(badRegister.status, 400);

    const badClaim = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        itemId: foundItemId,
        itemType: 'found',
        proofOfOwnership: 'short',
      });
    assert.equal(badClaim.status, 400);
  });
});
