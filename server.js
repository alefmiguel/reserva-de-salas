const express = require('express');
const cors = require('cors');
const db = require('./database');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

// Servir o arquivo HTML estático
app.use(express.static(__dirname));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'reserva-salas-prograd_10.html'));
});

// ==========================================
// AUTENTICAÇÃO
// ==========================================
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.get('SELECT * FROM users WHERE username = ? AND password = ?', [username, password], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (row) {
      res.json({ success: true, username: row.username });
    } else {
      res.status(401).json({ error: 'Usuário ou senha incorretos' });
    }
  });
});

// ==========================================
// CATÁLOGO: BLOCOS E SALAS
// ==========================================
app.get('/api/catalog', (req, res) => {
  db.all('SELECT * FROM blocks', [], (err, blocks) => {
    if (err) return res.status(500).json({ error: err.message });
    db.all('SELECT * FROM rooms', [], (err, rooms) => {
      if (err) return res.status(500).json({ error: err.message });
      db.all('SELECT * FROM blocks_schedule', [], (err, schedules) => {
        if (err) return res.status(500).json({ error: err.message });

        // Formatar as salas
        const formattedRooms = rooms.map(r => {
          return {
            ...r,
            resources: r.resources ? r.resources.split(',') : [],
            accessible: r.accessible === 1,
            blocks: schedules.filter(s => s.roomCode === r.code)
          };
        });

        res.json({ blocks, rooms: formattedRooms });
      });
    });
  });
});

app.post('/api/blocks', (req, res) => {
  const { code, name, location, status, responsible } = req.body;
  const stmt = db.prepare('INSERT INTO blocks (code, name, location, status, responsible) VALUES (?, ?, ?, ?, ?)');
  stmt.run([code, name, location, status, responsible], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, code });
  });
});

app.post('/api/rooms', (req, res) => {
  const { code, blockCode, name, capacity, floor, location, resources, accessible, startHour, endHour, status } = req.body;
  const stmt = db.prepare('INSERT INTO rooms (code, blockCode, name, capacity, floor, location, resources, accessible, startHour, endHour, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  stmt.run([code, blockCode, name, capacity, floor, location, resources.join(','), accessible ? 1 : 0, startHour, endHour, status], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, code });
  });
});

app.put('/api/rooms/:code/status', (req, res) => {
  const { status } = req.body;
  db.run('UPDATE rooms SET status = ? WHERE code = ?', [status, req.params.code], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.post('/api/rooms/blocks', (req, res) => {
  const { roomCode, date, start, end, reason, author } = req.body;
  const stmt = db.prepare('INSERT INTO blocks_schedule (roomCode, date, startTime, endTime, reason, author) VALUES (?, ?, ?, ?, ?, ?)');
  stmt.run([roomCode, date, start, end, reason, author], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, id: this.lastID });
  });
});

// ==========================================
// SOLICITAÇÕES / RESERVAS
// ==========================================
app.get('/api/requests', (req, res) => {
  db.all('SELECT * FROM requests', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    const requests = rows.map(r => ({
      ...r,
      history: r.history ? JSON.parse(r.history) : []
    }));
    res.json(requests);
  });
});

app.post('/api/requests', (req, res) => {
  const r = req.body;
  const stmt = db.prepare(`INSERT INTO requests 
    (id, protocol, email, name, vinculo, roomCode, blockCode, date, startTime, endTime, purpose, publicCount, resources, status, createdAt, history) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  const history = JSON.stringify(r.history || []);
  stmt.run([r.id, r.protocol, r.email, r.name, r.vinculo, r.roomCode, r.blockCode, r.date, r.startTime, r.endTime, r.purpose, r.publicCount, r.resources, r.status, r.createdAt, history], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, protocol: r.protocol });
  });
});

app.put('/api/requests/:id', (req, res) => {
  const r = req.body;
  const history = JSON.stringify(r.history || []);
  const stmt = db.prepare(`UPDATE requests SET 
    status = ?, decidedAt = ?, decidedBy = ?, reason = ?, justification = ?, history = ?
    WHERE id = ?`);

  stmt.run([r.status, r.decidedAt, r.decidedBy, r.reason, r.justification, history, req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// ==========================================
// AUDITORIA
// ==========================================
app.get('/api/audit', (req, res) => {
  db.all('SELECT * FROM audit ORDER BY id DESC LIMIT 500', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/audit', (req, res) => {
  const { ts, user, action, entity, detail } = req.body;
  const stmt = db.prepare('INSERT INTO audit (ts, user, action, entity, detail) VALUES (?, ?, ?, ?, ?)');
  stmt.run([ts, user, action, entity, detail], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
