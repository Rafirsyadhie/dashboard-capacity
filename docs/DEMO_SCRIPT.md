# Skrip Demo & Testing — PAC-MAN Monitoring (EOS + Patching)

Panduan langkah demi langkah untuk mendemokan aplikasi ke atasan, sekaligus checklist testing. Setiap langkah berisi **apa yang diklik**, **apa yang disampaikan**, dan **hasil yang harus terlihat**. Centang `[ ]` saat langkah berhasil.

Perkiraan durasi: **±25 menit** untuk alur utama (Bagian 1–9), **+10 menit** untuk bagian opsional (Bagian 10).

---

## 0. Persiapan (H-1 / 30 menit sebelum demo)

- [ ] Double-click **`start-eos.cmd`** di folder proyek. Biarkan jendelanya tetap terbuka. Browser terbuka di **http://localhost:4000**.
- [ ] Buat backup dulu, karena demo akan mengubah data: double-click **`backup-eos.cmd`** (file masuk ke `D:\eos-backups`). Catat nama filenya untuk restore setelah demo.
- [ ] Pastikan data demo (fiktif) masih ada: dashboard menampilkan angka, bukan "No EOS records yet".
- [ ] Siapkan password akun demo dari `server/.env` (`SEED_ADMIN_PASSWORD`, `SEED_CAPACITY_PASSWORD`, `SEED_VIEWER_PASSWORD`).
- [ ] Siapkan file contoh untuk demo import: `database/samples/EOS-OS-sample.xlsx` dan `database/samples/EOS-DB-sample.csv`.
- [ ] Buka **2 jendela browser**: jendela biasa (login admin) dan jendela **InPrivate/Incognito** (untuk login sebagai viewer di Bagian 8), supaya tidak perlu logout-login bolak-balik.
- [ ] Zoom browser 90–100%, tutup tab/notifikasi lain, mode layar penuh (F11).

| Akun | Role | Dipakai untuk |
|---|---|---|
| `admin` | Administrator | Alur utama, Settings, User Management |
| `cm.rina` | Capacity Management | (opsional) menunjukkan role operasional tanpa Settings/Users |
| `viewer.ops` | Viewer · EOS | Menunjukkan akses read-only EOS + Inventory |
| `viewer.patch` | Viewer · Patching | Menunjukkan akses read-only Patching saja |
| `cm.bayu` | Capacity Management | Demo login lockout (opsional, Bagian 10) |

> **Penting disampaikan di awal:** semua data di aplikasi saat ini adalah **data dummy/fiktif**. Data asli belum diimpor.

---

## 1. Pembukaan (1 menit)

**Yang disampaikan:**
> "Aplikasi ini menggantikan monitoring EOS dan Patching yang sebelumnya tersebar di beberapa file Excel. Semua data ada di satu tempat, tercatat siapa mengubah apa, dan bisa menjawab lima pertanyaan: aset mana yang mendekati atau sudah EOS, mana yang perlu perhatian segera, apa yang harus dilakukan dan kapan mulai, apa risikonya kalau dibiarkan, dan sejauh mana progres mitigasinya."

---

## 2. Login & keamanan (1 menit)

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 2.1 | Buka http://localhost:4000, login `admin` dengan password **salah** | [ ] Muncul pesan gagal login, tidak masuk |
| 2.2 | Login `admin` dengan password benar | [ ] Masuk ke **EOS Dashboard** |

**Yang disampaikan:** password disimpan ter-hash, ada CSRF protection, akun terkunci otomatis setelah 5x gagal login, dan setiap login tercatat di Audit Log.

---

## 3. EOS Dashboard (3 menit)

Menu: **EOS Dashboard**

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 3.1 | Tunjukkan kartu KPI di atas | [ ] Angka total, breakdown OS / DB / HW terlihat |
| 3.2 | Scroll ke grafik EOS per tahun, kuartal, criticality, aplikasi, support group | [ ] Semua grafik terisi |
| 3.3 | Tunjukkan **heatmap bulan × kategori** (24 bulan ke depan) lalu klik salah satu sel | [ ] Pindah ke halaman EOS dengan record yang sesuai bulan & kategori tersebut |
| 3.4 | Kembali ke dashboard, tunjukkan **Mitigation progress** (Completed / On track / Requires attention / Overdue), klik angka salah satu kategori | [ ] Halaman EOS terbuka langsung di tab yang sesuai |
| 3.5 | Pakai filter di dashboard (misal satu kategori atau aplikasi) | [ ] Semua angka & grafik ikut berubah |

**Yang disampaikan:** semua angka langsung dari database, bukan input manual. Horizon laporan EOS 24 bulan sesuai yang diterima tim.

---

## 4. Halaman EOS Operating System (5 menit)

Menu: **Monitoring → EOS Operating System**

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 4.1 | Tunjukkan grafik ringkasan di atas tabel (status follow-up, priority, EOS per tahun), klik salah satu batang | [ ] Tabel tersaring sesuai batang yang diklik |
| 4.2 | Klik tab **All records → Overdue → Requires attention → On track → Due in 30 days → Completed** | [ ] Jumlah di tiap tab sesuai isi tabel; angka Overdue berwarna merah |
| 4.3 | Ketik nama server/aplikasi di kotak pencarian | [ ] Tabel tersaring |
| 4.4 | Pakai multi-filter (misal Support group + Criticality) | [ ] Tabel tersaring; URL ikut berubah (bisa dibagikan) |
| 4.5 | Refresh halaman (F5) | [ ] Filter tetap tersimpan |
| 4.6 | Ganti tampilan tabel **Compact → Sheet** | [ ] Sheet menampilkan semua kolom persis seperti di Excel tim, urutannya sama |
| 4.7 | Kembali ke **Compact**, urutkan berdasarkan kolom Priority | [ ] Urutan berubah |

**Yang disampaikan:** tampilan Compact untuk kerja harian; tampilan Sheet untuk yang terbiasa dengan format Excel. Status **Overdue tidak pernah diisi manual**, selalu dihitung dari target date.

---

## 5. Detail record + Update follow-up (4 menit)

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 5.1 | Dari tab **Requires attention**, klik salah satu record | [ ] Halaman detail terbuka |
| 5.2 | Tunjukkan bagian **General information, EOS information, Recommended mitigation, Action timeline** | [ ] Ada rekomendasi + kapan harus mulai dan selesai |
| 5.3 | Tunjukkan skor priority beserta **alasan tiap poinnya** | [ ] Setiap poin skor ada penjelasan tertulis |
| 5.4 | Tunjukkan **Risk assessment if no action is taken** | [ ] Risiko umum kategori terpisah dari fakta aset |
| 5.5 | Klik **Update**, isi status (misal In progress), target date, PIC, progress %, remarks → simpan | [ ] Muncul notifikasi sukses; data di halaman berubah |
| 5.6 | Scroll ke **Monitoring history** | [ ] Perubahan barusan tercatat (nilai lama → nilai baru, siapa, kapan) |
| 5.7 | Tambahkan catatan di **Remarks and notes** | [ ] Catatan tersimpan bersama priority & status saat catatan ditulis |
| 5.8 | Buka bagian **Original source values** | [ ] Nilai asli dari Excel tetap tersimpan apa adanya |

**Yang disampaikan:** rekomendasi berbasis aturan yang jelas (bukan AI/tebakan), dan aplikasi tidak pernah mengasumsikan "upgrade" secara default.

---

## 6. Report, Export & Import (4 menit)

Kembali ke **EOS Operating System**.

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 6.1 | Pasang satu filter, lalu klik **Report** → pilih **PDF** | [ ] PDF terunduh berisi ringkasan, grafik, dan hanya data sesuai filter |
| 6.2 | Klik **Report** lagi → pilih **Excel** | [ ] File Excel terunduh |
| 6.3 | Klik tombol **Export** | [ ] File Excel/CSV terunduh dengan format kolom seperti sheet tim |
| 6.4 | Klik **Import** → upload `database/samples/EOS-OS-sample.xlsx` → pilih sheet | [ ] Kolom terpetakan otomatis |
| 6.5 | Lanjut ke preview validasi | [ ] Terlihat jumlah baris baru / berubah / error sebelum disimpan |
| 6.6 | Commit import | [ ] Import selesai, hasil bisa diunduh |
| 6.7 | Klik **Import history** | [ ] Import barusan tercatat |

**Yang disampaikan:** import dicek dulu sebelum disimpan, dan disimpan secara transaksional (kalau gagal, tidak ada data setengah masuk). Kolom yang tidak dikenal tetap disimpan sebagai nilai asli.

> Kalau waktu terbatas, lewati 6.4–6.7 dan cukup tunjukkan dialog import sampai preview.

---

## 7. EOS Hardware, Inventory, Patching (5 menit)

### 7a. EOS Hardware + Model EOS reference

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 7.1 | Menu **EOS Hardware** → klik **Model EOS reference** | [ ] Daftar model hardware + tanggal EOS per model |
| 7.2 | Tunjukkan bagian **Models without reference** | [ ] Model yang belum punya tanggal EOS terlihat |

**Yang disampaikan:** EOS hardware ditentukan oleh model, jadi cukup isi sekali per model, semua record dengan model itu ikut.

### 7b. Inventory

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 7.3 | Menu **Inventory → Operating System**, lalu **DB**, lalu **Hardware** | [ ] Kolom sama persis dengan sheet inventori; kolom EOS dari aplikasi di paling kanan |
| 7.4 | Klik satu server | [ ] Detail server + record EOS terkait (dicocokkan lewat IP + hostname) |

### 7c. Patching

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 7.5 | Menu **Patching Dashboard** | [ ] KPI, heatmap bulan SLA due × priority (6 bulan), top vulnerabilities |
| 7.6 | Menu **Monitoring → Patching**, klik tab **Overdue**, **SLA overdue**, **Not started** | [ ] Tabel berubah sesuai tab |
| 7.7 | Tunjukkan kolom **SLA due** | [ ] SLA due = First Seen + 180 hari |
| 7.8 | Klik satu finding | [ ] Detail + daftar finding lain di IP yang sama |
| 7.9 | Klik **Update**, ubah status & progress → simpan | [ ] Tersimpan dan tercatat di history |

**Yang disampaikan:** Patching berdiri sendiri, tidak terhubung ke inventory atau EOS. Fase SLA dihitung dari First Seen: Planned (< 3 bulan) → Upcoming (mulai 3 bulan) → Urgent (mulai 5 bulan) → SLA overdue.

---

## 8. Hak akses per role (3 menit)

Gunakan jendela **InPrivate/Incognito**.

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 8.1 | Login `viewer.ops` (Viewer · EOS) | [ ] Hanya ada menu EOS, Inventory, Recommendations. **Tidak ada** Patching, Settings, User Management, Audit Log |
| 8.2 | Buka salah satu record EOS | [ ] **Tidak ada** tombol Update, Import, New record |
| 8.3 | Logout, login `viewer.patch` (Viewer · Patching) | [ ] Langsung masuk ke Patching Dashboard; hanya menu Patching |
| 8.4 | Ketik manual URL `http://localhost:4000/monitoring/os` | [ ] Muncul "You do not have access to this page" |

**Yang disampaikan:** tim lain hanya melihat area masing-masing dan tidak bisa mengubah data. Pembatasan juga dicek di server, bukan hanya disembunyikan di tampilan.

---

## 9. Admin: Settings, User Management, Audit Log (3 menit)

Kembali ke jendela **admin**.

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 9.1 | Menu **Settings → Recommendations** | [ ] Window fase, lead time, dan poin skor bisa diubah admin |
| 9.2 | Tunjukkan tab **Value mappings** dan **Column mappings** | [ ] Pemetaan nilai Excel (misal "2. Done" → Completed) bisa diatur |
| 9.3 | Tab **Viewer access** | [ ] Admin bisa mengizinkan/melarang viewer mengunduh report |
| 9.4 | Menu **User Management** | [ ] Daftar user + role; bisa tambah user, ganti role, nonaktifkan |
| 9.5 | Menu **Audit Log** | [ ] Semua aktivitas demo tadi tercatat: login gagal, update follow-up, import, catatan, dengan nilai lama dan baru |

**Yang disampaikan:** setiap perubahan aturan dicatat sebagai versi baru dan masuk audit log, jadi bisa ditelusuri.

---

## 10. Opsional (kalau ada waktu)

| # | Langkah | Hasil yang diharapkan |
|---|---|---|
| 10.1 | **Recommendations**: buka daftar rekomendasi EOS dan tab Patching | [ ] Daftar aset diurutkan berdasarkan skor priority |
| 10.2 | **Tambah record baru**: di EOS DB klik **New record**, isi form → simpan | [ ] Record muncul di tabel dengan priority otomatis |
| 10.3 | **Import CSV**: import `database/samples/EOS-DB-sample.csv` di EOS DB | [ ] CSV juga bisa diimpor |
| 10.4 | **Lockout**: di jendela InPrivate login `cm.bayu` dengan password salah 5x | [ ] Akun terkunci sementara |
| 10.5 | Di jendela admin, **User Management → Unlock** `cm.bayu` | [ ] Akun bisa login lagi |
| 10.6 | **Ganti password**: klik nama di kiri bawah → **Change password** | [ ] Password berhasil diganti (gunakan akun demo, jangan admin) |
| 10.7 | Login `cm.rina` (Capacity Management) | [ ] Bisa import & update, tapi **tidak ada** Settings dan User Management |

---

## 11. Pertanyaan yang mungkin muncul

| Pertanyaan | Jawaban singkat |
|---|---|
| Datanya dari mana? | Dari Excel tim yang diimpor lewat tombol Import. Data sekarang masih dummy; data asli diimpor setelah demo data dihapus (`npm run local:clear-data`). |
| Kalau Excel tim berubah format? | Kolom bisa dipetakan ulang di Settings → Column mappings; kolom tak dikenal tetap disimpan sebagai nilai asli. |
| Bagaimana menentukan priority? | Skor berbasis aturan (fase EOS, criticality, status, target date). Setiap poin ada alasannya di halaman detail, dan poinnya bisa diatur admin. |
| Lead time per kategori dari mana? | Saat ini nilai sementara yang bisa diubah di Settings, menunggu angka resmi dari tim (pertanyaan terbuka no. 8). |
| Siapa saja yang bisa akses? | 4 role: Administrator, Capacity Management, Viewer · EOS, Viewer · Patching. |
| Aman tidak? | Password ter-hash, session di server, CSRF, lockout, cek hak akses di setiap API, audit log lengkap. |
| Bisa diakses dari PC lain? | Saat ini berjalan lokal di laptop. Untuk dipakai bersama perlu server internal + HTTPS (panduan di `docs/DEPLOYMENT.md`). |
| Kalau data hilang? | Backup otomatis harian di `D:\eos-backups` (30 file terakhir), bisa di-restore. Disarankan disalin rutin ke media lain. |

---

## 12. Setelah demo

- [ ] Kalau ingin mengembalikan data seperti sebelum demo:
  ```powershell
  npm run local:stop
  npm run local:restore -- -File D:\eos-backups\<nama-file-backup-sebelum-demo>.sql
  npm run local:start
  ```
- [ ] Catat masukan atasan.
- [ ] Jalankan **`stop-eos.cmd`** setelah selesai.

## Troubleshooting cepat

| Masalah | Solusi |
|---|---|
| "Port 4000 is used by another program" | Tutup `npm run dev` atau aplikasi lain, atau jalankan `.\scripts\start.ps1 -Port 4100` |
| "MySQL did not start" | Cek akhir file `D:\mysql-server\mysqld.err` |
| Halaman kosong / error setelah ubah kode | `.\scripts\start.ps1 -Rebuild` |
| Akun terkunci saat demo | Login admin → User Management → **Unlock** |
