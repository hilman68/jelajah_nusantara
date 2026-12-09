'use strict';

// ==========================================
// 1. INISIALISASI VARIABEL & KONFIGURASI OTA
// ==========================================
const el = id => document.getElementById(id);
const formatRupiah = angka => 'Rp ' + angka.toLocaleString('id-ID');

let dataDestinasi = [];
let rencanaKunjungan = {};
let wishlistIds = new Set();
let riwayatPesanan = [];
let voucherTerpakai = new Set();

let kategoriAktif = 'semua';
let hanyaWishlist = false;
let voucherAktif = null;

// Kunci LocalStorage Terpusat (Dibaca juga oleh admin.js)
const STORAGE_KEY_CART = 'jelajahNusantara_Cart_V6';
const STORAGE_KEY_WISH = 'jelajahNusantara_Wish_V6';
const STORAGE_KEY_HIST = 'jelajahNusantara_Hist_V6';
const STORAGE_KEY_USED_VOUCHER = 'jelajahNusantara_UsedVoucher_V6';

const NOMOR_WA_ADMIN = '6285773676812';
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Kode Voucher Rahasia (Terbuka Setelah Transaksi Pertama)
const KODE_REWARD_MEMBER = 'VIPNUSANTARA25';
const DAFTAR_VOUCHER_RAHASIA = {
    'VIPNUSANTARA25': { diskon: 25, minOrang: 1, label: 'Voucher Member Loyal 25% (1x Pakai)' }
};

// ==========================================
// 2. TANGGAL KUNJUNGAN & DETEKSI WEEKDAY / WEEKEND
// ==========================================
const inputTanggal = el('tanggalKunjungan');
if (inputTanggal) {
    const today = new Date().toISOString().split('T')[0];
    inputTanggal.min = today;
    inputTanggal.value = today;
}

function cekStatusAkhirPekan() {
    const val = inputTanggal.value;
    if (!val) return false;
    const tanggal = new Date(val + 'T00:00:00');
    const hari = tanggal.getDay();
    return hari === 0 || hari === 6;
}

function perbaruiInfoTanggal() {
    const isWeekend = cekStatusAkhirPekan();
    const badgeHero = el('infoTarifTanggal');
    const infoDrawer = el('drawerTanggalInfo');

    if (isWeekend) {
        badgeHero.textContent = 'Tarif Akhir Pekan / Weekend (+20%)';
        badgeHero.classList.add('weekend');
    } else {
        badgeHero.textContent = 'Tarif Reguler / Weekday';
        badgeHero.classList.remove('weekend');
    }

    const tglTeks = inputTanggal.value || '-';
    infoDrawer.textContent = `Jadwal: ${tglTeks} (${isWeekend ? 'Weekend' : 'Weekday'})`;
}

// ==========================================
// 3. TOAST & LOCALSTORAGE
// ==========================================
function tampilkanToast(pesan, tipe = 'ok') {
    const container = el('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${tipe}`;
    toast.textContent = pesan;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        setTimeout(() => toast.remove(), 250);
    }, 3000);
}

function muatSemuaStorage() {
    try {
        const cartSaved = JSON.parse(localStorage.getItem(STORAGE_KEY_CART) || '{}');
        if (cartSaved && typeof cartSaved === 'object' && !Array.isArray(cartSaved)) {
            for (const d of dataDestinasi) {
                const qty = cartSaved[d.id];
                if (Number.isInteger(qty) && qty > 0) {
                    rencanaKunjungan[d.id] = Math.min(qty, d.kuotaHarian);
                }
            }
        }

        const wishSaved = JSON.parse(localStorage.getItem(STORAGE_KEY_WISH) || '[]');
        if (Array.isArray(wishSaved)) {
            wishlistIds = new Set(wishSaved.filter(id => dataDestinasi.some(d => d.id === id)));
        }

        const histSaved = JSON.parse(localStorage.getItem(STORAGE_KEY_HIST) || '[]');
        if (Array.isArray(histSaved)) {
            riwayatPesanan = histSaved;
        }

        const usedSaved = JSON.parse(localStorage.getItem(STORAGE_KEY_USED_VOUCHER) || '[]');
        if (Array.isArray(usedSaved)) {
            voucherTerpakai = new Set(usedSaved);
        }
    } catch (error) {
        console.warn('Gagal membaca LocalStorage:', error);
    }
}

function simpanCartStorage() {
    localStorage.setItem(STORAGE_KEY_CART, JSON.stringify(rencanaKunjungan));
}

function simpanWishStorage() {
    localStorage.setItem(STORAGE_KEY_WISH, JSON.stringify([...wishlistIds]));
    el('badgeWishlist').textContent = wishlistIds.size;
}

function simpanHistStorage() {
    localStorage.setItem(STORAGE_KEY_HIST, JSON.stringify(riwayatPesanan));
    el('badgeRiwayat').textContent = riwayatPesanan.length;
}

function simpanUsedVoucherStorage() {
    localStorage.setItem(STORAGE_KEY_USED_VOUCHER, JSON.stringify([...voucherTerpakai]));
}

function perbaruiBannerReward() {
    const descEl = el('descRewardBanner');
    const badgeEl = el('badgeBannerReward');

    if (voucherTerpakai.has(KODE_REWARD_MEMBER)) {
        descEl.innerHTML = 'Voucher loyalitas member 25% Anda sudah digunakan.';
        badgeEl.textContent = 'Sudah Terpakai';
    } else if (riwayatPesanan.length > 0) {
        descEl.innerHTML = 'Selamat! Voucher loyalitas 25% Anda sudah terbuka. <strong>Klik untuk klaim!</strong>';
        badgeEl.textContent = 'Klaim Sekarang →';
    } else {
        descEl.innerHTML = 'Klik di sini untuk melihat cara membuka <strong>kode voucher rahasia 25%</strong>.';
        badgeEl.textContent = 'Cek Reward →';
    }
}

// ==========================================
// 4. FETCH API & DATA JSON
// ==========================================
async function ambilDataDestinasi() {
    const statusEl = el('statusData');
    statusEl.textContent = 'Memuat katalog destinasi...';

    try {
        const response = await fetch('data/destinasi.json');
        if (!response.ok) {
            throw new Error('HTTP Error: ' + response.status);
        }

        dataDestinasi = await response.json();
        muatSemuaStorage();
        el('badgeWishlist').textContent = wishlistIds.size;
        el('badgeRiwayat').textContent = riwayatPesanan.length;

        perbaruiBannerReward();
        perbaruiInfoTanggal();
        bangunOpsiFilter();
        renderKatalogDestinasi();
        renderRencanaKunjungan();
    } catch (error) {
        statusEl.textContent = 'Gagal memuat data JSON. Jalankan melalui VS Code Live Server.';
        console.error('Error Fetch JSON:', error);
    }
}

function bangunOpsiFilter() {
    const selectWilayah = el('filterWilayah');
    const pulauUnik = [...new Set(dataDestinasi.map(d => d.pulau))];
    pulauUnik.forEach(pulau => {
        selectWilayah.add(new Option(pulau, pulau));
    });

    const pillsWadah = el('kategoriPills');
    const kategoriUnik = ['semua', ...new Set(dataDestinasi.map(d => d.kategori))];

    kategoriUnik.forEach(kat => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'pill-btn' + (kat === 'semua' ? ' active' : '');
        pill.textContent = kat === 'semua' ? 'Semua Destinasi' : kat;
        pill.dataset.kategori = kat;

        pill.addEventListener('click', () => {
            kategoriAktif = kat;
            document.querySelectorAll('.pill-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.kategori === kat);
            });
            renderKatalogDestinasi();
        });

        pillsWadah.appendChild(pill);
    });
}

// ==========================================
// 5. HARGA DINAMIS WEEKDAY/WEEKEND & KATALOG
// ==========================================
function hitungHargaTiketAktif(hargaDasar) {
    return cekStatusAkhirPekan() ? Math.round(hargaDasar * 1.2) : hargaDasar;
}

function toggleWishlist(id) {
    const destinasi = dataDestinasi.find(d => d.id === id);
    if (!destinasi) return;

    if (wishlistIds.has(id)) {
        wishlistIds.delete(id);
        tampilkanToast(`${destinasi.nama} dihapus dari Favorit.`, 'ok');
    } else {
        wishlistIds.add(id);
        tampilkanToast(`${destinasi.nama} disimpan ke Favorit.`, 'ok');
    }

    simpanWishStorage();
    renderKatalogDestinasi();
}

function renderKatalogDestinasi() {
    const kataKunci = el('cariDestinasi').value.toLowerCase().trim();
    const wilayahDipilih = el('filterWilayah').value;
    const urutan = el('urutkanHarga').value;
    const wadah = el('daftarDestinasi');

    const adaFilterAktif =
        kataKunci !== '' ||
        wilayahDipilih !== 'semua' ||
        kategoriAktif !== 'semua' ||
        hanyaWishlist;

    el('btnResetFilter').hidden = !adaFilterAktif;
    el('btnFilterWishlist').classList.toggle('active', hanyaWishlist);

    wadah.replaceChildren();

    let hasilFilter = dataDestinasi.filter(d => {
        const cocokTeks =
            d.nama.toLowerCase().includes(kataKunci) ||
            d.lokasi.toLowerCase().includes(kataKunci);
        const cocokWilayah =
            wilayahDipilih === 'semua' || d.pulau === wilayahDipilih;
        const cocokKategori =
            kategoriAktif === 'semua' || d.kategori === kategoriAktif;
        const cocokWishlist =
            !hanyaWishlist || wishlistIds.has(d.id);

        return cocokTeks && cocokWilayah && cocokKategori && cocokWishlist;
    });

    if (urutan === 'termurah') {
        hasilFilter.sort((a, b) => hitungHargaTiketAktif(a.hargaTiket) - hitungHargaTiketAktif(b.hargaTiket));
    } else if (urutan === 'termahal') {
        hasilFilter.sort((a, b) => hitungHargaTiketAktif(b.hargaTiket) - hitungHargaTiketAktif(a.hargaTiket));
    } else if (urutan === 'rating') {
        hasilFilter.sort((a, b) => b.rating - a.rating);
    }

    el('statusData').textContent = hasilFilter.length === 0
        ? 'Tidak ada destinasi yang sesuai dengan kriteria pencarian.'
        : `Menampilkan ${hasilFilter.length} atraksi & destinasi wisata`;

    hasilFilter.forEach(d => {
        const kartu = document.createElement('article');
        kartu.className = 'destinasi-card';

        const qtySaatIni = rencanaKunjungan[d.id] || 0;
        const kuotaHabis = qtySaatIni >= d.kuotaHarian;
        const predikat = d.rating >= 9.6 ? 'Luar Biasa' : 'Sangat Bagus';
        const hargaTampil = hitungHargaTiketAktif(d.hargaTiket);
        const isLiked = wishlistIds.has(d.id);

        kartu.innerHTML = `
            <div class="card-media">
                <img src="${d.gambar}" alt="Foto ${d.nama}" loading="lazy">
                <span class="tag-lokasi">${d.lokasi}</span>
                <button type="button" class="btn-wishlist-card ${isLiked ? 'liked' : ''}" aria-label="Simpan ke Favorit">
                    ${isLiked ? '&#9829;' : '&#9825;'}
                </button>
                <span class="tag-kategori">${d.kategori}</span>
                <span class="tag-pulau">${d.pulau}</span>
            </div>
            <div class="card-content">
                <h3>${d.nama}</h3>
                <div class="ota-rating-row">
                    <span class="score-pill">${d.rating.toFixed(1)}/10</span>
                    <span class="rating-label">${predikat}</span>
                    <span class="review-count">(${d.ulasan.toLocaleString('id-ID')} ulasan)</span>
                </div>
                <p class="card-desc">${d.deskripsi}</p>
                <span class="instant-badge">Konfirmasi Instan &bull; ${d.estimasiDurasi}</span>
                <div class="card-bottom">
                    <div class="price-block">
                        <span class="strike-price">${formatRupiah(d.hargaNormal)}</span>
                        <strong>${formatRupiah(hargaTampil)}</strong>
                    </div>
                    <div class="card-actions">
                        <button type="button" class="btn-detail">Detail</button>
                        <button type="button" class="btn-add" ${kuotaHabis ? 'disabled' : ''}>
                            ${kuotaHabis ? 'Penuh' : '+ Rencana'}
                        </button>
                    </div>
                </div>
            </div>
        `;

        kartu.querySelector('.btn-wishlist-card').addEventListener('click', e => {
            e.stopPropagation();
            toggleWishlist(d.id);
        });
        kartu.querySelector('.card-media').addEventListener('click', () => bukaModalDetail(d));
        kartu.querySelector('h3').addEventListener('click', () => bukaModalDetail(d));
        kartu.querySelector('.btn-detail').addEventListener('click', () => bukaModalDetail(d));
        kartu.querySelector('.btn-add').addEventListener('click', () => ubahKuotaKunjungan(d.id, 1));

        wadah.appendChild(kartu);
    });
}

function bukaModalDetail(destinasi) {
    const qtySaatIni = rencanaKunjungan[destinasi.id] || 0;
    const sisaKuota = destinasi.kuotaHarian - qtySaatIni;
    const hargaTampil = hitungHargaTiketAktif(destinasi.hargaTiket);

    const listFasilitas = (destinasi.fasilitas || []).map(f => `<li>${f}</li>`).join('');
    const listAktivitas = (destinasi.aktivitas || []).map(a => `<li>${a}</li>`).join('');

    el('kontenModalDetail').innerHTML = `
        <img class="detail-hero-img" src="${destinasi.gambar}" alt="${destinasi.nama}">
        <div class="detail-body">
            <div class="detail-meta">
                <span>${destinasi.kategori}</span>
                <span>&bull;</span>
                <span>${destinasi.lokasi} (${destinasi.pulau})</span>
                <span>&bull;</span>
                <span>Rating ${destinasi.rating.toFixed(1)}/10 (${destinasi.ulasan.toLocaleString('id-ID')} ulasan)</span>
            </div>
            <h3>${destinasi.nama}</h3>
            <p>${destinasi.deskripsi}</p>

            <div class="detail-specs">
                <div>
                    <small>Tiket (${cekStatusAkhirPekan() ? 'Weekend' : 'Weekday'})</small>
                    <strong>${formatRupiah(hargaTampil)}</strong>
                </div>
                <div>
                    <small>Sisa Kuota</small>
                    <strong>${sisaKuota} Orang</strong>
                </div>
                <div>
                    <small>Estimasi Durasi</small>
                    <strong>${destinasi.estimasiDurasi || '-'}</strong>
                </div>
            </div>

            <div class="detail-specs" style="grid-template-columns: 1fr 1fr; text-align: left;">
                <div>
                    <small>Jam Operasional</small>
                    <strong>${destinasi.jamBuka}</strong>
                </div>
                <div>
                    <small>Titik Kumpul / Akses Masuk</small>
                    <strong>${destinasi.titikKumpul || destinasi.lokasi}</strong>
                </div>
            </div>

            <div class="detail-extra-grid">
                <div class="detail-info-card">
                    <h4>Fasilitas Tersedia</h4>
                    <ul>${listFasilitas}</ul>
                </div>
                <div class="detail-info-card">
                    <h4>Aktivitas Unggulan</h4>
                    <ul>${listAktivitas}</ul>
                </div>
            </div>

            <div class="detail-note-strip">
                <strong>Catatan Pengunjung:</strong> ${destinasi.catatanPenting || 'Harap membawa E-Ticket saat masuk area wisata.'}
            </div>

            <button type="button" id="btnTambahDariModal" class="btn-cta" ${sisaKuota <= 0 ? 'disabled' : ''}>
                ${sisaKuota <= 0 ? 'Kuota Harian Penuh' : '+ Masukkan ke Rencana Perjalanan'}
            </button>
        </div>
    `;

    el('btnTambahDariModal').addEventListener('click', () => {
        ubahKuotaKunjungan(destinasi.id, 1);
        tutupOverlay(el('modalDetail'));
        bukaOverlay(el('drawerBackdrop'));
    });

    bukaOverlay(el('modalDetail'));
}

function bukaModalRewardMember() {
    const wadah = el('kontenModalReward');
    const sudahPernahPesan = riwayatPesanan.length > 0;
    const sudahDipakai = voucherTerpakai.has(KODE_REWARD_MEMBER);

    if (sudahDipakai) {
        wadah.innerHTML = `
            <p>Anda telah menggunakan voucher loyalitas member <strong>${KODE_REWARD_MEMBER}</strong> pada transaksi sebelumnya.</p>
            <div class="empty-state" style="margin-top:12px;">Status Voucher: <strong>Sudah Terpakai (1x Pemakaian)</strong></div>
        `;
    } else if (sudahPernahPesan) {
        wadah.innerHTML = `
            <p>Terima kasih telah melakukan pemesanan di <strong>Jelajah Nusantara</strong>! Berikut adalah kode voucher eksklusif member Anda:</p>
            <div class="reward-code-display">
                <code>${KODE_REWARD_MEMBER}</code>
                <small>Diskon 25% untuk seluruh paket &amp; tiket (berlaku 1x transaksi).</small>
            </div>
            <button type="button" id="btnSalinDanPasangReward" class="btn-cta">Pasang Kode ke Rencana Saya</button>
        `;
        el('btnSalinDanPasangReward').addEventListener('click', () => {
            tutupOverlay(el('modalRewardMember'));
            bukaOverlay(el('drawerBackdrop'));
            terapkanKodeVoucher(KODE_REWARD_MEMBER);
        });
    } else {
        wadah.innerHTML = `
            <p>Program <strong>Voucher Eksklusif 25%</strong> khusus diberikan kepada pelanggan yang telah menyelesaikan minimal <strong>1x pemesanan E-Ticket</strong>.</p>
            <div class="detail-note-strip" style="margin-top:14px;">
                <strong>Cara Membuka Voucher:</strong><br>
                1. Pilih destinasi wisata dan terbitkan E-Ticket pertama Anda.<br>
                2. Kode voucher rahasia akan otomatis muncul di E-Ticket &amp; di panel ini untuk pesanan kedua Anda!
            </div>
            <button type="button" id="btnMulaiPilihWisata" class="btn-cta">Mulai Pilih Destinasi</button>
        `;
        el('btnMulaiPilihWisata').addEventListener('click', () => {
            tutupOverlay(el('modalRewardMember'));
            document.querySelector('.katalog-main').scrollIntoView({ behavior: 'smooth' });
        });
    }

    bukaOverlay(el('modalRewardMember'));
}

function bukaOverlay(overlayEl) {
    overlayEl.classList.add('open');
    overlayEl.setAttribute('aria-hidden', 'false');
}

function tutupOverlay(overlayEl) {
    overlayEl.classList.remove('open');
    overlayEl.setAttribute('aria-hidden', 'true');
}

// ==========================================
// 6. RENCANA KUNJUNGAN, PROMO EKSKLUSIF & KALKULATOR
// ==========================================
function ubahKuotaKunjungan(id, perubahan) {
    const destinasi = dataDestinasi.find(d => d.id === id);
    if (!destinasi) return;

    const jumlahBaru = (rencanaKunjungan[id] || 0) + perubahan;

    if (jumlahBaru > destinasi.kuotaHarian) {
        tampilkanToast(`Maksimal kuota ${destinasi.nama} adalah ${destinasi.kuotaHarian} orang.`, 'error');
        return;
    }

    if (jumlahBaru <= 0) {
        delete rencanaKunjungan[id];
        tampilkanToast(`${destinasi.nama} dihapus dari rencana.`, 'ok');
    } else {
        rencanaKunjungan[id] = jumlahBaru;
        if (perubahan > 0) {
            tampilkanToast(`${destinasi.nama} (${jumlahBaru} org) masuk ke Rencana Saya.`, 'ok');
        }
    }

    simpanCartStorage();
    renderKatalogDestinasi();
    renderRencanaKunjungan();
}

function renderRencanaKunjungan() {
    const wadahRencana = el('daftarRencana');
    wadahRencana.replaceChildren();

    const itemTerpilih = dataDestinasi.filter(d => rencanaKunjungan[d.id] > 0);
    el('badgeJumlah').textContent = `${itemTerpilih.length} Destinasi`;
    el('badgeNav').textContent = itemTerpilih.length;

    if (itemTerpilih.length === 0) {
        wadahRencana.innerHTML = '<div class="empty-state">Rencana perjalanan masih kosong.<br>Pilih destinasi dari katalog untuk mulai menyusun jadwal.</div>';
        hitungEstimasiAnggaran();
        return;
    }

    itemTerpilih.forEach(d => {
        const qty = rencanaKunjungan[d.id];
        const hargaAktif = hitungHargaTiketAktif(d.hargaTiket);
        const baris = document.createElement('div');
        baris.className = 'rencana-item';

        baris.innerHTML = `
            <div class="rencana-info">
                <strong>${d.nama}</strong>
                <small>${qty} org &times; ${formatRupiah(hargaAktif)}</small>
            </div>
            <div class="qty-box">
                <button type="button" class="btn-min" aria-label="Kurangi">-</button>
                <span>${qty}</span>
                <button type="button" class="btn-plus" ${qty >= d.kuotaHarian ? 'disabled' : ''} aria-label="Tambah">+</button>
            </div>
        `;

        baris.querySelector('.btn-min').addEventListener('click', () => ubahKuotaKunjungan(d.id, -1));
        baris.querySelector('.btn-plus').addEventListener('click', () => ubahKuotaKunjungan(d.id, 1));

        wadahRencana.appendChild(baris);
    });

    hitungEstimasiAnggaran();
}

function terapkanKodeVoucher(kodeInput) {
    const kode = kodeInput.trim().toUpperCase();
    const statusMsg = el('statusVoucher');

    if (!kode) {
        voucherAktif = null;
        statusMsg.textContent = 'Masukkan kode promo member jika Anda memilikinya.';
        statusMsg.className = 'voucher-msg';
        hitungEstimasiAnggaran();
        return;
    }

    if (voucherTerpakai.has(kode)) {
        voucherAktif = null;
        statusMsg.textContent = `Kode "${kode}" sudah pernah Anda gunakan sebelumnya.`;
        statusMsg.className = 'voucher-msg invalid';
        tampilkanToast('Kode voucher hanya berlaku 1x pemakaian.', 'error');
        hitungEstimasiAnggaran();
        return;
    }

    const promo = DAFTAR_VOUCHER_RAHASIA[kode];
    if (!promo) {
        voucherAktif = null;
        statusMsg.textContent = `Kode "${kode}" tidak valid atau belum terdaftar.`;
        statusMsg.className = 'voucher-msg invalid';
        tampilkanToast('Kode voucher tidak ditemukan.', 'error');
        hitungEstimasiAnggaran();
        return;
    }

    voucherAktif = { kode, ...promo };
    el('inputKodeVoucher').value = kode;
    tampilkanToast(`Voucher member ${kode} berhasil dipasang!`, 'ok');
    hitungEstimasiAnggaran();
}

function hitungEstimasiAnggaran() {
    const totalPengunjung = Object.values(rencanaKunjungan).reduce((sum, qty) => sum + qty, 0);
    const isWeekend = cekStatusAkhirPekan();

    const subtotalTiket = dataDestinasi.reduce((total, d) => {
        const hargaAktif = hitungHargaTiketAktif(d.hargaTiket);
        return total + (hargaAktif * (rencanaKunjungan[d.id] || 0));
    }, 0);

    const jumlahHari = Math.max(1, Number(el('jumlahHari').value) || 1);
    const tarifPaket = Number(el('paketAkomodasi').value) || 0;
    const biayaAkomodasi = totalPengunjung > 0 ? (jumlahHari * tarifPaket) : 0;

    // 1. Diskon Otomatis Rombongan (Min. 4 Wisatawan -> 15%)
    const diskonOtomatis = totalPengunjung >= 4 ? 15 : 0;

    // 2. Diskon Voucher Eksklusif Member
    let diskonVoucher = 0;
    const statusMsg = el('statusVoucher');

    if (voucherAktif) {
        if (totalPengunjung >= voucherAktif.minOrang) {
            diskonVoucher = voucherAktif.diskon;
            statusMsg.textContent = `Aktif: ${voucherAktif.label}`;
            statusMsg.className = 'voucher-msg valid';
        } else {
            diskonVoucher = 0;
            statusMsg.textContent = `Voucher ${voucherAktif.kode} butuh minimal ${voucherAktif.minOrang} wisatawan.`;
            statusMsg.className = 'voucher-msg invalid';
        }
    }

    let persenDiskon = 0;
    let sumberPromo = 'Tidak ada';

    if (diskonVoucher > 0 && diskonVoucher >= diskonOtomatis) {
        persenDiskon = diskonVoucher;
        sumberPromo = `Voucher ${voucherAktif.kode}`;
    } else if (diskonOtomatis > 0) {
        persenDiskon = diskonOtomatis;
        sumberPromo = 'Promo Rombongan (>=4 Org)';
    }

    const totalKotor = subtotalTiket + biayaAkomodasi;
    const potongan = Math.round(totalKotor * (persenDiskon / 100));
    const totalAkhir = totalKotor - potongan;

    el('totalPengunjung').textContent = `${totalPengunjung} Orang`;
    el('labelJenisTarif').textContent = isWeekend ? 'Weekend (+20%)' : 'Weekday (Normal)';
    el('subtotalTiket').textContent = formatRupiah(subtotalTiket);
    el('biayaAkomodasi').textContent = formatRupiah(biayaAkomodasi);
    el('labelSumberDiskon').innerHTML = `Potongan (${sumberPromo} <span id="persenAktif">${persenDiskon}%</span>)`;
    el('potonganHarga').textContent = '- ' + formatRupiah(potongan);
    el('totalAnggaran').textContent = formatRupiah(totalAkhir);

    const badgeStatus = el('statusAnggaran');
    if (totalAkhir === 0) {
        badgeStatus.textContent = 'Belum Dihitung';
        badgeStatus.className = 'tier-pill tier-hemat';
    } else if (totalAkhir < 1000000) {
        badgeStatus.textContent = 'Liburan Hemat';
        badgeStatus.className = 'tier-pill tier-hemat';
    } else if (totalAkhir <= 3500000) {
        badgeStatus.textContent = 'Liburan Menengah';
        badgeStatus.className = 'tier-pill tier-menengah';
    } else {
        badgeStatus.textContent = 'Liburan Eksklusif';
        badgeStatus.className = 'tier-pill tier-eksklusif';
    }

    return { totalPengunjung, totalAkhir, jumlahHari, persenDiskon, sumberPromo };
}

function resetRencanaDanAnggaran(tampilkanNotif = true) {
    rencanaKunjungan = {};
    voucherAktif = null;
    simpanCartStorage();

    el('jumlahHari').value = 1;
    el('paketAkomodasi').value = '0';
    el('inputKodeVoucher').value = '';
    el('statusVoucher').textContent = 'Masukkan kode promo member jika Anda memilikinya.';
    el('statusVoucher').className = 'voucher-msg';

    renderKatalogDestinasi();
    renderRencanaKunjungan();
    if (tampilkanNotif) {
        tampilkanToast('Rencana perjalanan berhasil dikosongkan.', 'ok');
    }
}

// ==========================================
// 7. BOARDING PASS E-TICKET, RIWAYAT & WHATSAPP ADMIN
// ==========================================
function buatLinkWhatsappAdmin(pesanan) {
    const teks = [
        `Halo Admin Jelajah Nusantara, saya ingin konfirmasi E-Ticket:`,
        ``,
        `*Kode Booking:* ${pesanan.kodeBooking}`,
        `*Nama Pemesan:* ${pesanan.nama}`,
        `*Email:* ${pesanan.email}`,
        `*Tanggal Wisata:* ${pesanan.tanggal}`,
        `*Destinasi:* ${pesanan.destinasi}`,
        `*Durasi:* ${pesanan.durasi} Hari`,
        `*Total Biaya:* ${formatRupiah(pesanan.total)}`
    ].join('\n');

    return `https://wa.me/${NOMOR_WA_ADMIN}?text=${encodeURIComponent(teks)}`;
}

function tampilkanTiketKonfirmasi(pesanan) {
    // Sinkronkan status terbaru dari storage (jika admin baru saja mengonfirmasi)
    const freshList = JSON.parse(localStorage.getItem(STORAGE_KEY_HIST) || '[]');
    const terbaru = freshList.find(p => p.kodeBooking === pesanan.kodeBooking) || pesanan;
    const isConfirmed = terbaru.status === 'Terkonfirmasi';

    el('tiketKodeBooking').textContent = terbaru.kodeBooking;
    const statusPill = el('tiketStatusPill');
    statusPill.textContent = terbaru.status;
    statusPill.classList.toggle('confirmed', isConfirmed);

    el('ringkasanModalKonfirmasi').innerHTML = `
        <div class="bp-dest-row">
            <small>DESTINASI &amp; ATRAKSI TERDAFTAR</small>
            <p>${terbaru.destinasi}</p>
        </div>

        <div class="bp-info-grid">
            <div class="bp-field">
                <small>PEMESAN</small>
                <strong>${terbaru.nama}</strong>
            </div>
            <div class="bp-field">
                <small>TANGGAL KUNJUNGAN</small>
                <strong>${terbaru.tanggal}</strong>
            </div>
            <div class="bp-field">
                <small>DURASI &amp; PESERTA</small>
                <strong>${terbaru.durasi} Hari &bull; ${terbaru.totalPax || '-'} Org</strong>
            </div>
            <div class="bp-field">
                <small>TOTAL (${terbaru.promo})</small>
                <strong class="bp-price">${formatRupiah(terbaru.total)}</strong>
            </div>
        </div>
    `;

    const qrImg = el('tiketQrImg');
    if (qrImg) {
        qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(terbaru.kodeBooking)}`;
    }
    el('tiketBarcodeCaption').textContent = `${terbaru.status.toUpperCase()}`;
    el('btnKirimWaAdmin').href = buatLinkWhatsappAdmin(terbaru);

    const rewardBox = el('boxRewardVoucher');
    if (!voucherTerpakai.has(KODE_REWARD_MEMBER)) {
        rewardBox.hidden = false;
        rewardBox.innerHTML = `
            <strong>Reward Member Jelajah Nusantara!</strong><br>
            Gunakan kode eksklusif <code>${KODE_REWARD_MEMBER}</code> untuk mendapatkan <strong>diskon 25%</strong> pada pemesanan berikutnya (berlaku 1x pakai).
        `;
    } else {
        rewardBox.hidden = true;
    }

    bukaOverlay(el('modalKonfirmasi'));
}

function renderModalRiwayat() {
    // Selalu muat ulang dari storage agar status Terkonfirmasi dari admin langsung terlihat
    muatSemuaStorage();
    el('badgeRiwayat').textContent = riwayatPesanan.length;

    const wadah = el('daftarRiwayat');
    wadah.replaceChildren();

    if (riwayatPesanan.length === 0) {
        wadah.innerHTML = '<div class="empty-state">Belum ada riwayat E-Ticket yang diterbitkan.</div>';
    } else {
        riwayatPesanan.forEach(item => {
            const isConfirmed = item.status === 'Terkonfirmasi';
            const card = document.createElement('div');
            card.className = 'history-card';
            card.innerHTML = `
                <div class="history-top">
                    <span class="booking-code-pill">${item.kodeBooking}</span>
                    <span class="status-badge ${isConfirmed ? 'status-confirmed' : 'status-pending'}">${item.status}</span>
                </div>
                <p><strong>${item.nama}</strong> (${item.tanggal})</p>
                <p>${item.destinasi}</p>
                <p>Total: <strong>${formatRupiah(item.total)}</strong></p>
                <button type="button" class="btn-reopen-ticket">Buka E-Ticket &amp; Cetak</button>
            `;
            card.querySelector('.btn-reopen-ticket').addEventListener('click', () => {
                tutupOverlay(el('modalRiwayat'));
                tampilkanTiketKonfirmasi(item);
            });
            wadah.appendChild(card);
        });
    }

    bukaOverlay(el('modalRiwayat'));
}

// ==========================================
// 8. VALIDASI FORM REAL-TIME
// ==========================================
const inputNama = el('namaPemesan');
const inputEmail = el('emailPemesan');
const inputKonfirmasi = el('konfirmasiEmail');

function setError(inputEl, errorId, pesan) {
    const errEl = el(errorId);
    errEl.textContent = pesan;
    errEl.style.display = 'block';
    inputEl.classList.add('input-error');
    inputEl.classList.remove('input-success');
}

function setSuccess(inputEl, errorId) {
    const errEl = el(errorId);
    errEl.textContent = '';
    errEl.style.display = 'none';
    inputEl.classList.remove('input-error');
    inputEl.classList.add('input-success');
}

function validasiNama() {
    const val = inputNama.value.trim();
    if (val === '') {
        setError(inputNama, 'errNama', 'Nama lengkap tidak boleh kosong!');
        return false;
    } else if (val.length < 3) {
        setError(inputNama, 'errNama', 'Nama minimal harus 3 karakter!');
        return false;
    }
    setSuccess(inputNama, 'errNama');
    return true;
}

function validasiEmail() {
    const val = inputEmail.value.trim();
    if (val === '') {
        setError(inputEmail, 'errEmail', 'Alamat email tidak boleh kosong!');
        return false;
    } else if (!emailRegex.test(val)) {
        setError(inputEmail, 'errEmail', 'Format email tidak valid!');
        return false;
    }
    setSuccess(inputEmail, 'errEmail');
    return true;
}

function validasiKonfirmasiEmail() {
    const valEmail = inputEmail.value.trim();
    const valKonf = inputKonfirmasi.value.trim();
    if (valKonf === '') {
        setError(inputKonfirmasi, 'errKonfirmasiEmail', 'Konfirmasi email wajib diisi!');
        return false;
    } else if (valKonf !== valEmail) {
        setError(inputKonfirmasi, 'errKonfirmasiEmail', 'Alamat email tidak cocok!');
        return false;
    }
    setSuccess(inputKonfirmasi, 'errKonfirmasiEmail');
    return true;
}

// ==========================================
// 9. EVENT LISTENER & JALANKAN APLIKASI
// ==========================================
el('cariDestinasi').addEventListener('input', renderKatalogDestinasi);
el('filterWilayah').addEventListener('change', renderKatalogDestinasi);
el('urutkanHarga').addEventListener('change', renderKatalogDestinasi);

inputTanggal.addEventListener('change', () => {
    perbaruiInfoTanggal();
    renderKatalogDestinasi();
    renderRencanaKunjungan();
});

el('cardPromoRombongan').addEventListener('click', () => {
    tampilkanToast('Promo Otomatis 15% aktif otomatis saat total wisatawan minimal 4 orang!', 'ok');
});

el('cardRewardMember').addEventListener('click', bukaModalRewardMember);
el('btnTutupReward').addEventListener('click', () => tutupOverlay(el('modalRewardMember')));

el('btnFilterWishlist').addEventListener('click', () => {
    hanyaWishlist = !hanyaWishlist;
    renderKatalogDestinasi();
});

el('btnResetFilter').addEventListener('click', () => {
    el('cariDestinasi').value = '';
    el('filterWilayah').value = 'semua';
    kategoriAktif = 'semua';
    hanyaWishlist = false;
    document.querySelectorAll('.pill-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.kategori === 'semua');
    });
    renderKatalogDestinasi();
});

el('btnCariWisata').addEventListener('click', () => {
    renderKatalogDestinasi();
    document.querySelector('.katalog-main').scrollIntoView({ behavior: 'smooth' });
});

el('btnPakaiVoucher').addEventListener('click', () => {
    terapkanKodeVoucher(el('inputKodeVoucher').value);
});

el('btnBukaDrawer').addEventListener('click', () => bukaOverlay(el('drawerBackdrop')));
el('btnTutupDrawer').addEventListener('click', () => tutupOverlay(el('drawerBackdrop')));
el('btnTutupDetail').addEventListener('click', () => tutupOverlay(el('modalDetail')));
el('btnBukaRiwayat').addEventListener('click', renderModalRiwayat);
el('btnTutupRiwayat').addEventListener('click', () => tutupOverlay(el('modalRiwayat')));
el('btnTutupKonfirmasi').addEventListener('click', () => tutupOverlay(el('modalKonfirmasi')));
el('btnCetakTiket').addEventListener('click', () => window.print());

[el('drawerBackdrop'), el('modalDetail'), el('modalRewardMember'), el('modalRiwayat'), el('modalKonfirmasi')].forEach(overlay => {
    overlay.addEventListener('click', e => {
        if (e.target === overlay) tutupOverlay(overlay);
    });
});

el('jumlahHari').addEventListener('input', hitungEstimasiAnggaran);
el('paketAkomodasi').addEventListener('change', hitungEstimasiAnggaran);
el('btnResetRencana').addEventListener('click', () => resetRencanaDanAnggaran(true));

inputNama.addEventListener('input', validasiNama);
inputEmail.addEventListener('input', () => {
    validasiEmail();
    if (inputKonfirmasi.value.trim() !== '') {
        validasiKonfirmasiEmail();
    }
});
inputKonfirmasi.addEventListener('input', validasiKonfirmasiEmail);

el('formItinerary').addEventListener('submit', function (e) {
    e.preventDefault();

    const namaOk = validasiNama();
    const emailOk = validasiEmail();
    const konfOk = validasiKonfirmasiEmail();
    const kalkulasi = hitungEstimasiAnggaran();

    if (kalkulasi.totalPengunjung === 0) {
        tampilkanToast('Pilih minimal 1 destinasi ke dalam Rencana Saya!', 'error');
        return;
    }

    if (namaOk && emailOk && konfOk) {
        const daftarNamaDestinasi = dataDestinasi
            .filter(d => rencanaKunjungan[d.id] > 0)
            .map(d => `${d.nama} (${rencanaKunjungan[d.id]} org)`)
            .join(', ');

        if (voucherAktif && kalkulasi.sumberPromo.includes(voucherAktif.kode)) {
            voucherTerpakai.add(voucherAktif.kode);
            simpanUsedVoucherStorage();
        }

        const waktuSekarang = new Date().toLocaleString('id-ID', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        const kodeAcak = 'JN-' + Math.floor(100000 + Math.random() * 900000);
        const dataPesananBaru = {
            kodeBooking: kodeAcak,
            waktuPesan: waktuSekarang,
            nama: inputNama.value.trim(),
            email: inputEmail.value.trim(),
            tanggal: inputTanggal.value || '-',
            destinasi: daftarNamaDestinasi,
            totalPax: kalkulasi.totalPengunjung,
            durasi: kalkulasi.jumlahHari,
            promo: kalkulasi.persenDiskon > 0 ? `${kalkulasi.sumberPromo} (${kalkulasi.persenDiskon}%)` : 'Tidak ada',
            total: kalkulasi.totalAkhir,
            status: 'Menunggu Konfirmasi'
        };

        riwayatPesanan.unshift(dataPesananBaru);
        simpanHistStorage();
        perbaruiBannerReward();

        // Otomatis kosongkan Rencana Saya & reset form setelah booking selesai
        resetRencanaDanAnggaran(false);
        el('formItinerary').reset();
        [inputNama, inputEmail, inputKonfirmasi].forEach(inp => {
            inp.classList.remove('input-success', 'input-error');
        });

        tutupOverlay(el('drawerBackdrop'));
        tampilkanTiketKonfirmasi(dataPesananBaru);
        tampilkanToast('E-Ticket berhasil diterbitkan & Rencana Saya telah dikosongkan!', 'ok');
    }
});

ambilDataDestinasi();
