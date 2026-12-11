# Sistem Pengelolaan PKL — SMK Negeri 2 Gorontalo

Aplikasi web pengelolaan Praktik Kerja Lapangan (PKL) SMK Negeri 2 Gorontalo yang terhubung secara realtime ke Google Spreadsheet melalui Google Apps Script Web App.

## Cara Deploy ke GitHub Pages

1. **Push seluruh kode** proyek ini ke repository GitHub Anda (branch `main` atau `master`).
2. Di halaman repository GitHub, buka menu **Settings → Pages**.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Workflow `.github/workflows/deploy.yml` akan berjalan otomatis setiap kali Anda melakukan `git push` (atau bisa dijalankan manual lewat tab **Actions → Deploy ke GitHub Pages → Run workflow**).
5. Setelah selesai, tautan web publik Anda (`https://<username>.github.io/<nama-repo>/`) akan tampil di halaman **Settings → Pages** dan langsung terhubung otomatis ke Google Spreadsheet sekolah.

## Pengembangan Lokal

```bash
npm install
npm run dev
```

Untuk memeriksa build produksi secara lokal:

```bash
npm run build
npm run preview
```
