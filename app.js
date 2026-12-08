// Настройка Express: статика, API, обработчик ошибок
require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Статика: SPA и загруженные файлы
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Печатные формы
app.use('/api/print', require('./src/routes/print'));

// REST API
app.use('/api', require('./src/routes/index'));

// SPA fallback
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Общий обработчик ошибок
app.use(require('./src/middlewares/errorHandler'));

module.exports = app;
