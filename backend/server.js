require('dotenv').config();
const app = require('./app');
const { connectDatabase, disconnectDatabase } = require('./config/db');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDatabase();
    console.log('Connected to MongoDB successfully.');

    const server = app.listen(PORT, () => {
      console.log(`Backend REST API listening on http://localhost:${PORT}`);
    });

    const shutdown = async () => {
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Failed to start backend server:', err.message);
    process.exit(1);
  }
}

startServer();
