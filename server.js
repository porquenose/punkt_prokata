// Запуск сервера
require('dotenv').config();
const app = require('./app');

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log('Пункт проката СОГБУ «Монастырщинский КЦСОН» — сервер запущен на порту ' + port);
});
