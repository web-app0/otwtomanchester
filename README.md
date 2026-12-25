# OTW TO MANCHESTER — AI Voice English Mentor

Aplikasi web belajar bahasa Inggris berbasis **suara penuh (Voice-to-Voice)** bersama **Gemini AI**, dengan penyimpanan progres otomatis ke **Supabase** dan siap deploy melalui **GitHub + Vercel**.

## Fitur Utama
1. **Tes Suara Awal & Penilaian Adaptif:** AI mengecek kemampuan bicara dan mendengar Anda dari nol (boleh campur bahasa Indonesia–Inggris dulu), memetakan level (`A0`–`C1`), dan menyusun daftar misi belajar harian.
2. **Voice Studio (Full Suara):** Anda menjawab memakai mikrofon dan AI merespons menggunakan suara natural (Gemini TTS + cadangan otomatis suara browser `en-GB`). Tersedia tombol **"Intip Teks"** opsional jika suatu saat perlu membaca transkrip.
3. **Buku Kosakata & Koreksi Otomatis:** Kata baru dan catatan koreksi pelafalan otomatis disimpan ke Supabase lengkap dengan tombol dengar pengucapan.
4. **Pencarian, Filter & Paginasi Backend:** Berjalan langsung di API Routes + Supabase agar tetap cepat dan ringan.

---

## Panduan Pemasangan & Deploy (Supabase + GitHub + Vercel)

### Langkah 1: Siapkan Database Supabase
1. Buat project baru di [Supabase](https://supabase.com).
2. Buka menu **SQL Editor** di dashboard Supabase Anda.
3. Salin seluruh isi file `supabase/schema.sql`, tempel ke SQL Editor, lalu klik **Run**.
4. Buka **Project Settings → API** dan catat:
   - `Project URL` (untuk `SUPABASE_URL`)
   - `service_role` secret key (untuk `SUPABASE_SERVICE_ROLE_KEY`)

### Langkah 2: Siapkan Kunci Gemini AI
1. Buka [Google AI Studio](https://aistudio.google.com/apikey).
2. Buat API Key baru dan catat nilainya (untuk `GEMINI_API_KEY`).

### Langkah 3: Push ke GitHub & Deploy ke Vercel
1. Upload seluruh folder project ini ke repository **GitHub** Anda.
2. Buka [Vercel](https://vercel.com) → **Add New Project** → pilih repository GitHub tersebut.
3. Pada bagian **Environment Variables**, tambahkan:
   - `GEMINI_API_KEY` = `(API Key Gemini Anda)`
   - `GEMINI_MODEL` = `gemini-2.5-flash`
   - `GEMINI_TTS_MODEL` = `gemini-2.5-flash-preview-tts`
   - `SUPABASE_URL` = `(Project URL Supabase Anda)`
   - `SUPABASE_SERVICE_ROLE_KEY` = `(Service Role Key Supabase Anda)`
4. Klik **Deploy**. Vercel otomatis menyediakan HTTPS sehingga mikrofon di HP dan Laptop langsung bisa digunakan.

### Menjalankan di Laptop (Opsional)
Pastikan [Node.js](https://nodejs.org) sudah terpasang, salin `.env.example` menjadi `.env.local` lalu isi kunci Anda, kemudian jalankan:
```bash
npm install
npm run dev
```
