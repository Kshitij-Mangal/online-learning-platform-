const API_URL = 'http://localhost:3000/api';

// Get auth token
function getToken() {
  return localStorage.getItem('token');
}

// Check if logged in
function isLoggedIn() {
  return !!getToken();
}

// Load dashboard data
async function loadDashboard() {
  if (!isLoggedIn()) return;
  
  try {
    // Load user profile
    const profileRes = await fetch(`${API_URL}/auth/profile`, {
      headers: { 'Authorization': `Bearer ${getToken()}` }
    });
    const user = await profileRes.json();
    
    if (profileRes.ok) {
      document.getElementById('userName').textContent = user.name.split(' ')[0];
      const progress = user.progress || 0;
      document.getElementById('progressFill').style.width = `${progress}%`;
      document.getElementById('progressText').textContent = `${progress}% Complete`;
      document.getElementById('completedCount').textContent = user.completedTutorials.length;
    }
    
    // Load tutorials
    const tutorialsRes = await fetch(`${API_URL}/tutorials`, {
      headers: { 'Authorization': `Bearer ${getToken()}` }
    });
    const tutorials = await tutorialsRes.json();
    
    document.getElementById('totalCount').textContent = tutorials.length;
    
    // Render tutorials list
    const container = document.getElementById('tutorialsContainer');
    if (container) {
      const completedSet = new Set(user.completedTutorials);
      container.innerHTML = tutorials.map(t => `
        <div class="tutorial-item" onclick="window.location.href='/learn-gsap'">
          <div class="tutorial-icon">
            <i class="fas ${completedSet.has(t.id) ? 'fa-check-circle' : 'fa-play-circle'}" style="color: ${completedSet.has(t.id) ? '#10b981' : '#a78bfa'}"></i>
          </div>
          <div class="tutorial-info">
            <div class="tutorial-title">${t.title}</div>
            <div class="tutorial-duration"><i class="far fa-clock"></i> ${t.duration}</div>
          </div>
          <div class="tutorial-status">
            ${completedSet.has(t.id) ? '<i class="fas fa-check-circle completed-badge"></i>' : '<i class="fas fa-circle" style="font-size: 0.5rem; color: #9ca3af;"></i>'}
          </div>
        </div>
      `).join('');
    }
  } catch (err) {
    console.error('Failed to load dashboard:', err);
  }
}

// Load learn page tutorials
async function loadLearnPage() {
  try {
    const url = `${API_URL}/tutorials`;
    const headers = isLoggedIn() ? { 'Authorization': `Bearer ${getToken()}` } : {};
    
    const res = await fetch(url, { headers });
    const tutorials = await res.json();
    
    const container = document.getElementById('tutorialsGrid');
    if (container) {
      container.innerHTML = tutorials.map(t => `
        <div class="tutorial-card" onclick="openVideo(${t.id}, '${t.title}', '${t.video_url}', '${t.description.replace(/'/g, "\\'")}')">
          <div class="video-thumbnail">
            <div class="play-icon"><i class="fas fa-play"></i></div>
          </div>
          <div class="tutorial-info">
            <span class="level-badge level-${t.level}">${t.level}</span>
            <h3 class="tutorial-title">${t.title}</h3>
            <p class="tutorial-description">${t.description}</p>
            <div style="margin-top: 0.5rem; color: #8b5cf6;"><i class="far fa-clock"></i> ${t.duration}</div>
          </div>
        </div>
      `).join('');
    }
    
    // Filter functionality
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const filter = btn.dataset.filter;
        
        const cards = document.querySelectorAll('.tutorial-card');
        cards.forEach(card => {
          if (filter === 'all') {
            card.style.display = 'block';
          } else {
            const level = card.querySelector('.level-badge').textContent.toLowerCase();
            card.style.display = level === filter ? 'block' : 'none';
          }
        });
      });
    });
  } catch (err) {
    console.error('Failed to load learn page:', err);
    const container = document.getElementById('tutorialsGrid');
    if (container) {
      container.innerHTML = '<p style="text-align:center;">Make sure backend is running on port 3000</p>';
    }
  }
}

let currentTutorial = null;

function openVideo(id, title, videoUrl, description) {
  currentTutorial = { id, title, videoUrl, description };
  const modal = document.getElementById('videoModal');
  const modalTitle = document.getElementById('modalTitle');
  const videoFrame = document.getElementById('videoFrame');
  const modalDesc = document.getElementById('modalDesc');
  
  modalTitle.textContent = title;
  videoFrame.src = videoUrl;
  modalDesc.textContent = description;
  modal.classList.add('active');
}

function closeModal() {
  const modal = document.getElementById('videoModal');
  const videoFrame = document.getElementById('videoFrame');
  modal.classList.remove('active');
  videoFrame.src = '';
}

async function markCurrentComplete() {
  if (!isLoggedIn()) {
    alert('Please login to track your progress!');
    window.location.href = '/login';
    return;
  }
  
  try {
    // Get current user profile
    const profileRes = await fetch(`${API_URL}/auth/profile`, {
      headers: { 'Authorization': `Bearer ${getToken()}` }
    });
    const user = await profileRes.json();
    
    let completed = user.completedTutorials || [];
    if (!completed.includes(currentTutorial.id)) {
      completed.push(currentTutorial.id);
    }
    
    const newProgress = Math.min(100, Math.floor((completed.length / 8) * 100));
    
    await fetch(`${API_URL}/auth/progress`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken()}`
      },
      body: JSON.stringify({
        progress: newProgress,
        completedTutorials: completed
      })
    });
    
    alert('✅ Tutorial marked as completed!');
    closeModal();
    
    // Refresh dashboard if on dashboard page
    if (window.location.pathname === '/dashboard') {
      loadDashboard();
    }
  } catch (err) {
    console.error('Failed to mark complete:', err);
    alert('Failed to update progress. Please try again.');
  }
}

// Page-specific initialization
if (window.location.pathname === '/dashboard') {
  loadDashboard();
} else if (window.location.pathname === '/learn-gsap') {
  loadLearnPage();
}

// Landing page animations
if (window.location.pathname === '/' || window.location.pathname === '/index.html') {
  gsap.from('.hero h1', { y: 50, opacity: 0, duration: 1, ease: 'power4.out' });
  gsap.from('.hero p, .cta-buttons', { y: 30, opacity: 0, duration: 0.8, stagger: 0.2, delay: 0.3 });
  gsap.from('.feature-card', {
    scrollTrigger: { trigger: '.features', start: 'top 80%' },
    y: 50,
    opacity: 0,
    stagger: 0.1,
    duration: 0.8
  });
}