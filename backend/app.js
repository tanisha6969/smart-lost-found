const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { UPLOAD_DIR } = require('./middleware/upload');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const LostItem = require('./models/LostItem');
const FoundItem = require('./models/FoundItem');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const itemRoutes = require('./routes/itemRoutes');
const matchRoutes = require('./routes/matchRoutes');
const claimRoutes = require('./routes/claimRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use('/uploads', express.static(UPLOAD_DIR));

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'Smart Lost and Found Backend REST API',
    status: 'running',
    health: '/api/health',
    frontendUrl: process.env.CLIENT_URL || 'http://localhost:5173',
    endpoints: [
      '/api/health',
      '/api/stats/public',
      '/api/auth/*',
      '/api/users/*',
      '/api/items/lost/*',
      '/api/items/found/*',
      '/api/matches/*',
      '/api/claims/*',
      '/api/admin/*',
      '/api/notifications/*',
    ],
  });
});

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Smart Lost and Found API is running.',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/stats/public', async (_req, res, next) => {
  try {
    const [totalLostItems, totalFoundItems, returnedLost, returnedFound] = await Promise.all([
      LostItem.countDocuments(),
      FoundItem.countDocuments(),
      LostItem.countDocuments({ status: 'returned' }),
      FoundItem.countDocuments({ status: 'returned' }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        totalLostItems,
        totalFoundItems,
        returnedItems: returnedLost + returnedFound,
      },
    });
  } catch (err) {
    return next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
