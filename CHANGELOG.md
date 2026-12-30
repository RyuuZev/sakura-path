# Changelog

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/), versi mengikuti [Semantic Versioning](https://semver.org/lang/id/).

## [1.0.0] - 2026-12-30

Rilis stabil pertama.

### Ditambahkan

- Sortir foto ke 4 folder tujuan yang bisa diberi nama dan lokasi sendiri.
- Pintasan keyboard `1`–`4`, `Space`/`→` untuk lewati, `←` untuk kembali, `Ctrl+Z` untuk undo, `G` untuk grid, `I` untuk panel info.
- Undo pemindahan terakhir dan penanganan nama file bentrok otomatis (`nama (1).jpg`, dst.).
- Tampilan grid dan filmstrip dengan badge duplikat serta penanda folder tujuan.
- Viewer dengan zoom; pratinjau ringan dipakai sampai zoom 1×, resolusi penuh saat diperbesar.
- Panel info EXIF: dimensi, tanggal, kamera, lensa, tombol "Buka di Explorer".
- Deteksi duplikat berbasis thumbnail (duplikat persis dan kemiripan), bisa dimatikan di Pengaturan.
- Pipeline thumbnail di main process (`strip` 256px, `grid` 512px, `preview` 2560px) dengan cache `sha1(path|mtime|size)`, batas cache ~1,5 GB, dan tombol bersihkan cache di Pengaturan.
- Pembacaan dimensi gambar langsung dari header (JPEG, PNG, GIF, BMP, WebP) tanpa decode penuh.
- Protokol `photo://` dan `thumb://` dengan header cache immutable dan CSP ketat.
- Tombol untuk membuat folder tujuan 1–4 di dalam folder sumber.
- Installer NSIS dan versi portable x64.
- Unit test (`npm test`) untuk scan/pindah file, validasi rename, hash, pembacaan dimensi, cache thumbnail, dan helper URL.

### Diketahui

- Windows 10/11 x64 saja.
- Installer belum ditandatangani; SmartScreen bisa menampilkan peringatan.
- HEIC belum didukung.
- Versi portable masih menyimpan data di `%APPDATA%\photo-sorter`.
