// backend/server.js
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

import db from './config/db.js'; // Initialize Pool
import authRoutes from './modules/auth/auth.routes.js';
// import listingRoutes from './modules/listings/listings.routes.js'; // Phase 2
// import requestRoutes from './modules/requests/requests.routes.js'; // Phase 2

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);

// Socket.IO Setup (Phase 4)
export const io = new Server(httpServer, {
  cors: { origin: process.env.CLIENT_URL, credentials: true }
});

io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);
  socket.on('joinRoom', (userId) => socket.join(`user_${userId}`));
  socket.on('disconnect', () => console.log('Socket disconnected:', socket.id));
});

// Middlewares
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use('/uploads', express.static(path.join(__dirname, 'uploads'))); // Serve uploads

// Rate Limiting
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200, message: 'Too many requests' });
app.use('/api/', limiter);
const authLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, message: 'Too many auth attempts' });
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Routes
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));
app.use('/api/auth', authRoutes);
// app.use('/api/listings', listingRoutes);
// app.use('/api/requests', requestRoutes);

// 404 Handler
app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }));

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('💥 Error:', err.stack);
  if (err.name === 'UnauthorizedError') return res.status(401).json({ success: false, message: 'Invalid Token' });
  res.status(500).json({ success: false, message: 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => console.log(`🚀 Server running on port ${PORT} (${process.env.NODE_ENV})`));