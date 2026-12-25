# PRD: OTW TO MANCHESTER — AI Voice English Mentor

> Dokumen Spesifikasi Produk & Master Context resmi untuk aplikasi web **OTW TO MANCHESTER**.
> Dikelola oleh **ZettBOT** (v4.1). Kode aplikasi baru akan dibuat setelah dokumen ini disetujui dengan perintah **`OKE TERAPKAN`**.

---

## ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)

### 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** **OTW TO MANCHESTER**
- **Latar Belakang Masalah:**
  Banyak pembelajar bahasa Inggris merasa kesulitan berkembang cepat karena aplikasi belajar biasa terlalu fokus pada hafalan teks, pilihan ganda, atau mengetik—padahal kemampuan terpenting saat pindah atau berkunjung ke Manchester (UK) adalah **mendengar dan berbicara secara langsung**. Selain itu, pengguna sering bingung harus mulai dari materi apa karena tidak ada mentor yang benar-benar tahu batas pemahaman mereka saat ini.
- **Solusi Produk:**
  Web app belajar bahasa Inggris **berbasis suara penuh (Voice-to-Voice)** yang terhubung dengan **Gemini AI**. AI berperan sebagai mentor pribadi yang:
  1. Melakukan **Tes Suara Awal (Placement Voice Assessment)** untuk memetakan kemampuan dari nol (boleh campur bahasa Indonesia-Inggris) hingga mahir.
  2. Menentukan jalur belajar & misi harian secara adaptif sesuai titik kelemahan dan pemahaman terkini pengguna.
  3. Mengajak ngobrol dan melatih pengucapan lewat suara secara langsung (tanpa wajib mengetik), sekaligus mencatat kosakata baru dan koreksi pengucapan otomatis ke database **Supabase**.

---

### 2. Peran Pengguna
- **Pengguna Tunggal (Personal Learner Mode):**
  - Aplikasi dirancang khusus untuk penggunaan pribadi tanpa form login yang rumit.
  - Saat pertama kali membuka aplikasi, sistem otomatis membuat atau memuat profil pembelajar pribadi di **Supabase** (menggunakan pengenal perangkat aman / profil default) sehingga seluruh skor level, misi harian, riwayat sesi suara, dan buku kosakata langsung tersimpan permanen di cloud.
  - Data profil tetap terstruktur per `profile_id` di database sehingga bila suatu saat ingin dikembangkan menjadi multi-akun, fondasinya sudah siap.

---

### 3. Arsitektur & Lingkungan Kerja
- **Saran Arsitektur (Modular Next.js Fullstack):**
  Karena aplikasi membutuhkan komunikasi **Suara ke AI secara aman** (menyembunyikan API Key di server) serta integrasi **GitHub + Vercel + Supabase**, arsitektur yang paling tangguh adalah **Modular Next.js (App Router + TypeScript + Tailwind CSS)**.
- **Pembagian Lapisan Sistem:**
  - **Frontend (Browser HP & PC):** Antarmuka responsif berbasis React + Tailwind CSS dengan Web Audio / MediaRecorder API untuk menangkap suara mikrofon, visualizer gelombang suara, pemutar audio balasan AI, serta *Client-Side In-Memory Cache* untuk perpindahan menu instan.
  - **Backend API (Vercel Serverless Routes):** Menangani koneksi ke **Gemini AI** (`GEMINI_API_KEY` tersimpan aman di Environment Variables Vercel), mengolah input suara menjadi evaluasi + balasan suara, serta menjalankan query **Search, Filter, Pagination (Limit & Offset)** langsung di server ke Supabase.
  - **Database (Supabase PostgreSQL):** Menyimpan profil kemampuan, hasil asesmen, misi belajar adaptif, riwayat percakapan suara, serta buku kosakata & koreksi pengucapan.
  - **Deployment & Versi Kode:** Repositori terstruktur siap push ke **GitHub** dan auto-deploy ke **Vercel** (HTTPS aktif otomatis sehingga akses mikrofon HP & laptop berjalan lancar).

#### Radar Batasan Teknis & Solusi (Technical Reality Check)
1. **Akses Mikrofon Browser:** Browser mewajibkan HTTPS untuk membuka mikrofon (`navigator.mediaDevices.getUserMedia`). Deploy di Vercel otomatis menyediakan HTTPS, dan saat pengembangan lokal `localhost` juga diizinkan oleh browser.
2. **Keamanan API Key AI & Supabase:** `GEMINI_API_KEY` dan `SUPABASE_SERVICE_ROLE_KEY` tidak boleh ada di kode frontend. Semua pemanggilan Gemini AI dan mutasi sensitif diproses lewat Vercel API Routes (`/api/...`).
3. **Kestabilan Suara di Vercel Serverless & Safari/Chrome Mobile:**
   - Input suara pengguna direkam bersih via browser lalu dikirim ke `/api/voice/turn` untuk dianalisis langsung oleh **Gemini Multimodal Audio** (AI benar-benar mendengar suara, intonasi, dan pelafalan pengguna—termasuk jika masih campur Bahasa Indonesia).
   - Output suara AI dihasilkan lewat **Gemini Text-to-Speech / Audio Generation** (aksen British/UK natural) dengan cadangan otomatis *Web Speech Synthesis (`en-GB`)* agar AI **tidak pernah membisu** meski kuota audio atau koneksi sedang melambat.

---

### 4. Alur Kerja Aplikasi (User Flow)

1. **Buka Aplikasi & Cek Status Profil:**
   - Pengguna membuka **OTW TO MANCHESTER** di HP atau Laptop.
   - Aplikasi mengambil ringkasan profil dari Supabase (dengan cache lokal agar instan).
   - Jika pengguna belum pernah mengikuti asesmen (`assessment_done = false`), layar utama langsung mengarahkan ke **Tes Suara Awal**.

2. **Tes Suara Awal (Placement Voice Assessment):**
   - AI menyapa dengan **suara ramah** (bisa berbahasa Indonesia + contoh Inggris sederhana jika pengguna memilih mulai dari nol).
   - AI mengajukan 4–5 pertanyaan suara bertahap dari level paling dasar hingga menengah (contoh: perkenalan diri, merespons pertanyaan sederhana, menirukan kalimat, hingga pemahaman mendengar).
   - Pengguna menjawab cukup dengan **menekan tombol Mikrofon dan berbicara**.
   - Di akhir tes, AI memetakan 4 pilar kemampuan (`Vocabulary`, `Pronunciation`, `Listening`, `Confidence/Grammar`), menentukan **Level Awal** (`A0 Pemula Nol` s.d. `C1 Mahir`), dan langsung menyusun **Peta Misi Belajar Personal**.

3. **Sesi Latihan Suara Harian (Adaptive Voice Coach):**
   - Pengguna memilih misi yang direkomendasikan AI di Dashboard atau menekan tombol utama **"Mulai Bicara"**.
   - AI menjelaskan target singkat lewat suara, lalu mengajak latihan interaktif (tanya-jawab, *drilling* pengucapan, atau simulasi percakapan).
   - Setiap giliran bicara pengguna:
     1. Gemini mendengar audio pengguna, mengevaluasi apakah pengguna paham atau masih bingung.
     2. Jika pengguna salah ucap atau belum paham sama sekali, AI otomatis menurunkan kecepatan/kesulitan, menjelaskan dengan bahasa Indonesia singkat via suara, lalu meminta pengguna mengulang kalimat yang benar.
     3. Jika pengguna lancar, AI otomatis menaikkan tantangan dan memberi poin progres.
     4. Kata baru & kata yang salah diucapkan otomatis dicatat ke **Buku Kosakata & Koreksi**.
   - Teks transkrip/terjemahan disembunyikan secara default agar fokus melatih telinga & mulut, tetapi tetap tersedia tombol **"Intip Teks"** opsional bila pengguna tertinggal.

4. **Buku Kosakata, Koreksi Pengucapan & Evaluasi Progres:**
   - Pengguna membuka menu **Kosakata** untuk melihat kata-kata yang muncul dari obrolan suara lengkap dengan koreksi pengucapan, arti, contoh kalimat, dan tombol **Dengar Suara AI** untuk latihan ulang.
   - Pencarian kata, filter status (`Perlu Dilatih` / `Sudah Dikuasai`), dan paginasi berjalan murni di backend Supabase.

---

### 5. Desain Basis Data (Supabase PostgreSQL)

> **Catatan Standar Penamaan:** Seluruh nama tabel bebas karakter garis bawah (`_`), bersifat non-destruktif (`CREATE TABLE IF NOT EXISTS`), dan terstruktur dengan relasi kunci asing (*foreign key*) yang aman.

#### Tabel 1: `profiles` (Profil Pembelajar & Peta Pemahaman Terkini)
| Nama Kolom | Tipe Data | Keterangan | Contoh Isi Data |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` (PK) | ID unik profil | `550e8400-e29b-41d4-a716-446655440000` |
| `code` | `text` (Unique) | Kode profil sekuensial | `OTW-202612-001` |
| `name` | `text` | Nama panggilan pengguna | `Rois` |
| `level` | `text` | Level saat ini (`A0` - `C1`) | `A1` |
| `assessmentdone` | `boolean` | Status selesai tes awal | `true` |
| `vocabscore` | `integer` | Skor penguasaan kosakata (0–100) | `35` |
| `pronunciationscore` | `integer` | Skor pelafalan suara (0–100) | `42` |
| `listeningscore` | `integer` | Skor pemahaman dengar (0–100) | `38` |
| `fluencyscore` | `integer` | Skor kelancaran bicara (0–100) | `30` |
| `focusnote` | `text` | Diagnosis AI hal yang belum dikuasai | `Masih bingung merangkai kalimat past tense dan pelafalan bunyi 'th'` |
| `streakdays` | `integer` | Jumlah hari beruntun latihan | `4` |
| `updatedat` | `timestamptz` | Waktu pembaruan terakhir | `2026-12-25 21:45:00+07` |

#### Tabel 2: `missions` (Jalur Belajar & Misi Adaptif dari AI)
| Nama Kolom | Tipe Data | Keterangan | Contoh Isi Data |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` (PK) | ID unik misi | `660e8400-...` |
| `profileid` | `uuid` (FK) | Relasi ke `profiles.id` | `550e8400-...` |
| `code` | `text` (Unique) | Kode misi sekuensial | `MIS-202612-001` |
| `title` | `text` | Judul misi belajar | `Perkenalan Diri & Asal Kota` |
| `topic` | `text` | Kategori topik | `Daily Survival` |
| `targetlevel` | `text` | Level target misi | `A1` |
| `aireason` | `text` | Alasan AI memilih misi ini | `Pengguna belum lancar memperkenalkan diri tanpa ragu` |
| `status` | `text` | `pending` / `inprogress` / `completed` | `inprogress` |
| `progresspct` | `integer` | Persentase selesai (0–100) | `60` |
| `createdat` | `timestamptz` | Waktu dibuat | `2026-12-25 21:46:00+07` |

#### Tabel 3: `sessions` (Riwayat Sesi Latihan & Asesmen Suara)
| Nama Kolom | Tipe Data | Keterangan | Contoh Isi Data |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` (PK) | ID unik sesi | `770e8400-...` |
| `profileid` | `uuid` (FK) | Relasi ke `profiles.id` | `550e8400-...` |
| `missionid` | `uuid` (FK, Nullable) | Relasi ke `missions.id` | `660e8400-...` |
| `code` | `text` (Unique) | Kode sesi sekuensial | `SES-202612-001` |
| `mode` | `text` | `assessment` / `coaching` / `manchester` | `coaching` |
| `summary` | `text` | Ringkasan pemahaman oleh AI | `Sudah paham greeting, masih perlu latihan kata kerja dasar` |
| `scoreearned` | `integer` | Poin kemajuan di sesi ini | `15` |
| `turncount` | `integer` | Jumlah giliran bicara | `8` |
| `createdat` | `timestamptz` | Waktu sesi dimulai | `2026-12-25 21:50:00+07` |

#### Tabel 4: `messages` (Log Giliran Percakapan Suara & Umpan Balik AI)
| Nama Kolom | Tipe Data | Keterangan | Contoh Isi Data |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` (PK) | ID unik pesan | `880e8400-...` |
| `sessionid` | `uuid` (FK) | Relasi ke `sessions.id` | `770e8400-...` |
| `speaker` | `text` | `user` / `ai` | `user` |
| `transcript` | `text` | Teks hasil tangkapan suara (disimpan untuk evaluasi & tombol intip) | `I want go to Manchester next year` |
| `correction` | `text` | Koreksi kalimat/pengucapan dari AI | `Lebih tepat: "I want to go to Manchester next year."` |
| `indonesianhint` | `text` | Penjelasan singkat b. Indonesia jika diperlukan | `Jangan lupa kata "to" di antara want dan go.` |
| `createdat` | `timestamptz` | Waktu giliran bicara | `2026-12-25 21:51:00+07` |

#### Tabel 5: `vocabularies` (Buku Kosakata & Koreksi Pengucapan Otomatis)
| Nama Kolom | Tipe Data | Keterangan | Contoh Isi Data |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` (PK) | ID unik kosakata | `990e8400-...` |
| `profileid` | `uuid` (FK) | Relasi ke `profiles.id` | `550e8400-...` |
| `code` | `text` (Unique) | Kode kosakata sekuensial | `VOC-202612-001` |
| `word` | `text` | Kata atau frasa bahasa Inggris | `Queue` |
| `phonetic` | `text` | Panduan pengucapan sederhana | `/kjuː/ (dibaca: kyuu)` |
| `meaning` | `text` | Arti dalam bahasa Indonesia | `Antrean / mengantre` |
| `example` | `text` | Contoh kalimat praktis | `Let's join the queue at the station.` |
| `mistakenote` | `text` | Catatan kesalahan pengucapan pengguna | `Sebelumnya terbaca 'kwe-we'` |
| `mastered` | `boolean` | Status sudah dikuasai (`true`/`false`) | `false` |
| `createdat` | `timestamptz` | Waktu dicatat AI | `2026-12-25 21:52:00+07` |

---

### 6. Aturan Validasi & Logika Khusus
1. **Penomoran Kode Unik Otomatis & Sekuensial:**
   - Setiap entitas baru (`profiles`, `missions`, `sessions`, `vocabularies`) dibuatkan kode otomatis di backend dengan format `PREFIX-YYYYMM-XXX` (`OTW-202612-001`, `MIS-202612-001`, `SES-202612-001`, `VOC-202612-001`).
   - Dihitung dari nilai urut tertinggi (`MAX + 1`) pada periode bulan berjalan di Supabase, bukan jumlah baris, agar bebas duplikasi jika ada item yang dihapus.
2. **Search, Filter & Pagination Murni di Backend:**
   - Daftar kosakata, daftar misi, dan riwayat sesi di halaman terkait wajib menggunakan parameter `search`, `filter`, `limit`, dan `offset` yang dieksekusi langsung di query Supabase pada API Route backend.
3. **Client-Side Caching, Invalidasi Otomatis & Optimistic UI:**
   - Perpindahan antar menu (Dashboard, Ruang Suara, Peta Misi, Buku Kosakata) merender data dari *in-memory cache* browser secara instan (0 detik), namun otomatis melakukan invalidasi cache dan pembaruan *Optimistic UI* setiap kali sesi suara selesai atau status kosakata diubah. Tersedia tombol kecil **"Sinkronkan Data"** untuk *force refresh*.
4. **Anti-Freeze UI & Penanganan Error Mikrofon:**
   - Semua tombol kirim/rekam/simpan memiliki status *loading*, penangan gagal (`.catch()`), dan pengembalian tombol ke kondisi aktif jika koneksi atau API gagal.
   - Tidak menggunakan `alert()`/`confirm()` bawaan browser; semua notifikasi dan konfirmasi memakai Modal & Toast kustom.
   - Form/event wajib memakai `event.preventDefault()` dan memvalidasi ukuran/durasi audio sebelum dikirim ke server.
5. **Keamanan & Sanitasi:**
   - Tidak ada kredensial sensitif di kode klien, seluruh input teks/query disanitasi, dan tidak ada data dummy *hardcoded* di frontend.

---

### 7. Rencana Antarmuka (Desain Anti-AI Clean & Modern)
- **Identitas Visual:**
  - Palet warna **Deep Navy (`#0F172A`)**, **Slate (`#334155`, `#F8FAFC`)**, aksen **Emerald Lembut (`#10B981`)** untuk indikator progres/benar, dan **Amber (`#F59E0B`)** untuk koreksi pengucapan.
  - Ikonografi 100% menggunakan **SVG vektor garis minimalis** (tanpa emoji bertebaran).
  - Tipografi tegas dan bersih dengan hierarki jelas, spasi lapang, serta kartu bersudut halus (*soft shadow*).
- **Navigasi Mobile-Friendly & Responsif:**
  - **Mobile:** Bilah navigasi bawah ringkas untuk menu utama (`Beranda`, `Bicara`, `Misi`, `Kosakata`) + tombol menu **"Lainnya"** di kanan atas untuk pengaturan/riwayat.
  - **Desktop:** Sidebar kiri ramping dan area kerja lega di kanan.
- **Halaman & Komponen Utama:**
  1. **Beranda (Dashboard Kemampuan):**
     - Kartu Grid 2–3 kolom (bukan tumpukan vertikal 1 kolom) menampilkan: Level Terkini (`A0`–`C1`), Skor Speaking/Listening, Target Misi Hari Ini, dan Streak Belajar.
     - Tombol utama menonjol **"Mulai Tes Suara Awal"** (jika belum tes) atau **"Lanjut Latihan Suara"** (jika sudah berjalan).
     - Kartu *"Catatan AI Mentor"* yang menjelaskan secara jujur bagian mana yang sudah dipahami dan bagian mana yang masih perlu diperbaiki.
  2. **Ruang Suara AI (Voice Studio — Layar Utama Belajar):**
     - Lingkaran Visualizer Suara dinamis (merespons saat AI berbicara dan saat mikrofon pengguna aktif).
     - Indikator status jelas: *AI Sedang Bicara*, *Giliran Anda Bicara*, *AI Sedang Mengevaluasi*.
     - Tombol Mikrofon besar ramah jempol (`Tap to Speak` / `Tap to Stop`).
     - Panel **"Intip Teks & Koreksi"** yang terlipat (opsional dibuka jika perlu), plus tombol ulangi suara AI (*Replay Audio*).
  3. **Peta Misi Belajar (Adaptive Roadmap):**
     - Daftar jalur belajar yang disusun AI (mulai dari fondasi nol hingga simulasi situasi nyata menuju Manchester), lengkap dengan alasan AI merekomendasikan tiap misi.
  4. **Buku Kosakata & Koreksi (Vocabulary Vault):**
     - Tabel/kartu responsif anti-teks kepotong (*fluid typography* & multi-line wrap rapi) berisi kata, cara baca fonetik, arti, catatan koreksi suara, tombol putar audio pengucapan, dan tombol tandai **"Sudah Hafal"**.
     - Dilengkapi pencarian backend, filter status, dan paginasi.
  5. **Riwayat Sesi & Pengaturan Perangkat:**
     - Daftar riwayat latihan suara yang pernah dilakukan, pilihan kecepatan suara AI (`Lambat` / `Normal`), serta tombol *Refresh Data* dan *Reset Tes Awal* (dengan modal konfirmasi aman).

---

### 8. Kriteria Pengujian (Checklist Uji Pengguna)
- [ ] Saat pertama kali membuka web tanpa login, profil pribadi otomatis terbuat di Supabase (`profiles`) dan muncul ajakan **Tes Suara Awal**.
- [ ] Pengguna dapat menekan tombol mikrofon, berbicara dengan suara (bahkan campur Indonesia-Inggris), dan AI membalas menggunakan suara serta memahami konteks jawaban.
- [ ] Setelah Tes Suara Awal selesai, Dashboard menampilkan Level (`A0`–`C1`), diagnosis pemahaman AI, dan daftar Misi Belajar Adaptif tersimpan di `missions`.
- [ ] Saat latihan suara harian dan terjadi kesalahan ucap/kalimat, AI mengoreksi lewat suara dan otomatis menambahkan kata/koreksi ke **Buku Kosakata** (`vocabularies`).
- [ ] Pencarian, filter, dan pindah halaman di **Buku Kosakata** berjalan murni ke backend tanpa lag, dan perpindahan antar menu terasa instan karena *in-memory cache*.
- [ ] Tampilan rapi, tidak ada teks terpotong di layar HP maupun Laptop, tombol tidak pernah macet saat error, dan siap di-push ke GitHub lalu di-deploy ke Vercel.

---

## ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

### Status Arsitektur & Lingkungan Aktif
- **Fase Saat Ini:** Implementasi Kode Selesai (Next.js App Router + TypeScript + Tailwind CSS v3).
- **Stack Aktif:** Next.js `14.2.21` (`src/app`), REST integration ke Gemini AI (`gemini-2.5-flash` untuk evaluasi audio & `gemini-2.5-flash-preview-tts` untuk suara AI dengan fallback Web Speech `en-GB`/`id-ID`), `@supabase/supabase-js` server-side client (`src/lib/supabase.ts`), siap GitHub & Vercel.
- **Target Perangkat:** Responsif Mobile & Desktop dengan desain Anti-AI Clean & Modern (Deep Navy / Slate, ikon SVG inline).
- **Catatan Lingkungan Lokal:** Runtime Node.js/npm & Git belum terpasang di perangkat macOS ini, sehingga `npm install` / `npm run build` dijalankan di Vercel saat deploy atau setelah Node.js dipasang di perangkat.

### Skema Kolom Database Terkini yang Sedang Berjalan
- Skema resmi berada di `supabase/schema.sql` (idempoten `CREATE TABLE IF NOT EXISTS`, seluruh nama tabel bebas karakter `_`):
  - `profiles`: `id`, `code` (`OTW-YYYYMM-XXX`), `profilekey`, `name`, `level`, `assessmentdone`, `vocabscore`, `pronunciationscore`, `listeningscore`, `fluencyscore`, `focusnote`, `streakdays`, `lastactivedate`, `updatedat`, `createdat`
  - `missions`: `id`, `profileid`, `code` (`MIS-YYYYMM-XXX`), `title`, `topic`, `targetlevel`, `aireason`, `status`, `progresspct`, `createdat`
  - `sessions`: `id`, `profileid`, `missionid`, `code` (`SES-YYYYMM-XXX`), `mode`, `summary`, `scoreearned`, `turncount`, `createdat`
  - `messages`: `id`, `sessionid`, `speaker`, `transcript`, `correction`, `indonesianhint`, `createdat`
  - `vocabularies`: `id`, `profileid`, `code` (`VOC-YYYYMM-XXX`), `word`, `phonetic`, `meaning`, `example`, `mistakenote`, `mastered`, `createdat`

### Logika Bisnis & Formula Hitung yang Berlaku Saat Ini
- **Penentuan Level & Jalur Belajar:** Ditentukan oleh Gemini Multimodal Audio pada `/api/voice/turn` (`mode=assessment` menghasilkan `assessedLevel`, `focusNoteUpdate`, dan 3 `newMissions`; `mode=coaching` & `mode=manchester` memperbarui skor 0–100, streak harian Asia/Jakarta, progres misi, serta mencatat kosakata baru & koreksi pengucapan).
- **Format Kode Otomatis:** `PREFIX-YYYYMM-XXX` (`OTW`, `MIS`, `SES`, `VOC`) dihitung via `MAX + 1` per periode bulan di `src/lib/id-generator.ts`.
- **Search, Filter, Pagination & Caching:** Backend query (`limit`/`offset`/`search`/`status`) pada `/api/missions`, `/api/vocabularies`, `/api/sessions` dipadukan dengan `src/lib/client-cache.ts` + Optimistic UI + invalidasi cache otomatis saat mutasi.

### Log Pembaruan Resmi
- **2026-12-25:** Inisialisasi proyek **OTW TO MANCHESTER** via `/zettbot`, penyusunan `prd.md`, dan implementasi penuh codebase Next.js, API Routes Gemini Voice, skema Supabase (`supabase/schema.sql`), serta antarmuka responsif Anti-AI.
