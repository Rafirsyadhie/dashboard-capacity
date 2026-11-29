# Skrip Demo & Testing — PAC-MAN Monitoring

## 0. Persiapan

- [ ] Jalankan `start-eos.cmd` → http://localhost:4000
- [ ] Backup dulu: `backup-eos.cmd` (catat nama file di `D:\eos-backups`)
- [ ] Dashboard menampilkan data demo (fiktif)
- [ ] Password akun demo: `SEED_*_PASSWORD` di `server/.env`
- [ ] File contoh import: `database/samples/EOS-OS-sample.xlsx`, `database/samples/EOS-DB-sample.csv`
- [ ] Jendela biasa (admin) + jendela InPrivate (viewer)

Akun: `admin` (Administrator) · `cm.rina` / `cm.bayu` (Capacity Management) · `viewer.ops` (Viewer · EOS) · `viewer.patch` (Viewer · Patching)

## 1. Login

- [ ] Login `admin` password salah → ditolak
- [ ] Login `admin` password benar → masuk EOS Dashboard

## 2. EOS Dashboard

- [ ] KPI total + breakdown OS / DB / HW
- [ ] Grafik per tahun, kuartal, criticality, aplikasi, support group
- [ ] Klik sel heatmap bulan × kategori → halaman EOS tersaring sesuai sel
- [ ] Klik angka di Mitigation progress → halaman EOS di tab yang sesuai
- [ ] Pasang filter → semua angka dan grafik ikut berubah

## 3. EOS Operating System

- [ ] Klik batang grafik ringkasan → tabel tersaring
- [ ] Tab All records / Overdue / Requires attention / On track / Due in 30 days / Completed → jumlah sesuai isi tabel
- [ ] Search server/aplikasi
- [ ] Multi-filter (Support group + Criticality) → URL ikut berubah
- [ ] F5 → filter tetap
- [ ] Toggle Compact ↔ Sheet → Sheet sama dengan kolom Excel tim
- [ ] Sort kolom Priority

## 4. Detail record + Update

- [ ] Buka record dari tab Requires attention
- [ ] General information, EOS information, Recommended mitigation, Action timeline
- [ ] Skor priority + alasan tiap poin
- [ ] Risk assessment if no action is taken
- [ ] Update: status, target date, PIC, progress %, remarks → simpan
- [ ] Monitoring history mencatat nilai lama → baru
- [ ] Tambah catatan di Remarks and notes
- [ ] Original source values

## 5. Report, Export, Import

- [ ] Pasang filter → Report PDF → isi sesuai filter
- [ ] Report Excel
- [ ] Export → format kolom seperti sheet tim
- [ ] Import `EOS-OS-sample.xlsx` → pilih sheet → mapping otomatis
- [ ] Preview validasi: baris baru / berubah / error
- [ ] Commit import → hasil bisa diunduh
- [ ] Import history mencatat import tadi

## 6. EOS Hardware

- [ ] Model EOS reference → daftar model + tanggal EOS
- [ ] Models without reference

## 7. Inventory

- [ ] Operating System / DB / Hardware → kolom sama dengan sheet inventori
- [ ] Detail server → record EOS terkait (IP + hostname)

## 8. Patching

- [ ] Patching Dashboard: KPI, heatmap SLA due × priority, top vulnerabilities
- [ ] Tab Overdue / SLA overdue / Not started
- [ ] SLA due = First Seen + 180 hari
- [ ] Detail finding → finding lain di IP yang sama
- [ ] Update status + progress → tercatat di history

## 9. Hak akses (jendela InPrivate)

- [ ] `viewer.ops` → hanya EOS, Inventory, Recommendations
- [ ] `viewer.ops` → tidak ada tombol Update / Import / New record
- [ ] `viewer.patch` → langsung Patching Dashboard, hanya menu Patching
- [ ] `viewer.patch` buka `/monitoring/os` → "You do not have access to this page"

## 10. Admin

- [ ] Settings → Recommendations: window fase, lead time, poin skor
- [ ] Settings → Value mappings, Column mappings
- [ ] Settings → Viewer access
- [ ] User Management: tambah user, ganti role, nonaktifkan
- [ ] Audit Log mencatat semua aktivitas demo

## 11. Opsional

- [ ] Recommendations EOS + tab Patching
- [ ] EOS DB → New record → priority otomatis
- [ ] Import `EOS-DB-sample.csv` di EOS DB
- [ ] `cm.bayu` password salah 5x → terkunci
- [ ] Admin → User Management → Unlock `cm.bayu`
- [ ] Change password (akun demo, bukan admin)
- [ ] `cm.rina` → bisa import & update, tidak ada Settings / User Management

## 12. Setelah demo

- [ ] Restore (kalau perlu):
  ```powershell
  npm run local:stop
  npm run local:restore -- -File D:\eos-backups\<file-backup>.sql
  npm run local:start
  ```
- [ ] `stop-eos.cmd`
