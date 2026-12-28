require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');

const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const authRoutes = require('./routes/authRoutes');
const foodRoutes = require('./routes/foodRoutes');
const menuRoutes = require('./routes/menuRoutes');
const { router: dailyMenuRoutes, runAutoActivation } = require('./routes/dailyMenuRoutes');
const reservationRoutes = require('./routes/reservationRoutes');
const orderRoutes = require('./routes/orderRoutes');
const couponRoutes = require('./routes/couponRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const adminRoutes = require('./routes/adminRoutes');
const supportRoutes = require('./routes/supportRoutes');

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) return true;
  if (/^https:\/\/restaurant-management-frontend[a-z0-9-]*\.vercel\.app$/i.test(origin)) {
    return true;
  }
  return false;
};

let server = null;
let io = null;

if (!process.env.VERCEL) {
  server = http.createServer(app);
  io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin)) return callback(null, true);
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (token && process.env.JWT_SECRET) {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.userId = decoded.id;
        socket.userRole = decoded.role;
      }
    } catch {
      // Allow public socket connection without privileged rooms
    }
    next();
  });

  io.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }
    if (socket.userRole) {
      socket.join(`role:${socket.userRole}`);
    }
    socket.on('join:role', (role) => {
      // Only allow joining role room if it matches verified JWT role
      if (role && socket.userRole && role === socket.userRole) {
        socket.join(`role:${role}`);
      }
    });
  });
}

app.set('io', io);

// Security & Middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' },
});
app.use('/api', apiLimiter);

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => {
  res.json({ status: 'ok', brand: 'CHILLI EXPRESS', message: 'Chilli Express API is running' });
});

app.get('/api/health', async (req, res) => {
  let dbError = null;
  try {
    await connectDB();
  } catch (err) {
    dbError = err.message;
  }
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'degraded',
    brand: 'CHILLI EXPRESS',
    dbState: connected ? 'connected' : 'disconnected',
    ...(dbError ? { dbError } : {}),
    timestamp: new Date().toISOString(),
  });
});

// Ensure MongoDB is connected (reusing cached connection on serverless) before API routes
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/daily-menus', dailyMenuRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/support', supportRoutes);

app.use(notFound);
app.use(errorHandler);

if (require.main === module && !process.env.VERCEL) {
  connectDB().catch((err) => {
    console.error('Initial MongoDB connection failed:', err.message);
  });

  // Automatic daily menu activation check every 60 seconds
  setInterval(() => {
    runAutoActivation(io).catch(() => {});
  }, 60000);

  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => {
    console.log(`CHILLI EXPRESS Server running on port ${PORT}`);
  });
}

module.exports = app;
