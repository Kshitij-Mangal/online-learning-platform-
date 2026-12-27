const express = require('express');
const db = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Only this account can add, edit or delete tutorials
const ADMIN_EMAIL = 'kshitij02mangal@gmail.com';

function requireAdmin(req, res, next) {
  if (req.user.email !== ADMIN_EMAIL) {
    return res.status(403).json({ error: 'Admin access only' });
  }
  next();
}

function toEmbedUrl(url) {
  if (!url) return url;
  if (url.includes('/embed/')) return url;

  let match = url.match(/[?&]v=([^&]+)/);
  if (match) return `https://www.youtube.com/embed/${match[1]}`;

  match = url.match(/youtu\.be\/([^?&]+)/);
  if (match) return `https://www.youtube.com/embed/${match[1]}`;

  return url;
}

// Get all tutorials
router.get('/', authenticateToken, (req, res) => {
  const { category, level } = req.query;
  let query = "SELECT * FROM tutorials ORDER BY order_index";
  let params = [];

  if (category) {
    query = "SELECT * FROM tutorials WHERE category = ? ORDER BY order_index";
    params = [category];
  }

  if (level && !category) {
    query = "SELECT * FROM tutorials WHERE level = ? ORDER BY order_index";
    params = [level];
  }

  db.all(query, params, (err, tutorials) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(tutorials);
  });
});

// Get single tutorial by ID
router.get('/:id', authenticateToken, (req, res) => {
  db.get("SELECT * FROM tutorials WHERE id = ?", [req.params.id], (err, tutorial) => {
    if (err || !tutorial) return res.status(404).json({ error: 'Tutorial not found' });
    res.json(tutorial);
  });
});

// Get tutorials by category
router.get('/category/:category', authenticateToken, (req, res) => {
  db.all("SELECT * FROM tutorials WHERE category = ? ORDER BY order_index", [req.params.category], (err, tutorials) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(tutorials);
  });
});

// ADMIN: create a new tutorial
router.post('/', authenticateToken, requireAdmin, (req, res) => {
  const { title, description, content, video_url, duration, level, category } = req.body;

  if (!title || !video_url) {
    return res.status(400).json({ error: 'Title and video URL are required' });
  }

  const embedUrl = toEmbedUrl(video_url);

  db.get("SELECT MAX(order_index) as maxOrder FROM tutorials", [], (err, row) => {
    const nextOrder = ((row && row.maxOrder) || 0) + 1;

    db.run(
      `INSERT INTO tutorials (title, description, content, video_url, duration, level, order_index, category)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        description || '',
        content || '',
        embedUrl,
        duration || '10 min',
        level || 'beginner',
        nextOrder,
        category || 'core'
      ],
      function (err2) {
        if (err2) return res.status(500).json({ error: 'Failed to create tutorial' });
        res.json({ success: true, id: this.lastID });
      }
    );
  });
});

// ADMIN: update a tutorial
router.put('/:id', authenticateToken, requireAdmin, (req, res) => {
  const { title, description, content, video_url, duration, level, category } = req.body;

  const embedUrl = toEmbedUrl(video_url);

  db.run(
    `UPDATE tutorials SET title = ?, description = ?, content = ?, video_url = ?, duration = ?, level = ?, category = ?
     WHERE id = ?`,
    [title, description, content, embedUrl, duration, level, category, req.params.id],
    function (err) {
      if (err) return res.status(500).json({ error: 'Failed to update tutorial' });
      if (this.changes === 0) return res.status(404).json({ error: 'Tutorial not found' });
      res.json({ success: true });
    }
  );
});

// ADMIN: delete a tutorial
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  db.run("DELETE FROM tutorials WHERE id = ?", [req.params.id], function (err) {
    if (err) return res.status(500).json({ error: 'Failed to delete tutorial' });
    if (this.changes === 0) return res.status(404).json({ error: 'Tutorial not found' });
    res.json({ success: true });
  });
});

module.exports = router;