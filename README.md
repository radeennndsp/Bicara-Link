# 🤟 BicaraLink — Suara untuk Semua Orang

BicaraLink adalah platform aksesibilitas cerdas yang dirancang untuk menjembatani kesenjangan komunikasi bagi komunitas tuna rungu dan gangguan pendengaran di Indonesia. Menggunakan kekuatan AI (Gemini 2.5 Pro), BicaraLink menerjemahkan bahasa isyarat (BISINDO/SIBI) menjadi teks dan suara secara real-time.

![BicaraLink Banner](https://raw.githubusercontent.com/laravel/art/master/logo-lockup/5%20SVG/2%20CMYK/1%20Full%20Color/laravel-logolockup-cmyk-red.svg) <!-- Ganti dengan banner proyek jika ada -->

## ✨ Fitur Utama

- **Real-time Sign Interpretation**: Mengonversi gerakan tangan dari feed kamera langsung menjadi teks menggunakan Gemini 2.5 Pro.
- **Text-to-Speech (TTS)**: Mengubah teks hasil terjemahan menjadi suara alami (Bahasa Indonesia) menggunakan Google Cloud TTS.
- **Impact Dashboard**: Visualisasi data penggunaan dan dampak platform secara real-time yang terhubung dengan BigQuery.
- **Privacy-First**: Pemrosesan frame video dilakukan secara efisien dengan kebijakan penghapusan data otomatis.
- **Modern UI/UX**: Antarmuka berbasis web yang responsif dengan estetika premium menggunakan React dan Tailwind CSS.

## 🚀 Tech Stack

### Frontend
- **Framework**: React 18
- **Styling**: Tailwind CSS 4
- **Animations**: Framer Motion
- **Charts**: Recharts
- **Build Tool**: Vite

### Backend (Web & Orchestration)
- **Framework**: Laravel 13
- **Language**: PHP 8.3
- **Database Proxy**: BigQuery (Server-side)

### Backend (AI & Microservices)
- **Framework**: Flask (Python)
- **AI Engine**: Google Gemini 2.5 Pro
- **Speech Engine**: Google Cloud Text-to-Speech
- **Data Warehouse**: Google BigQuery

---

## 🛠️ Instalasi & Setup

### Prasyarat
- PHP >= 8.3 & Composer
- Node.js & npm
- Python 3.10+
- Google Cloud SDK (gcloud CLI)
- Akun Google Cloud dengan Billing aktif

### 1. Kloning Repositori
```bash
git clone https://github.com/radeennndsp/BicaraLink.git
cd BicaraLink
```

### 2. Setup Laravel (Frontend & Web API)
```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
php artisan migrate
```

### 3. Setup Flask (AI Microservice)
```bash
cd flask-api
python -m venv venv
source venv/bin/activate  # atau venv\Scripts\activate di Windows
pip install -r requirements.txt
cp .env.example .env
```

### 4. Konfigurasi Google Cloud
Jalankan skrip setup otomatis untuk mengonfigurasi API, BigQuery, dan Service Account:
```bash
chmod +x setup.sh
./setup.sh
```
*Pastikan Anda sudah login dengan `gcloud auth login` dan mengatur project ID di terminal.*

---

## 🏃 Cara Menjalankan

### Development Mode
Gunakan perintah `concurrently` yang sudah disediakan di Laravel untuk menjalankan semua layanan sekaligus:
```bash
composer run dev
```
Ini akan menjalankan:
- Laravel Server (Port 8000)
- Vite Dev Server
- Queue Worker
- Pail Logs

Untuk menjalankan Flask API secara lokal:
```bash
cd flask-api
python app.py
```

---

## ☁️ Deployment

Proyek ini dirancang untuk dideploy ke **Google Cloud Run**.
1. Flask API dihosting sebagai container di Cloud Run.
2. Laravel App dihosting di Cloud Run atau App Engine.
3. Gunakan `setup.sh` untuk otomatisasi deployment awal.

---

## 👥 Developer
- **BicaraLink Team**

## 📄 Lisensi
Proyek ini dilisensikan di bawah [MIT License](LICENSE).

---
<p align="center">Dibuat dengan ❤️ untuk inklusivitas yang lebih baik.</p>
