// Обёртка над fetch: JSON и бинарные ответы
const API = {
  token: localStorage.getItem('token') || null,

  headers(json = true) {
    const h = {};
    if (json) h['Content-Type'] = 'application/json';
    if (API.token) h['Authorization'] = 'Bearer ' + API.token;
    return h;
  },

  async get(url) {
    const res = await fetch(url, { headers: API.headers(false) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Ошибка запроса');
    return data;
  },

  async send(url, method, body) {
    const res = await fetch(url, { method, headers: API.headers(), body: body ? JSON.stringify(body) : undefined });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Ошибка запроса');
    return data;
  },

  post(url, body) { return API.send(url, 'POST', body); },
  put(url, body) { return API.send(url, 'PUT', body); },
  delete(url) { return API.send(url, 'DELETE'); },

  // Отправка формы с файлами (сканы документов)
  async upload(url, formData, method = 'POST') {
    const res = await fetch(url, { method, headers: { Authorization: 'Bearer ' + (API.token || '') }, body: formData });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Ошибка загрузки');
    return data;
  },

  // Скачивание бинарного файла (PDF / DOCX)
  async download(url, filename) {
    const res = await fetch(url, { headers: API.headers(false) });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Ошибка скачивания');
    }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
};
