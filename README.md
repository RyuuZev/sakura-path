# Photo Sorter

Aplikasi desktop Windows untuk menyortir foto dengan cepat ke 4 folder tujuan yang bisa diatur sendiri. Foto saat ini ditampilkan besar, dan cukup tekan `1`–`4` untuk memindahkannya. Ada undo, lewati, zoom, tampilan grid, deteksi duplikat, dan info EXIF.

> **English summary:** Photo Sorter is a Windows desktop app (Electron + React + TypeScript) that helps you triage photos into four customizable destination folders using single-key shortcuts (`1`–`4`), with undo, skip, zoom, grid view, duplicate detection, EXIF info, and a thumbnail cache. Installers (NSIS setup + portable exe) are published under Releases. UI text is Indonesian. Windows 10/11 x64 only.

![Tampilan utama Photo Sorter](docs/screenshot-viewer.png)

![Tampilan grid](docs/screenshot-grid.png)

_Screenshot memakai folder demo sintetis (bukan foto asli)._

## Fitur

- **Sortir cepat ke 4 folder tujuan** — tombol `1`–`4` atau drag foto dari viewer ke folder di sidebar. Nama dan lokasi tiap folder bisa diubah dari dialog Pengaturan.
- **Undo** — `Ctrl+Z` membatalkan pemindahan terakhir; tombol Undo di header juga tersedia.
- **Lewati foto** — `Space`/`ArrowRight` menandai foto dilewati tanpa memindahkannya; `ArrowLeft` go back ke foto sebelumnya.
- **Zoom** — viewer memakai pratinjau ringan; zoom di atas 1× beralih ke resolusi penuh. Kontrol zoom ada di toolbar viewer.
- **Tampilan grid** — `G` untuk melihat semua foto sekaligus, lengkap dengan badge duplikat dan folder tujuan.
- **Panel info (EXIF)** — `I` untuk membuka/menutup panel info: nama file, ukuran, dimensi, tanggal, kamera, lensa, dan tombol "Buka di Explorer".
- **Deteksi duplikat** — membandingkan thumbnail (hash persis + kemiripan) dan menandai foto duplikat dengan badge; bisa dimatikan di Pengaturan.
- **Folder 1–4 otomatis di dalam folder sumber** — tombol di Pengaturan untuk membuat folder tujuan di dalam folder sumber.
- **Thumbnail cache** — thumbnail strip/grid/preview dibuat di main process, disimpan di cache dengan batas ~1,5 GB, dan bisa dikosongkan dari Pengaturan.
- **Pintasan keyboard:**

  | Tombol | Aksi |
  | --- | --- |
  | `1` `2` `3` `4` | Pindahkan foto ke folder tujuan 1–4 |
  | `Space` / `→` | Lewati foto |
  | `←` | Kembali ke foto sebelumnya |
  | `Ctrl+Z` | Undo pemindahan terakhir |
  | `G` | Toggle tampilan grid |
  | `I` | Toggle panel info |
  | `Esc` | Tutup dialog Pengaturan |

- **Format yang didukung:** JPG, JPEG, PNG, WebP, GIF, BMP, AVIF. HEIC belum didukung.

## Unduhan

Ambil installer dari halaman **Releases** repositori ini:

- `PhotoSorter-Setup-1.0.0.exe` — installer NSIS (pilih folder instalasi, bikin shortcut Desktop).
- `PhotoSorter-Portable-1.0.0.exe` — versi portable, isi aplikasi sama, tidak perlu instal.

Keduanya **belum ditandatangani (unsigned)**. Windows SmartScreen kemungkinan menampilkan peringatan "Windows protected your PC" saat pertama kali dijalankan — pilih **More info → Run anyway**.

Catatan: versi portable tetap menyimpan konfigurasi, cache thumbnail, dan ukuran jendela di `%APPDATA%\photo-sorter` (lokasi `userData` bawaan Electron).

**Kebutuhan sistem:** Windows 10/11 64-bit. Belum ada dukungan macOS/Linux.

## Cara pakai

1. Jalankan aplikasi, lalu pilih **folder sumber** lewat tombol sumber di header.
2. Buka **Pengaturan** (ikon gerigi) untuk mengatur nama dan lokasi folder tujuan 1–4. Bisa juga pakai tombol buat folder 1–4 di dalam folder sumber.
3. Tekan `1`–`4` untuk memindahkan foto yang sedang tampil. Foto otomatis lanjut ke berikutnya.
4. Salah tekan? `Ctrl+Z` untuk undo. Foto dilewati? `Space`/`→`. Mau lihat semuanya? `G`.
5. Nama file bentrok di folder tujuan akan diberi akhiran ` (1)`, ` (2)`, dst. Folder tujuan yang sama dengan folder sumber ditolak.

## Pengembangan

Stack: Electron 33 + React 18 + TypeScript + Vite (`electron-vite`), dikemas dengan `electron-builder`. Butuh Node.js ≥ 20.

```powershell
npm install
npm run dev         # jalankan mode pengembangan
npm run typecheck   # cek tipe TypeScript
npm test            # unit test (node:test, tanpa GUI)
npm run build       # build main/preload/renderer ke out/
npm run package     # build installer NSIS + portable ke release/
npm run package:dir # build unpacked saja ke release/win-unpacked
```

Jika electron-builder gagal mengunduh/mengekstrak `winCodeSign` di Windows (biasanya karena tidak punya privilege symlink dan Developer Mode mati), jalankan dulu:

```powershell
npm run fix:binaries
```

Skrip ini (`scripts/prepare-win-binaries.mjs`) mengunduh arsip `winCodeSign-2.6.0`, mengekstraknya tanpa peduli symlink macOS yang gagal, dan menaruhnya di cache electron-builder (`%LOCALAPPDATA%\electron-builder\Cache\winCodeSign\winCodeSign-2.6.0`). Script `npm run package` sudah memanggilnya otomatis.

### Struktur proyek

```
src/
  main/       proses utama Electron: jendela, protokol photo:// & thumb://, IPC, scan/pindah file, EXIF, dimensi, thumbnail
  preload/    jembatan IPC ke renderer
  renderer/   UI React: App, Viewer, Grid, Filmstrip, Sidebar, Header, InfoPanel, SettingsDialog
  shared/     tipe dan helper bersama (size bucket, URL builder, ekstensi gambar)
scripts/      prepare-win-binaries.mjs
tests/        unit test node:test untuk files, dimensions, thumbnails
docs/         screenshot dan release notes
build/        ikon aplikasi
```

Cara kerja thumbnail: main process membuat thumbnail lewat `nativeImage.createThumbnailFromPath` (bucket `strip` 256px, `grid` 512px) dengan fallback `createFromPath().resize()`, sedangkan bucket `preview` (2560px) untuk viewer. Cache disimpan sebagai `sha1(path|mtime|size)` di `<userData>\thumbs` dan disajikan lewat scheme `thumb://img/<bucket>/<base64url(path)>` dengan header cache immutable.

### Batasan saat ini

- Windows-only (x64).
- Installer belum ditandatangani.
- HEIC belum didukung.
- Deteksi duplikat memakai thumbnail (bukan file asli), jadi kemiripan bersifat perkiraan.

## Lisensi

[MIT](LICENSE) © 2026 Pasya
