const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

let memoryServer = null;

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smart_lost_found';

  if (process.env.USE_IN_MEMORY_DB === 'true') {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    if (process.env.NODE_ENV === 'test') {
      memoryServer = await MongoMemoryServer.create();
    } else {
      const dbPath = path.join(__dirname, '..', 'data', 'mongodb');
      if (!fs.existsSync(dbPath)) {
        fs.mkdirSync(dbPath, { recursive: true });
      }
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbPath,
          storageEngine: 'wiredTiger',
        },
      });
    }
    uri = memoryServer.getUri();
  }

  await mongoose.connect(uri);
  return mongoose.connection;
}

async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
};
