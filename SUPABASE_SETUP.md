# Setup Supabase — Referensi Markaz ARLIC TEMBORO

Fitur Referensi memakai dua sumber PDF dari satu formulir Edit/Admin Center:

1. **Upload langsung**: PDF dan foto sampul diunggah dari perangkat ke Supabase Storage; metadata disimpan ke tabel `teaching_references`.
2. **Google Drive**: tempel URL/ID file Drive; ID disimpan ke tabel yang sama dan dokumen dibuka melalui preview Google Drive.

Keduanya tampil pada daftar referensi publik yang sama.

## 1. Jalankan SQL

1. Buka proyek Supabase yang digunakan aplikasi.
2. Buka **SQL Editor** → **New query**.
3. Buka file `supabase/library_setup.sql` pada paket aplikasi.
4. Salin seluruh isi SQL, tempel ke SQL Editor, lalu tekan **Run**.
5. Pastikan query selesai tanpa error.

Skrip ini membuat/menambah tabel dan kolom yang diperlukan, Storage buckets, RLS, serta kebijakan akses. Pada tabel khusus perpustakaan, skrip mengganti policy lama agar hanya email Superadmin yang ditentukan dapat menulis data.

## 2. Buat akun Superadmin

1. Buka **Authentication → Settings / Sign In** di Supabase.
2. Matikan **Allow new users to sign up** agar orang lain tidak dapat mendaftarkan alamat email Superadmin lebih dahulu. Pastikan verifikasi email tetap aktif.
3. Buka **Authentication → Users**, lalu invite/tambahkan akun **TEMBOROARLIC@GMAIL.COM**.
4. Selesaikan verifikasi email dan tetapkan password melalui proses Supabase Auth.
5. Jangan membuat akun pengelola lain. Database hanya mengizinkan email tersebut untuk operasi pengelolaan.

## 3. Hubungkan aplikasi ke Supabase

Buka `assets/js/config.js`, lalu isi:

```js
window.MARKAZ_LIBRARY_CONFIG = {
  supabaseUrl: "https://PROJECT-REF.supabase.co",
  supabaseAnonKey: "SUPABASE_ANON_PUBLIC_KEY",
  adminEmail: "temboroarlic@gmail.com",
  maxFileSizeMB: 20,
  maxCoverSizeMB: 5
};
```

Gunakan **Project URL** dan **anon/public key** dari Supabase Project Settings → API. Jangan memasukkan `service_role` key ke file JavaScript atau HTML.

## 4. Cara mengelola referensi

1. Buka aplikasi → Referensi → Superadmin.
2. Login dengan akun `TEMBOROARLIC@GMAIL.COM`.
3. Di Admin Center, gunakan formulir yang sama untuk menambah atau mengedit referensi.
4. Isi judul, kategori, dan data lainnya.
5. Unggah foto sampul (JPG/PNG/WEBP) jika diperlukan.
6. Pilih sumber PDF:
   - **Upload langsung**: pilih file PDF dari komputer/HP.
   - **Google Drive**: tempel link atau ID file Drive. Atur file di Drive menjadi **Siapa saja yang memiliki link** dengan akses Viewer.
7. Centang Publikasikan jika referensi siap dilihat pengguna, lalu simpan.

## 5. Hak akses

- Pengunjung: dapat membaca referensi yang berstatus `published`.
- Superadmin: hanya `TEMBOROARLIC@GMAIL.COM`, diverifikasi melalui Supabase Auth dan fungsi database `is_superadmin()`.
- PDF upload langsung berada di bucket privat. Hanya file yang terpublikasi yang dapat dibaca publik; operasi upload/ubah/hapus dibatasi untuk Superadmin.
- Foto sampul berada di bucket publik agar dapat tampil pada kartu referensi; operasi upload/ubah/hapus tetap dibatasi untuk Superadmin.

## 6. Catatan

- File yang menggunakan Google Drive tetap disimpan di Drive; aplikasi hanya menyimpan ID/link Drive dan metadata referensi di database.
- File yang diunggah langsung disimpan di Supabase Storage, sedangkan nama, kategori, lokasi file, ukuran, status, dan metadata lain disimpan di database.
- Jika aplikasi di-host di GitHub Pages, unggah perubahan `assets/js/library.js`, `assets/js/config.js`, `assets/css/library.css`, `sw.js`, dan file SQL/setup yang baru.
