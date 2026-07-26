import type { FaqItem } from '@/lib/seo';

/**
 * Pertanyaan umum yang dipakai bersama oleh landing page ('/') dan halaman
 * /faq. Ditaruh di satu tempat supaya jawabannya tidak pernah berbeda antara
 * dua halaman — Google membaca keduanya sebagai FAQPage.
 */
export const FAQ_UMUM: FaqItem[] = [
  {
    q: 'Benar tidak ada biaya bulanan sama sekali?',
    a: 'Benar. Garasin tidak menagih langganan bulanan maupun tahunan. Kami hanya mengambil fee kecil dari tiap transaksi yang berhasil diselesaikan lewat sistem. Kalau bengkel sedang sepi, tagihan Anda ikut kecil.',
  },
  {
    q: 'Data pelanggan dan stok saya yang lama bisa dipindahkan?',
    a: 'Bisa. Kirimkan data Anda dalam bentuk Excel atau CSV lewat WhatsApp, tim kami bantu rapikan dan masukkan ke sistem sebelum bengkel Anda mulai memakainya.',
  },
  {
    q: 'Kalau internet di bengkel mati bagaimana?',
    a: 'Garasin berjalan di browser dan butuh koneksi internet. Untuk jaga-jaga, sebagian besar bengkel memakai tethering HP sebagai cadangan. Begitu koneksi kembali, semua data tetap utuh karena tersimpan di server, bukan di komputer kasir.',
  },
  {
    q: 'Berapa cabang maksimal yang bisa dikelola?',
    a: 'Tidak dibatasi. Anda bisa menambah cabang kapan saja, masing-masing dengan stok, antrian, kas, dan stafnya sendiri, sementara laporan gabungannya tetap bisa dilihat dari satu akun pemilik.',
  },
  {
    q: 'Staf saya kurang terbiasa dengan komputer, apa tidak menyulitkan?',
    a: 'Tampilannya dibuat sesederhana mesin kasir: kasir cukup memakai halaman transaksi, gudang hanya melihat menu stok. Setiap peran hanya melihat menu yang jadi tanggung jawabnya, jadi tidak ada yang membingungkan. Kami juga mendampingi saat hari pertama pemakaian.',
  },
  {
    q: 'Data bengkel saya aman dan tidak tercampur bengkel lain?',
    a: 'Setiap bengkel punya ruang datanya sendiri yang terpisah penuh. Login dilindungi dan bisa ditambah verifikasi dua langkah. Anda juga mengatur sendiri siapa di tim yang boleh melihat laporan keuangan.',
  },
  {
    q: 'Pelanggan wajib memasang aplikasi?',
    a: 'Tidak wajib. Pelanggan yang datang langsung tetap dilayani seperti biasa lewat antrian di meja depan. Aplikasi hanya membuat pengalaman mereka lebih enak — dan biasanya mereka pasang sendiri setelah sekali mencoba booking.',
  },
];

/**
 * Pertanyaan seputar biaya dan pembayaran tagihan platform.
 *
 * Hanya tampil di halaman /faq. Jawaban di sini harus konsisten dengan
 * /kebijakan-refund dan /syarat-ketentuan — ketiganya dibaca bersamaan saat
 * verifikasi merchant payment gateway.
 */
export const FAQ_PEMBAYARAN: FaqItem[] = [
  {
    q: 'Bagaimana cara Garasin menghitung tagihan saya?',
    a: 'Setiap transaksi yang selesai di sistem dikenakan fee platform sesuai tarif yang disepakati untuk bengkel Anda. Fee dari seluruh transaksi dalam satu bulan dijumlahkan menjadi satu tagihan. Rincian per transaksinya bisa Anda buka sendiri di menu Tagihan Platform.',
  },
  {
    q: 'Kapan tagihan terbit dan kapan jatuh temponya?',
    a: 'Tagihan untuk pemakaian satu bulan diterbitkan di awal bulan berikutnya beserta tanggal jatuh temponya. Anda bisa melihat status tagihan — belum dibayar, sudah dibayar, atau lewat jatuh tempo — kapan saja di menu Tagihan Platform.',
  },
  {
    q: 'Metode pembayaran apa saja yang tersedia?',
    a: 'Pembayaran tagihan platform diproses lewat iPaymu sebagai penyedia layanan pembayaran. Dari halaman tagihan Anda akan diarahkan ke halaman pembayaran iPaymu yang menyediakan transfer virtual account bank, QRIS. Garasin tidak pernah menyimpan nomor kartu Anda.',
  },
  {
    q: 'Saya sudah membayar tapi status tagihan belum berubah, kenapa?',
    a: 'Status berubah otomatis setelah konfirmasi dari penyedia pembayaran masuk, biasanya beberapa menit setelah pembayaran. Bila lebih dari 1x24 jam masih belum berubah, hubungi kami dengan menyertakan nomor invoice dan bukti pembayaran, lalu akan kami cocokkan secara manual.',
  },
  {
    q: 'Apa yang terjadi kalau tagihan lewat jatuh tempo?',
    a: 'Tagihan berpindah ke status lewat jatuh tempo dan kami akan mengingatkan Anda lebih dulu. Bila tetap belum ada penyelesaian setelah pengingat, sebagian fungsi akun dapat kami batasi sementara sampai tagihan dilunasi. Data bengkel Anda tidak kami hapus.',
  },
  {
    q: 'Apakah biaya yang sudah dibayar bisa dikembalikan?',
    a: 'Bisa, untuk kasus tertentu seperti pembayaran ganda, kelebihan bayar, atau salah hitung tagihan dari pihak kami. Syarat, batas waktu pengajuan, dan lama prosesnya dijelaskan lengkap di halaman Kebijakan Refund.',
  },
  {
    q: 'Bagaimana dengan refund dari pelanggan bengkel saya sendiri?',
    a: 'Pengembalian dana antara bengkel dan pelanggannya adalah kebijakan bengkel masing-masing, bukan Garasin. Sistem menyediakan menu refund dan retur untuk mencatatnya, dan nilai fee platform ikut disesuaikan secara proporsional atas transaksi yang direfund.',
  },
];
