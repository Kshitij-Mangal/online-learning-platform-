const API_URL = 'http://localhost:3000/api';

// Check if user is logged in
function isLoggedIn() {
  const token = localStorage.getItem('token');
  return !!token;
}

// Get auth token
function getToken() {
  return localStorage.getItem('token');
}

// Get user data
function getUser() {
  const userStr = localStorage.getItem('user');
  return userStr ? JSON.parse(userStr) : null;
}

// Handle login
async function handleLogin() {
  const email = document.getElementById('loginEmail')?.value;
  const password = document.getElementById('loginPassword')?.value;
  const errorDiv = document.getElementById('loginError');
  
  if (!email || !password) {
    if (errorDiv) errorDiv.textContent = 'Please fill all fields';
    return;
  }
  
  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    
    const data = await res.json();
    if (res.ok) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      window.location.href = '/dashboard';
    } else if (data.requiresVerification) {
      if (errorDiv) {
        errorDiv.style.color = '#f59e0b';
        errorDiv.textContent = data.error + ' Check your email or resend below.';
      }
    } else {
      if (errorDiv) {
        errorDiv.style.color = '#ef4444';
        errorDiv.textContent = data.error || 'Login failed';
      }
    }
  } catch (err) {
    if (errorDiv) errorDiv.textContent = 'Server error. Make sure backend is running on port 3000';
  }
}

// Handle register
async function handleRegister() {
  const name = document.getElementById('regName')?.value;
  const email = document.getElementById('regEmail')?.value;
  const password = document.getElementById('regPassword')?.value;
  const errorDiv = document.getElementById('regError');
  
  if (!name || !email || !password) {
    if (errorDiv) errorDiv.textContent = 'All fields are required';
    return;
  }
  
  if (password.length < 6) {
    if (errorDiv) errorDiv.textContent = 'Password must be at least 6 characters';
    return;
  }
  
  try {
    const res = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    
    const data = await res.json();
    if (res.ok && data.requiresVerification) {
      if (errorDiv) {
        errorDiv.style.color = '#10b981';
        errorDiv.textContent = data.message;
      }
    } else if (res.ok) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      window.location.href = '/dashboard';
    } else {
      if (errorDiv) {
        errorDiv.style.color = '#ef4444';
        errorDiv.textContent = data.error || 'Registration failed';
      }
    }
  } catch (err) {
    if (errorDiv) errorDiv.textContent = 'Server error';
  }
}

// Handle Google Sign-In
async function handleGoogleSignIn(response) {
  const errorDiv = document.getElementById('loginError');

  try {
    const res = await fetch(`${API_URL}/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: response.credential })
    });

    const data = await res.json();
    if (res.ok) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      window.location.href = '/dashboard';
    } else {
      if (errorDiv) errorDiv.textContent = data.error || 'Google sign-in failed';
    }
  } catch (err) {
    if (errorDiv) errorDiv.textContent = 'Server error. Make sure backend is running on port 3000';
  }
}

// Handle logout
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/login';
}

// Redirect if not logged in
function requireAuth() {
  if (!isLoggedIn()) {
    window.location.href = '/login';
  }
}

// Auth tabs
document.querySelectorAll('.auth-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    tab.classList.add('active');
    const tabName = tab.dataset.tab;
    document.getElementById(`${tabName}Form`).classList.add('active');
  });
});

// Check auth on page load
if (window.location.pathname === '/dashboard' || window.location.pathname === '/learn-gsap') {
  if (!isLoggedIn() && window.location.pathname !== '/learn-gsap') {
    window.location.href = '/login';
  }
}

// Show a message if redirected here after clicking a verification link
if (window.location.pathname === '/login' && new URLSearchParams(window.location.search).get('verified') === 'true') {
  window.addEventListener('DOMContentLoaded', () => {
    const errorDiv = document.getElementById('loginError');
    if (errorDiv) {
      errorDiv.style.color = '#10b981';
      errorDiv.textContent = '✅ Email verified! You can now log in.';
    }
  });
}

// Update auth link in navbar
function updateNavAuth() {
  const authLink = document.getElementById('authLink');
  if (authLink) {
    if (isLoggedIn()) {
      authLink.textContent = 'Dashboard';
      authLink.href = '/dashboard';
      authLink.classList.remove('btn-login');
    } else {
      authLink.textContent = 'Login';
      authLink.href = '/login';
      authLink.classList.add('btn-login');
    }
  }
}

updateNavAuth();