const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const db = require('../database');
const { sendWelcomeEmail, sendVerificationEmail } = require('../services/email');
const { authenticateToken, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Register new user — requires email verification before login
router.post('/register', async (req, res) => {
  let { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  name = name.trim();
  email = email.trim().toLowerCase();

  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);
  const verificationToken = crypto.randomBytes(32).toString('hex');

  db.run(
    "INSERT INTO users (name, email, password, email_verified, verification_token) VALUES (?, ?, ?, 0, ?)",
    [name, email, hashedPassword, verificationToken],
    async function (err) {
      if (err) {
        if (err.message.includes('UNIQUE')) {
          return res.status(400).json({ error: 'Email already exists. Please login.' });
        }
        return res.status(500).json({ error: 'Database error. Please try again.' });
      }

      sendVerificationEmail(email, name, verificationToken).catch(error => {
        console.error('Failed to send verification email:', error.message);
      });

      sendWelcomeEmail(email, name).catch(error => {
        console.error('Failed to send welcome email:', error.message);
      });

      // No login token issued yet — user must verify email first
      res.json({
        success: true,
        requiresVerification: true,
        message: 'Account created! Please check your email to verify your account before logging in.'
      });
    }
  );
});

// Verify email — clicked from the emailed link
router.get('/verify-email', (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(400).send('Invalid verification link.');
  }

  db.get("SELECT * FROM users WHERE verification_token = ?", [token], (err, user) => {
    if (err || !user) {
      return res.status(400).send('Invalid or expired verification link.');
    }

    db.run(
      "UPDATE users SET email_verified = 1, verification_token = NULL WHERE id = ?",
      [user.id],
      (err2) => {
        if (err2) return res.status(500).send('Failed to verify email.');
        res.redirect('/login?verified=true');
      }
    );
  });
});

// Resend verification email
router.post('/resend-verification', (req, res) => {
  let { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  email = email.trim().toLowerCase();

  db.get("SELECT * FROM users WHERE email = ?", [email], (err, user) => {
    if (err || !user) {
      return res.status(404).json({ error: 'No account found with that email' });
    }
    if (user.email_verified) {
      return res.status(400).json({ error: 'Email is already verified. Please login.' });
    }

    const newToken = crypto.randomBytes(32).toString('hex');
    db.run("UPDATE users SET verification_token = ? WHERE id = ?", [newToken, user.id], (err2) => {
      if (err2) return res.status(500).json({ error: 'Failed to resend verification' });

      sendVerificationEmail(user.email, user.name, newToken).catch(error => {
        console.error('Failed to resend verification email:', error.message);
      });

      res.json({ success: true, message: 'Verification email resent!' });
    });
  });
});

// Login user — blocked until email is verified
router.post('/login', (req, res) => {
  let { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  email = email.trim().toLowerCase();

  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address' });
  }

  db.get("SELECT * FROM users WHERE email = ?", [email], (err, user) => {
    if (err || !user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const validPassword = bcrypt.compareSync(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.email_verified) {
      return res.status(403).json({
        error: 'Please verify your email before logging in. Check your inbox for the verification link.',
        requiresVerification: true
      });
    }

    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '7d' });
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        progress: user.progress || 0,
        completedTutorials: JSON.parse(user.completed_tutorials || '[]')
      }
    });
  });
});

// Google Sign-In — Google already verifies the email, so no extra step needed
router.post('/google', async (req, res) => {
  const { credential } = req.body;

  if (!credential) {
    return res.status(400).json({ error: 'Missing Google credential' });
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    const { sub: googleId, name, email_verified } = payload;
    const email = payload.email.trim().toLowerCase();

    if (!email_verified) {
      return res.status(400).json({ error: 'Google email not verified' });
    }

    db.get("SELECT * FROM users WHERE email = ?", [email], async (err, existingUser) => {
      if (err) return res.status(500).json({ error: 'Database error' });

      if (existingUser) {
        if (!existingUser.google_id) {
          db.run("UPDATE users SET google_id = ?, email_verified = 1 WHERE id = ?", [googleId, existingUser.id]);
        }

        const token = jwt.sign(
          { id: existingUser.id, email: existingUser.email, name: existingUser.name },
          JWT_SECRET,
          { expiresIn: '7d' }
        );

        return res.json({
          success: true,
          token,
          user: {
            id: existingUser.id,
            name: existingUser.name,
            email: existingUser.email,
            progress: existingUser.progress || 0,
            completedTutorials: JSON.parse(existingUser.completed_tutorials || '[]')
          }
        });
      }

      const randomPassword = bcrypt.hashSync(crypto.randomUUID(), 10);

      db.run(
        "INSERT INTO users (name, email, password, google_id, email_verified) VALUES (?, ?, ?, ?, 1)",
        [name, email, randomPassword, googleId],
        function (err2) {
          if (err2) return res.status(500).json({ error: 'Failed to create account' });

          const userId = this.lastID;

          sendWelcomeEmail(email, name).catch(error => {
            console.error('Failed to send welcome email:', error.message);
          });

          const token = jwt.sign({ id: userId, email, name }, JWT_SECRET, { expiresIn: '7d' });

          res.json({
            success: true,
            token,
            user: { id: userId, name, email, progress: 0, completedTutorials: [] }
          });
        }
      );
    });
  } catch (err) {
    console.error('Google auth error:', err.message);
    res.status(401).json({ error: 'Invalid Google token' });
  }
});

// Get user profile
router.get('/profile', authenticateToken, (req, res) => {
  db.get("SELECT id, name, email, progress, completed_tutorials, created_at FROM users WHERE id = ?", [req.user.id], (err, user) => {
    if (err || !user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      progress: user.progress || 0,
      completedTutorials: JSON.parse(user.completed_tutorials || '[]'),
      joinedAt: user.created_at
    });
  });
});

// Update user progress
router.put('/progress', authenticateToken, (req, res) => {
  const { progress, completedTutorials } = req.body;
  db.run(
    "UPDATE users SET progress = ?, completed_tutorials = ? WHERE id = ?",
    [progress || 0, JSON.stringify(completedTutorials || []), req.user.id],
    (err) => {
      if (err) return res.status(500).json({ error: 'Failed to update progress' });
      res.json({ success: true, message: 'Progress updated!' });
    }
  );
});

module.exports = router;