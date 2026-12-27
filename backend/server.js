require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const rateLimit = require('express-rate-limit');

const aiRoutes = require('./routes/ai');
const authRoutes = require('./routes/auth');
const tutorialRoutes = require('./routes/tutorials');
const paymentRoutes = require('./routes/payment');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Allow inline scripts for GSAP
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }
}));
app.use(cors());

// Stripe webhook needs the RAW body — must be registered BEFORE express.json()
app.use('/api/payment/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());

app.use(express.static(path.join(__dirname, '../frontend')));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/tutorials', tutorialRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/payment', paymentRoutes);

// Serve HTML pages
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/login.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dashboard.html'));
});

app.get('/learn-gsap', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/learn-gsap.html'));
});

app.get('/profile', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/profile.html'));
});

app.get('/pricing', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/pricing.html'));
});

// Catch-all - serve index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

app.listen(PORT, () => {
  console.log(`
  🚀 GSAP Learning Platform Server Running!
  =========================================
  📍 Server: http://localhost:${PORT}
  🔐 Login: http://localhost:${PORT}/login
  📚 Learn GSAP: http://localhost:${PORT}/learn-gsap
  📊 Dashboard: http://localhost:${PORT}/dashboard
  💳 Pricing: http://localhost:${PORT}/pricing
  =========================================
  Demo Account: demo@gsap.com / demo123
  `);
});
