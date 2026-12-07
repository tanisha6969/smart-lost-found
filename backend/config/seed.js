require('dotenv').config();
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const bcrypt = require('bcryptjs');

const { connectDatabase, disconnectDatabase } = require('./db');
const User = require('../models/User');
const LostItem = require('../models/LostItem');
const FoundItem = require('../models/FoundItem');
const Claim = require('../models/Claim');
const Notification = require('../models/Notification');
const { UPLOAD_DIR } = require('../middleware/upload');

// Minimal valid RGB PNG generator using Node built-in zlib so seeded items have real image files on disk
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function createSamplePng(filePath, [r1, g1, b1], [r2, g2, b2]) {
  const width = 128;
  const height = 128;
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + width * 3);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      const idx = rowStart + 1 + x * 3;
      const inInnerBox = x >= 24 && x <= 104 && y >= 32 && y <= 96;
      const [r, g, b] = inInnerBox ? [r2, g2, b2] : [r1, g1, b1];
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const idat = zlib.deflateSync(raw);

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const pngBuffer = Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);

  fs.writeFileSync(filePath, pngBuffer);
}

async function seedData() {
  await Promise.all([
    User.deleteMany({}),
    LostItem.deleteMany({}),
    FoundItem.deleteMany({}),
    Claim.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  const adminPass = await bcrypt.hash('Admin@123', 10);
  const userPass = await bcrypt.hash('Student@123', 10);

  const [admin, studentA, studentB] = await User.create([
    {
      fullName: 'Campus Administrator',
      email: 'admin@campus.edu',
      passwordHash: adminPass,
      role: 'admin',
      department: 'Student Affairs',
      phone: '+91-9800000001',
    },
    {
      fullName: 'Aarav Sharma',
      email: 'aarav@campus.edu',
      passwordHash: userPass,
      role: 'user',
      department: 'Computer Science',
      phone: '+91-9800000002',
    },
    {
      fullName: 'Priya Nair',
      email: 'priya@campus.edu',
      passwordHash: userPass,
      role: 'user',
      department: 'Electronics Engineering',
      phone: '+91-9800000003',
    },
  ]);

  const sampleFiles = {
    lostId: 'seed-lost-id.png',
    foundId: 'seed-found-id.png',
    lostBag: 'seed-lost-bag.png',
    foundWallet: 'seed-found-wallet.png',
  };

  createSamplePng(path.join(UPLOAD_DIR, sampleFiles.lostId), [230, 240, 255], [37, 99, 235]);
  createSamplePng(path.join(UPLOAD_DIR, sampleFiles.foundId), [225, 238, 255], [30, 64, 175]);
  createSamplePng(path.join(UPLOAD_DIR, sampleFiles.lostBag), [241, 245, 249], [15, 23, 42]);
  createSamplePng(path.join(UPLOAD_DIR, sampleFiles.foundWallet), [254, 243, 199], [120, 53, 15]);

  const [lostIdCard, lostBackpack] = await LostItem.create([
    {
      itemName: 'College Student ID Card',
      category: 'ID Card / Documents',
      description: 'Blue lanyard with engineering student ID card misplaced near reading hall.',
      lostDate: new Date(Date.now() - 2 * 86400000),
      lostLocation: 'Central Library 2nd Floor',
      imageUrl: `/uploads/${sampleFiles.lostId}`,
      status: 'open',
      reportedBy: studentA._id,
    },
    {
      itemName: 'Navy Laptop Backpack',
      category: 'Bag / Backpack',
      description: 'Dark navy backpack with silver zipper and water bottle side pocket.',
      lostDate: new Date(Date.now() - 3 * 86400000),
      lostLocation: 'Engineering Block Cafeteria',
      imageUrl: `/uploads/${sampleFiles.lostBag}`,
      status: 'open',
      reportedBy: studentA._id,
    },
  ]);

  const [foundIdCard] = await FoundItem.create([
    {
      itemName: 'Student ID Card with Blue Strap',
      category: 'ID Card / Documents',
      description: 'Found a laminated student identity card with a blue strap beside desk 14.',
      foundDate: new Date(Date.now() - 1 * 86400000),
      foundLocation: 'Central Library Reading Room',
      imageUrl: `/uploads/${sampleFiles.foundId}`,
      status: 'open',
      reportedBy: studentB._id,
    },
    {
      itemName: 'Brown Leather Wallet',
      category: 'Wallet / Purse',
      description: 'Bifold brown leather wallet found near main auditorium entrance.',
      foundDate: new Date(Date.now() - 1 * 86400000),
      foundLocation: 'Main Auditorium Lobby',
      imageUrl: `/uploads/${sampleFiles.foundWallet}`,
      status: 'open',
      reportedBy: studentB._id,
    },
  ]);

  await Notification.create([
    {
      user: studentA._id,
      title: 'Welcome to Smart Lost & Found',
      message: `Your report "${lostIdCard.itemName}" is live. Run AI Image Matching to check for found items.`,
      type: 'system',
      relatedId: lostIdCard._id,
    },
    {
      user: admin._id,
      title: 'Seed Data Initialized',
      message: 'Sample users and lost/found reports have been populated for demonstration.',
      type: 'system',
    },
  ]);

  console.log('Seeded database successfully:');
  console.log('  Admin: admin@campus.edu / Admin@123');
  console.log('  User 1: aarav@campus.edu / Student@123');
  console.log('  User 2: priya@campus.edu / Student@123');
  console.log(`  Sample Lost ID: ${lostIdCard._id}, Sample Found ID: ${foundIdCard._id}`);
}

async function seed() {
  await connectDatabase();
  await seedData();
  await disconnectDatabase();
}

if (require.main === module) {
  seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}

module.exports = {
  seed,
  seedData,
  createSamplePng,
};
