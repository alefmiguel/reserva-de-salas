const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'srs.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Erro ao abrir o banco de dados:', err.message);
  } else {
    console.log('Conectado ao banco de dados SQLite.');
    initDb();
  }
});

function initDb() {
  db.serialize(() => {
    // Tabela de Blocos
    db.run(`CREATE TABLE IF NOT EXISTS blocks (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      status TEXT NOT NULL,
      responsible TEXT NOT NULL
    )`);

    // Tabela de Salas
    db.run(`CREATE TABLE IF NOT EXISTS rooms (
      code TEXT PRIMARY KEY,
      blockCode TEXT NOT NULL,
      name TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      floor TEXT NOT NULL,
      location TEXT NOT NULL,
      resources TEXT, -- Armazenado como string separada por vírgula ou JSON
      accessible BOOLEAN,
      startHour TEXT NOT NULL,
      endHour TEXT NOT NULL,
      status TEXT NOT NULL,
      FOREIGN KEY (blockCode) REFERENCES blocks (code)
    )`);

    // Tabela de Solicitações / Reservas
    db.run(`CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY,
      protocol TEXT NOT NULL,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      vinculo TEXT NOT NULL,
      roomCode TEXT NOT NULL,
      blockCode TEXT NOT NULL,
      date TEXT NOT NULL,
      startTime TEXT NOT NULL,
      endTime TEXT NOT NULL,
      purpose TEXT NOT NULL,
      publicCount INTEGER NOT NULL,
      resources TEXT,
      status TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      decidedAt TEXT,
      decidedBy TEXT,
      reason TEXT,
      justification TEXT,
      history TEXT, -- Serialized JSON array
      FOREIGN KEY (roomCode) REFERENCES rooms (code)
    )`);

    // Tabela de Bloqueios Administrativos
    db.run(`CREATE TABLE IF NOT EXISTS blocks_schedule (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roomCode TEXT NOT NULL,
      date TEXT NOT NULL,
      startTime TEXT NOT NULL,
      endTime TEXT NOT NULL,
      reason TEXT NOT NULL,
      author TEXT NOT NULL,
      FOREIGN KEY (roomCode) REFERENCES rooms (code)
    )`);

    // Tabela de Auditoria
    db.run(`CREATE TABLE IF NOT EXISTS audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts TEXT NOT NULL,
      user TEXT NOT NULL,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      detail TEXT
    )`);

    // Tabela de Usuários (Autenticação)
    db.run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    )`);

    // Semear banco de dados caso esteja vazio
    // Semear banco de dados caso esteja vazio
    db.get('SELECT COUNT(*) as count FROM blocks', (err, row) => {
      if (row.count === 0) {
        seedDatabase();
      }
    });
    
    // Injetar admin padrão se não houver usuários
    db.get('SELECT COUNT(*) as count FROM users', (err, row) => {
      if (row.count === 0) {
        db.run('INSERT INTO users (username, password) VALUES (?, ?)', ['prograd', 'prograd2026']);
      }
    });
  });
}

function seedDatabase() {
  console.log('Semeando banco de dados com dados iniciais...');
  const insertBlock = db.prepare('INSERT INTO blocks (code, name, location, status, responsible) VALUES (?, ?, ?, ?, ?)');
  const blocks = [
    ['BLA', 'Bloco A', 'Campus A. C. Simões — Setor de Aulas', 'Ativa', 'PROGRAD'],
    ['BLB', 'Bloco B', 'Campus A. C. Simões — Setor de Aulas', 'Ativa', 'PROGRAD'],
    ['BLC', 'Bloco C', 'Campus A. C. Simões — Setor de Aulas', 'Ativa', 'PROGRAD'],
    ['AUD', 'Auditório Central', 'Reitoria', 'Ativa', 'PROGRAD'],
    ['BCT', 'Biblioteca Central', 'Campus A. C. Simões', 'Ativa', 'PROGRAD']
  ];
  blocks.forEach(b => insertBlock.run(b));
  insertBlock.finalize();

  const insertRoom = db.prepare('INSERT INTO rooms (code, blockCode, name, capacity, floor, location, resources, accessible, startHour, endHour, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const rooms = [
    ['BLA-101', 'BLA', 'Sala 101', 30, 'Térreo', 'Bloco A, térreo', 'Projetor,Ar-condicionado', 1, '07:00', '22:00', 'Ativa'],
    ['BLA-102', 'BLA', 'Sala 102', 45, 'Térreo', 'Bloco A, térreo', 'Projetor,Quadro branco', 1, '07:00', '22:00', 'Ativa'],
    ['BLA-103', 'BLA', 'Sala 103', 35, 'Térreo', 'Bloco A, térreo', 'Quadro branco', 1, '07:00', '22:00', 'Ativa'],
    ['BLA-201', 'BLA', 'Sala 201', 60, '1º andar', 'Bloco A, 1º andar', 'Projetor,Ar-condicionado,Caixa de som', 0, '07:00', '22:00', 'Ativa'],
    ['BLB-105', 'BLB', 'Sala 105', 25, 'Térreo', 'Bloco B, térreo', 'Quadro branco', 1, '07:00', '22:00', 'Ativa'],
    ['BLB-210', 'BLB', 'Laboratório 210', 20, '2º andar', 'Bloco B, 2º andar', 'Computadores,Projetor', 0, '07:00', '20:00', 'Em manutenção'],
    ['BLC-101', 'BLC', 'Sala 101', 32, 'Térreo', 'Bloco C, térreo', 'Projetor,Ar-condicionado', 1, '07:00', '22:00', 'Ativa'],
    ['AUD-01', 'AUD', 'Auditório Principal', 180, 'Térreo', 'Reitoria, térreo', 'Projetor,Som,Iluminação de palco,Ar-condicionado', 1, '07:00', '22:00', 'Ativa'],
    ['BCT-S01', 'BCT', 'Sala de Estudos 1', 10, 'Térreo', 'Biblioteca Central, térreo', 'Quadro branco', 1, '08:00', '21:00', 'Ativa']
  ];
  rooms.forEach(r => insertRoom.run(r));
  insertRoom.finalize();
}

module.exports = db;
