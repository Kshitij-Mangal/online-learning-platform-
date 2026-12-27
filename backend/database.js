const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath);

// Initialize database tables
db.serialize(() => {
  // Users table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      progress INTEGER DEFAULT 0,
      completed_tutorials TEXT DEFAULT '[]'
    )
  `);

  // Tutorials table
  db.run(`
    CREATE TABLE IF NOT EXISTS tutorials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      content TEXT,
      video_url TEXT,
      duration TEXT,
      level TEXT DEFAULT 'beginner',
      order_index INTEGER DEFAULT 0,
      category TEXT DEFAULT 'core'
    )
  `);

  // Add subscription columns to users table (safe if they already exist)
  const subColumns = [
    "ALTER TABLE users ADD COLUMN stripe_customer_id TEXT",
    "ALTER TABLE users ADD COLUMN stripe_subscription_id TEXT",
    "ALTER TABLE users ADD COLUMN subscription_status TEXT DEFAULT 'free'",
    "ALTER TABLE users ADD COLUMN subscription_plan TEXT",
    "ALTER TABLE users ADD COLUMN subscription_period_end DATETIME"
  ];
  subColumns.forEach(sql => {
    db.run(sql, (err) => {
      // Ignore errors — they just mean the column already exists
    });
  });

  // Add google_id column for Google Sign-In (safe if it already exists)
  db.run("ALTER TABLE users ADD COLUMN google_id TEXT", (err) => {
    // Ignore errors — just means the column already exists
  });

  // Add email verification columns (safe if they already exist)
  db.run("ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 0", () => {});
  db.run("ALTER TABLE users ADD COLUMN verification_token TEXT", () => {});

  // Insert sample tutorials if empty
  db.get("SELECT COUNT(*) as count FROM tutorials", (err, row) => {
    if (err) return;
    if (row.count === 0) {
      const tutorials = [
        ['Your First Animation', 'Learn how to create basic GSAP animations with to() and from()', 'gsap.to(".box", { x: 100, duration: 1 })', 'https://www.youtube.com/embed/4mcwJp3mHmM', '10 min', 'beginner', 1, 'core'],
        ['Easing Functions', 'Master easing to add personality to your animations', 'gsap.to(".box", { x: 100, duration: 1, ease: "back.out(1.2)" })', 'https://www.youtube.com/embed/8ewEwY5ZBuw', '15 min', 'beginner', 2, 'core'],
        ['ScrollTrigger Basics', 'Create scroll-based animations with pinning and scrubbing', 'ScrollTrigger.create({ trigger: ".element", start: "top center" })', 'https://www.youtube.com/embed/KMpx5GqbXHg', '20 min', 'intermediate', 3, 'scroll'],
        ['Timeline Sequences', 'Choreograph complex animation sequences', 'const tl = gsap.timeline(); tl.to(...).to(...)', 'https://www.youtube.com/embed/EN91cBj-FTY', '18 min', 'intermediate', 4, 'core'],
        ['SplitText Plugin', 'Animate text character by character', 'const split = new SplitText(".text", {type:"words,chars"})', 'https://www.youtube.com/embed/V6BfI8LzK5M', '22 min', 'advanced', 5, 'plugins'],
        ['MotionPath Plugin', 'Animate along any SVG path', 'gsap.to(".object", { motionPath: { path: "#path", align: "#path" } })', 'https://www.youtube.com/embed/HkM9WnDqC8Y', '25 min', 'advanced', 6, 'plugins'],
        ['Responsive Animation', 'Build animations that work on all devices', 'ScrollTrigger.matchMedia({ "(min-width: 768px)": function() {...} })', 'https://www.youtube.com/embed/xyz789', '15 min', 'intermediate', 7, 'advanced'],
        ['Staggers', 'Create sequenced animations with stagger', 'gsap.from(".items", { opacity: 0, stagger: 0.1, duration: 0.5 })', 'https://www.youtube.com/embed/abc123', '12 min', 'beginner', 8, 'core']
      ];
      const stmt = db.prepare("INSERT INTO tutorials (title, description, content, video_url, duration, level, order_index, category) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
      tutorials.forEach(t => stmt.run(t));
      stmt.finalize();
    }
  });

  // Insert demo user if none exists (pre-verified so it can still log in normally)
  db.get("SELECT COUNT(*) as count FROM users WHERE email = 'demo@gsap.com'", (err, row) => {
    if (err) return;
    if (row.count === 0) {
      const hashedPassword = bcrypt.hashSync('demo123', 10);
      db.run("INSERT INTO users (name, email, password, progress, completed_tutorials, email_verified) VALUES (?, ?, ?, ?, ?, ?)", 
        ['Demo User', 'demo@gsap.com', hashedPassword, 30, JSON.stringify([1, 2]), 1]);
    }
  });
});

module.exports = db;