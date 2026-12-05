const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'campus_connect_secret_key_2026';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper to read & write JSON files
const readData = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, 'data', file), 'utf-8'));
const writeData = (file, data) => fs.writeFileSync(path.join(__dirname, 'data', file), JSON.stringify(data, null, 2));

// Auth Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Login required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Session expired, login again' });
    req.user = user;
    next();
  });
};

// --- AUTH ROUTES ---
app.post('/api/auth/signup', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ message: 'All fields are required' });

  const users = readData('users.json');
  if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
    return res.status(400).json({ message: 'Email already registered' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = { id: Date.now().toString(), name, email, password: hashedPassword, role: 'student' };
  users.push(newUser);
  writeData('users.json', users);

  const token = jwt.sign({ id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ message: 'Account created!', token, user: { name: newUser.name, email: newUser.email } });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const users = readData('users.json');
  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role || 'student' }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ message: 'Login successful', token, user: { name: user.name, email: user.email } });
});

// --- EVENTS ROUTES ---
app.get('/api/events', (req, res) => {
  res.json(readData('events.json'));
});

app.post('/api/events/:id/register', authenticateToken, (req, res) => {
  const events = readData('events.json');
  const event = events.find(e => e.id === req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });

  if (!event.registrations) event.registrations = [];
  if (event.registrations.includes(req.user.id)) {
    return res.status(400).json({ message: 'Already registered for this event!' });
  }

  event.registrations.push(req.user.id);
  writeData('events.json', events);
  res.json({ message: 'Successfully registered!', registrationsCount: event.registrations.length });
});

// --- NOTICES & CONTACT ---
app.get('/api/notices', (req, res) => {
  res.json(readData('notices.json'));
});

app.post('/api/contact', (req, res) => {
  const { name, email, subject, message } = req.body;
  if (!name || !email || !message) return res.status(400).json({ message: 'Please fill required fields' });

  const messages = readData('messages.json');
  messages.push({ id: Date.now().toString(), name, email, subject, message, date: new Date().toISOString() });
  writeData('messages.json', messages);
  res.json({ message: 'Message sent successfully!' });
});

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));