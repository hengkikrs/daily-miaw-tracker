// Dimatikan: dulu menjawab email pemilik sebuah username kepada siapa pun yang bertanya.
// Login dengan username sekarang lewat api/login-username.js. Berkas ini tetap ada supaya tab
// lama yang masih memanggilnya mendapat jawaban "tidak ditemukan", lalu menyarankan login dengan email.
export default function handler(req, res) {
  res.writeHead(404, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ error: 'not_found' }));
}
