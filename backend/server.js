// Smart Tourist Safety System - Backend
// Features in this service:
// - User authentication (tourist, police, admin)
// - Blockchain-based Digital ID (issue, verify, expire)
// - APIs for geofencing alerts, panic button, anomaly reporting
// - Real-time WebSocket events for police dashboard
// - Data privacy and encryption
// TODO: Add E-FIR auto-generation API
// TODO: Implement ML service integration for anomaly detection
// TODO: Add IoT device communication via MQTT
// TODO: Implement multilingual support for API responses

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const http = require('http');
const socketIo = require('socket.io');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Import routes
const authRoutes = require('./routes/auth');
const touristRoutes = require('./routes/tourist');
const alertRoutes = require('./routes/alerts');
const geofenceRoutes = require('./routes/geofence');
const blockchainRoutes = require('./routes/blockchain');
const dashboardRoutes = require('./routes/dashboard');

// Import middleware
const authMiddleware = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');

// Import database
const db = require('./database/connection');

// Middleware setup
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Emergency SOS rate limiting (more permissive)
const sosLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 10 // allow more frequent SOS calls
});
app.use('/api/alerts/sos', sosLimiter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/tourist', authMiddleware, touristRoutes);
app.use('/api/alerts', authMiddleware, alertRoutes);
app.use('/api/geofence', authMiddleware, geofenceRoutes);
app.use('/api/blockchain', authMiddleware, blockchainRoutes);
app.use('/api/dashboard', authMiddleware, dashboardRoutes);

// Socket.IO for real-time communication
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join room based on user type (police, tourist, admin)
  socket.on('join-room', (data) => {
    const { userType, userId } = data;
    socket.join(`${userType}-${userId}`);
    console.log(`User ${userId} joined ${userType} room`);
  });

  // Handle SOS alerts
  socket.on('sos-alert', (data) => {
    // Broadcast to all police in the area
    socket.broadcast.to('police').emit('new-sos', data);
  });

  // Handle location updates
  socket.on('location-update', (data) => {
    // Update database and notify relevant parties
    socket.broadcast.to('police').emit('location-updated', data);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    message: `Cannot ${req.method} ${req.originalUrl}`
  });
});

const PORT = process.env.PORT || 3000;

// Start server
server.listen(PORT, () => {
  console.log(`GuardianTrail Backend Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  server.close(() => {
    db.end();
    process.exit(0);
  });
});

module.exports = { app, io };