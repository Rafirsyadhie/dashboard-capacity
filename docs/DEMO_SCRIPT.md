# Skenario Testing — PAC-MAN Monitoring

Isi kolom ✓ dengan **OK** / **Gagal** saat testing. Data uji di bawah fiktif, boleh diganti.

## Persiapan

- [ ] `start-eos.cmd` → http://localhost:4000
- [ ] `backup-eos.cmd` dulu (untuk restore setelah testing)
- [ ] Password akun: `SEED_*_PASSWORD` di `server/.env`
- [ ] File import: `database/samples/EOS-OS-sample.xlsx`, `database/samples/EOS-DB-sample.csv`

Akun: `admin` (Administrator) · `cm.rina`, `cm.bayu` (Capacity Management) · `viewer.ops`, `viewer.audit` (Viewer · EOS) · `viewer.patch`, `viewer.secops`, `viewer.apps` (Viewer · Patching)

---

## A. Login & akun

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| A1 | Login benar | `admin` + password benar | Masuk EOS Dashboard | |
| A2 | Login salah | `admin` + password salah | Ditolak, tetap di halaman login | |
| A3 | Ganti password lemah | Login `cm.bayu` → nama di kiri bawah → **Change password** → `abc123` | Ditolak (min. 10 karakter, huruf besar + kecil, angka/simbol) | |
| A4 | Ganti password valid | Password baru `DemoTest@2026` | Berhasil, login ulang dengan password baru bisa | |
| A5 | Logout | Klik nama → **Sign out** | Kembali ke halaman login | |

## B. EOS record (Operating System) — input, edit, delete

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| B1 | Input record baru | EOS Operating System → **New record** → isi: Fullname `srv-demo-01`, IP Address `10.10.10.10`, Serial Number `SN-OS-DEMO-01`, OS `Windows Server`, OS Version `2016`, EOS OS Date 3 bulan dari hari ini, Critical `Critical`, Application `Demo App` → simpan | Notifikasi sukses, record muncul di tabel dengan Priority otomatis | |
| B2 | Field wajib kosong | **New record** → isi Fullname saja, kosongkan IP Address dan Serial Number → simpan | Ditolak: muncul "IP Address is required" dan "Serial Number is required" di bawah field-nya (field wajib bertanda bintang merah) | |
| B3 | Cari record | Search `srv-demo-01` | Hanya record B1 yang tampil | |
| B4 | Edit record | Buka `srv-demo-01` → **Edit record** → ubah OS Version jadi `2019` → simpan | Data berubah di detail dan tabel | |
| B5 | Update follow-up | **Update follow-up** → Status `In progress`, Timeline bulan depan, Responsible PIC, Remark → simpan | Status, Timeline, dan Remark berubah | |
| B6 | Jadi Target date missed | **Update follow-up** → Timeline kemarin → simpan | Record pindah ke tab **Target date missed** | |
| B7 | Completed | **Update follow-up** → Status `Completed` → simpan | Record pindah ke tab **Completed** | |
| B8 | Tambah catatan | Di **Team notes**, tulis catatan → **Add note** | Catatan muncul dengan priority & status saat itu | |
| B8a | Catatan dengan gambar | Di **Team notes**, paste screenshot (Ctrl+V) di kotak catatan, lalu **Attach images** → pilih 2 gambar lagi → **Add note** | Catatan muncul dengan 3 thumbnail; klik thumbnail membuka gambar besar, panah kiri/kanan pindah gambar | |
| B9 | Cek history | Scroll ke Monitoring history | Semua perubahan B4–B7 tercatat (nilai lama → baru, user, waktu); edit record B4 bertanda "Record edited" | |
| B10 | Batal hapus | **Delete** → Cancel | Record tetap ada | |
| B11 | Hapus record | **Delete** → **Delete record** | Record hilang dari tabel | |

## C. EOS DB & EOS Hardware

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| C1 | Input record DB | EOS DB → **New record** → IP Address `10.10.10.20`, Application `Demo App`, DB Name `Oracle 12c`, EOS DB Date 6 bulan dari hari ini → simpan | Record muncul di EOS DB | |
| C2 | Edit & hapus DB | Edit salah satu field → simpan, lalu **Delete** | Berubah, lalu hilang | |
| C3 | Input record HW | EOS Hardware → **New record** → IP Address `10.10.10.30`, Hardware Vendor `HPE`, Model `ProLiant DL380 Gen10`, Serial Number `SN-DEMO-01` → simpan | Record muncul di EOS Hardware | |
| C4 | Daftar model dari inventory | **Model EOS reference** | Hanya model server fisik di inventory yang punya record EOS Hardware (8 model), urut dari EOS HW Date paling awal; tidak ada tombol Add, Delete, atau Edit di daftar | |
| C5 | Lihat server model | Klik **▸** di `9009-42A` | Muncul 2 server dengan judul kolom IP Address, Fullname, Application, EOS HW Date | |
| C6 | Halaman detail model | Klik nama `9009-42A` | Halaman model: Generation, First available, Sales status, End of Sale, End of Support (sama dengan EOS HW Date di daftar), Replacement, dan daftar server | |
| C7 | Isi informasi model | **Edit information** → isi Generation `Demo Gen` dan End of Sale → **Save** | Informasi tampil di halaman model; EOS HW Date dan record EOS Hardware tidak berubah | |
| C8 | Tanggal berbeda dalam satu model | Buka record EOS Hardware salah satu server `9009-42A` (klik tanggalnya di daftar server) → **Edit** → ganti EOS HW Date → simpan → kembali ke Model EOS reference | `9009-42A` tampil **2 dates** dengan tanda peringatan; tombol **1 model has different EOS dates** muncul dan menyaring daftar. Kembalikan tanggalnya sesudah dicoba | |
| C9 | Model reference di Inventory | **Inventory → Hardware → Model EOS reference** | Semua model server fisik muncul, juga yang belum punya record EOS Hardware; tombol **All · Has EOS record · No EOS record** menyaring daftar | |
| C10 | Tanggal referensi | Klik model yang **No EOS record** → **Edit information** → isi **EOS date (reference)** → **Save** → kembali ke Inventory → Hardware | Tanggal tampil dengan tanda **Typed** di halaman model, di daftar model, dan di kolom EOS Hardware server-servernya; record EOS Hardware tidak berubah. Kosongkan lagi sesudah dicoba | |

## D. Inventory

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| D1 | Input server | Inventory → Operating System → **Add to inventory** → Fullname `srv-inv-01`, IP Address `10.10.10.40`, OS, Function → simpan | Server muncul di tabel | |
| D1b | Field wajib kosong | **Add to inventory** → isi Fullname saja, IP Address kosong → simpan | Ditolak: "IP Address is required" | |
| D2 | Input duplikat | **Add to inventory** dengan Fullname, IP Address, dan Database Type yang sama dengan D1 | Ditolak: baris yang sama sudah ada | |
| D3 | Cek di view lain | Function `Database` → cek menu Inventory → DB; Is Virtual `Physic` → cek Inventory → Hardware | Server muncul di view yang sesuai | |
| D4 | Edit server | Buka `srv-inv-01` → **Edit** → ubah field → simpan | Data berubah + tercatat di history | |
| D5 | Hapus server | **Delete** → konfirmasi | Server hilang dari tabel | |

## E. Patching

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| E1 | Input finding | Patching → **Add finding** → IP Address `10.10.10.50`, Plugin Name `Demo Vulnerability`, First Seen hari ini, Group `INFRA`, CVE `CVE-2025-29824` → simpan | Finding muncul; SLA due = First Seen + 180 hari | |
| E2 | Input duplikat | **Add finding** dengan IP Address + Plugin Name sama seperti E1 | Ditolak: finding sudah ada | |
| E3 | Field wajib kosong | **Add finding** → isi IP Address saja, Plugin Name kosong → simpan | Ditolak: "Plugin Name is required" | |
| E4 | Edit finding | Buka finding → **Edit finding** → ubah field → simpan | Data berubah | |
| E5 | Update follow-up | **Update follow-up** → isi Response SME, Status `Done` → simpan | Pindah ke tab **Completed**; Response SME tampil di halaman finding | |
| E6 | Tambah catatan | **Add note** → simpan | Catatan muncul | |
| E7 | Hapus finding | **Delete** → konfirmasi | Finding hilang | |

## F. Import

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| F1 | Import XLSX | EOS Operating System → **Import** → `EOS-OS-sample.xlsx` → pilih sheet | Kolom terpetakan otomatis | |
| F2 | Preview | Lanjut ke preview | Terlihat jumlah baris baru / berubah / error | |
| F3 | Commit | Commit import | Data masuk ke tabel; hasil bisa diunduh | |
| F4 | Import ulang file sama | Ulangi F1–F3 dengan file yang sama | Baris dilaporkan unchanged, tidak dobel | |
| F5 | Batal import | **Import** → upload → batalkan sebelum commit | Tidak ada data yang berubah | |
| F6 | Import CSV | EOS DB → **Import** → `EOS-DB-sample.csv` | CSV bisa diimpor | |
| F7 | Import history | **Import history** di halaman EOS, lalu di halaman Patching | Import F3 & F6 tercatat; dari halaman EOS hanya tab All, EOS Operating System, EOS DB, EOS Hardware; dari Patching hanya import Patching (tanpa tab) | |
| F8 | Import CMDB & Patching | Inventory: **Export** → ubah satu sel (mis. Application) → menu **Inventory → Import CMDB** → **Import** file itu; Patching: **Export** → ubah Remark → **Import** di halaman Patching. Lalu pilih sheet → **Read columns** → **Validate rows** → **Import N** | Wizard sama dengan EOS; review menunjukkan baris yang berubah, lalu tersimpan dan tercatat: Patching di Import history halaman Patching, CMDB di halaman Import CMDB. Halaman Inventory Operating System, DB dan Hardware tidak punya tombol Import. File export yang tidak diubah: semua baris "Already up to date" | |
| F9 | Don't import | Di langkah **Map columns**, ubah **Store as** satu kolom menjadi **Don't import** → lanjutkan import | Review menyebut kolom itu tidak diimpor; di detail data, kolom itu tidak muncul di Original cells | |

## G. Filter, report, export

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| G1 | Tab | Klik tiap tab (All records, Target date missed, Requires attention, On track, Due in 30 days, Completed) | Jumlah di tab = isi tabel | |
| G2 | Multi-filter | Pilih Support group + Criticality | Tabel tersaring, URL berubah | |
| G3 | Filter tersimpan | F5 | Filter tetap | |
| G4 | Sort | Klik header Priority | Urutan berubah | |
| G5 | Compact / Sheet | Ganti tampilan tabel | Sheet = kolom Excel tim | |
| G6 | Export | Pasang filter → **Export** | File hanya berisi data sesuai filter | |
| G7 | Report PDF / Excel | **Report** → PDF, lalu Excel | File terunduh sesuai filter | |
| G7b | Report satu record / finding | Buka detail record EOS atau finding Patching → **Download report** (langsung PDF) | Isi sama dengan halaman detail, tanpa Source and provenance | |
| G8 | Klik grafik | Klik batang grafik ringkasan / sel heatmap dashboard | Tabel tersaring sesuai yang diklik | |

## H. User Management

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| H1 | Tambah user | **New user** → username `test.user`, nama, role **Viewer** → Viewer access **Viewer EOS**, Team ketik nama baru (mis. `Tim Uji`), password `TestUser@2026` → simpan | User muncul; bisa login | |
| H2 | Username duplikat | **New user** → username `test.user` lagi | Ditolak: username sudah dipakai | |
| H3 | Password lemah | **New user** → password `12345` | Ditolak | |
| H4 | Ganti role | **Edit** `test.user` → Viewer access **Viewer EOS & Patching** | Saat login, menu yang tampil berubah | |
| H5 | Nonaktifkan user | **Edit** `test.user` → matikan **Account active** | `test.user` tidak bisa login | |
| H6 | Nonaktifkan diri sendiri | **Edit** `admin` | Switch Account active tidak bisa diubah | |

## I. Settings

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| I1 | Ubah aturan | Settings → Recommendations → ubah satu poin skor → **Save rules…** → cek ringkasan perubahan → **Save version N** | Priority record ikut berubah | |
| I2 | Kembalikan aturan | Kembalikan nilai I1 → **Save rules…** → **Save version N** | Priority kembali seperti semula | |
| I3 | Value mapping (Criticality) | Value mappings → catat standard value satu mapping yang kolom Records-nya lebih dari 0 → hapus (ikon tempat sampah) → nilai itu muncul sebagai *unmapped* → pilih standard value yang sama → **Save mapping** | Mapping hilang, lalu tersimpan lagi; record kembali seperti semula | |
| I3a | Dropdown list: tambah pilihan | Dropdown lists → EOS → Summary Status → **Add choice** → nama `Waiting Vendor`, Counts as **In progress** → Save | Pilihan muncul; baris dengan Status `Waiting Vendor` tidak lagi bertanda *Not in list* dan dihitung In progress | |
| I3b | Dropdown list: Fix nilai asing | Di pita **Not in list** pilih **Fix** pada `#N/A` → **Read it as blank** → **Apply to N rows** | Nilai hilang dari daftar Not in list; record terkait dihitung Not started | |
| I3c | Dropdown list: hapus pilihan yang dipakai | Hapus `Waiting Vendor` → pilih pengganti **In Progress** → **Delete and update N rows** | Barisnya pindah ke In Progress; `Waiting Vendor` jadi kata *Also read as* milik In Progress | |
| I3d | Done mengikuti Tindak Lanjut | Buka record dengan Summary Status `Done Upgrade` → **Update follow-up** → ganti Tindak Lanjut ke Terminate (jangan simpan dulu) → lalu buka record dengan Tindak Lanjut kosong → buka dropdown Status | Keterangan di bawah Status berubah jadi *Saved as “Done Terminate”*; pada record tanpa Tindak Lanjut, Done tertulis *(choose a Tindak Lanjut first)* dan tidak bisa dipilih | |
| I4 | Matikan report viewer | Viewer access → matikan report untuk Viewer · EOS | `viewer.ops` tidak melihat tombol Report / Export | |
| I5 | Hidupkan lagi | Nyalakan kembali | Tombol muncul lagi | |

## J. Hak akses

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| J1 | Viewer · EOS | Login `viewer.ops` | Hanya EOS dan Inventory (tanpa menu Recommendations, tanpa panel Recommended mitigation di detail); tidak ada New record / Update / Import / Delete | |
| J2 | Viewer · Patching | Login `viewer.patch` | Langsung Patching Dashboard; hanya menu Patching | |
| J3 | Akses lewat URL | `viewer.patch` buka `/monitoring/os` | "You do not have access to this page" | |
| J4 | Capacity Management | Login `cm.rina` | Bisa input / edit / import; tidak ada Settings & User Management | |

## K. Audit Log

| No | Skenario | Langkah | Hasil yang diharapkan | ✓ |
|---|---|---|---|---|
| K1 | Cek jejak | Login admin → Audit Log | Login gagal, input, edit, delete, import, perubahan settings & user dari testing di atas tercatat | |
| K2 | Filter audit | Filter berdasarkan user / aksi | Hanya entri yang sesuai tampil | |

---

## Setelah testing

- [ ] Restore data seperti sebelum testing:
  ```powershell
  npm run local:stop
  npm run local:restore -- -File D:\eos-backups\<file-backup>.sql
  npm run local:start
  ```
- [ ] `stop-eos.cmd`
