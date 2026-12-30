# Photo Sorter 1.0.0

Rilis stabil pertama Photo Sorter: aplikasi Windows untuk menyortir foto ke 4 folder tujuan dengan cepat.

## Yang baru

- **Sortir satu tekan**: tampilkan foto, tekan `1`–`4`, foto pindah ke folder tujuan dan otomatis lanjut.
- **Undo** (`Ctrl+Z`), **lewati** (`Space`/`→`), **kembali** (`←`).
- **Tampilan grid** (`G`) dan **panel info EXIF** (`I`), lengkap dengan tombol "Buka di Explorer".
- **Zoom** di viewer; pratinjau ringan dipakai saat normal, resolusi penuh saat diperbesar.
- **Deteksi duplikat** berbasis thumbnail — duplikat persis dan kemiripan ditandai badge.
- **Thumbnail cache** cepat (~256px strip, ~512px grid, ~2560px preview) dengan batas ~1,5 GB dan tombol bersihkan di Pengaturan.
- Folder tujuan 1–4 bisa diganti nama dan lokasinya, atau dibuat otomatis di dalam folder sumber.
- Format: JPG, JPEG, PNG, WebP, GIF, BMP, AVIF.

## Unduhan

| File | Keterangan |
| --- | --- |
| `PhotoSorter-Setup-1.0.0.exe` | Installer (pilih folder instalasi, shortcut Desktop) |
| `PhotoSorter-Portable-1.0.0.exe` | Portable, tanpa instalasi |

## Catatan

- **Belum ditandatangani (unsigned)**: SmartScreen mungkin menampilkan "Windows protected your PC" — pilih **More info → Run anyway**.
- Windows 10/11 x64. Belum ada dukungan macOS/Linux.
- Versi portable tetap menyimpan konfigurasi dan cache di `%APPDATA%\photo-sorter`.
- HEIC belum didukung.
- Lisensi: MIT.
