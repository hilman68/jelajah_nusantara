'use strict';

const el = id => document.getElementById(id);
const formatRupiah = angka => 'Rp ' + angka.toLocaleString('id-ID');

const STORAGE_KEY_HIST = 'jelajahNusantara_Hist_V6';
const SESSION_ADMIN_KEY = 'jelajahNusantara_AdminAuth';
const ADMIN_PASSCODE = 'Admin123';

let daftarPesanan = [];

function tampilkanToast(pesan, tipe = 'ok') {
    const container = el('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${tipe}`;
    toast.textContent = pesan;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 250);
    }, 2800);
}

function muatDataPesanan() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_HIST) || '[]');
        daftarPesanan = Array.isArray(saved) ? saved : [];
    } catch (e) {
        daftarPesanan = [];
    }
}

function simpanDataPesanan() {
    localStorage.setItem(STORAGE_KEY_HIST, JSON.stringify(daftarPesanan));
}

function cekAutentikasiAdmin() {
    const isLoggedIn = sessionStorage.getItem(SESSION_ADMIN_KEY) === 'true';
    const gateEl = el('adminLoginGate');
    const dashEl = el('adminDashboard');
    const logoutBtn = el('btnLogoutAdmin');

    if (isLoggedIn) {
        gateEl.style.display = 'none';
        dashEl.hidden = false;
        dashEl.style.display = 'block';
        logoutBtn.hidden = false;
        muatDataPesanan();
        renderDashboardAdmin();
    } else {
        gateEl.style.display = 'grid';
        dashEl.hidden = true;
        dashEl.style.display = 'none';
        logoutBtn.hidden = true;
    }
}

function bukaModalVerifikasiAdmin(item) {
    const isConfirmed = item.status === 'Terkonfirmasi';
    const wadah = el('kontenDetailAdmin');

    wadah.innerHTML = `
        <div class="admin-detail-list">
            <div><strong>Kode Booking:</strong> <span class="booking-code-pill">${item.kodeBooking}</span></div>
            <div><strong>Waktu Pemesanan:</strong> ${item.waktuPesan || '-'}</div>
            <div><strong>Nama Pemesan:</strong> ${item.nama}</div>
            <div><strong>Email Pemesan:</strong> ${item.email}</div>
            <div><strong>Tanggal Wisata:</strong> ${item.tanggal} (${item.durasi} Hari)</div>
            <div><strong>Total Peserta:</strong> ${item.totalPax || '-'} Orang</div>
            <div><strong>Destinasi Dipesan:</strong> ${item.destinasi}</div>
            <div><strong>Promo Diterapkan:</strong> ${item.promo || 'Tidak ada'}</div>
            <div><strong>Total Tagihan:</strong> <strong>${formatRupiah(item.total)}</strong></div>
            <div>
                <strong>Status Saat Ini:</strong>
                <span class="status-badge ${isConfirmed ? 'status-confirmed' : 'status-pending'}">${item.status}</span>
            </div>
        </div>

        <button type="button" id="btnAksiKonfirmasiModal" class="btn-cta" style="background: ${isConfirmed ? '#64748B' : '#16A34A'};">
            ${isConfirmed ? 'Batalkan Konfirmasi (Kembali ke Menunggu)' : 'Konfirmasi Reservasi & Aktifkan E-Ticket'}
        </button>
    `;

    el('btnAksiKonfirmasiModal').addEventListener('click', () => {
        item.status = isConfirmed ? 'Menunggu Konfirmasi' : 'Terkonfirmasi';
        simpanDataPesanan();
        renderDashboardAdmin();
        tutupModalDetailAdmin();
        tampilkanToast(`Reservasi ${item.kodeBooking} diubah menjadi "${item.status}".`, 'ok');
    });

    const modal = el('modalDetailAdmin');
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
}

function tutupModalDetailAdmin() {
    const modal = el('modalDetailAdmin');
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
}

function renderDashboardAdmin() {
    const filterStatus = el('filterStatusAdmin').value;
    const tbody = el('tbodyRekap');
    tbody.replaceChildren();

    const totalTransaksi = daftarPesanan.length;
    const totalWisatawan = daftarPesanan.reduce((sum, item) => sum + (Number(item.totalPax) || 1), 0);
    const pesananTerkonfirmasi = daftarPesanan.filter(item => item.status === 'Terkonfirmasi').length;
    const totalOmzet = daftarPesanan.reduce((sum, item) => sum + (Number(item.total) || 0), 0);

    el('kpiTotalTransaksi').textContent = totalTransaksi;
    el('kpiTotalWisatawan').textContent = `${totalWisatawan} Orang`;
    el('kpiPesananTerkonfirmasi').textContent = pesananTerkonfirmasi;
    el('kpiTotalOmzet').textContent = formatRupiah(totalOmzet);

    const dataTampil = daftarPesanan.filter(item =>
        filterStatus === 'semua' || item.status === filterStatus
    );

    if (dataTampil.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td colspan="7" style="text-align:center; padding:28px; color:#64748B;">Belum ada data transaksi booking untuk ditampilkan.</td>`;
        tbody.appendChild(tr);
        return;
    }

    dataTampil.forEach(item => {
        const isConfirmed = item.status === 'Terkonfirmasi';
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><span class="booking-code-pill">${item.kodeBooking}</span></td>
            <td>${item.waktuPesan || '-'}</td>
            <td><strong>${item.nama}</strong><br><small style="color:#64748B;">${item.email}</small></td>
            <td>${item.tanggal}<br><small style="color:#64748B;">(${item.durasi} Hari)</small></td>
            <td><strong>${formatRupiah(item.total)}</strong></td>
            <td>
                <span class="status-badge ${isConfirmed ? 'status-confirmed' : 'status-pending'}">
                    ${item.status}
                </span>
            </td>
            <td>
                <div class="admin-action-btns">
                    <button type="button" class="btn-table-sm btn-view-detail">
                        ${isConfirmed ? 'Detail' : 'Lihat & Konfirmasi'}
                    </button>
                    <button type="button" class="btn-table-sm btn-delete-row">Hapus</button>
                </div>
            </td>
        `;

        tr.querySelector('.btn-view-detail').addEventListener('click', () => {
            bukaModalVerifikasiAdmin(item);
        });

        tr.querySelector('.btn-delete-row').addEventListener('click', () => {
            daftarPesanan = daftarPesanan.filter(p => p.kodeBooking !== item.kodeBooking);
            simpanDataPesanan();
            renderDashboardAdmin();
            tampilkanToast(`Data ${item.kodeBooking} berhasil dihapus.`, 'error');
        });

        tbody.appendChild(tr);
    });
}

function exportRekapKeCsv() {
    if (daftarPesanan.length === 0) {
        tampilkanToast('Belum ada data pesanan untuk di-export.', 'error');
        return;
    }

    const header = [
        'Kode Booking', 'Waktu Pesan', 'Nama Pemesan', 'Email',
        'Tanggal Wisata', 'Durasi (Hari)', 'Destinasi', 'Promo', 'Total Biaya (Rp)', 'Status'
    ];

    const rows = daftarPesanan.map(p => [
        p.kodeBooking,
        p.waktuPesan || '-',
        p.nama,
        p.email,
        p.tanggal,
        p.durasi,
        p.destinasi,
        p.promo || '-',
        p.total,
        p.status
    ]);

    const csvContent = [header, ...rows]
        .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
        .join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Rekap_Booking_Jelajah_Nusantara_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    tampilkanToast('File CSV rekap pesanan berhasil diunduh!', 'ok');
}

el('formLoginAdmin').addEventListener('submit', e => {
    e.preventDefault();
    const pass = el('inputPasscode').value.trim();
    const errEl = el('errPasscode');

    if (pass === ADMIN_PASSCODE) {
        errEl.style.display = 'none';
        sessionStorage.setItem(SESSION_ADMIN_KEY, 'true');
        cekAutentikasiAdmin();
    } else {
        errEl.textContent = 'Passcode salah! Gunakan passcode default: admin123';
        errEl.style.display = 'block';
    }
});

el('btnLogoutAdmin').addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_ADMIN_KEY);
    el('inputPasscode').value = '';
    cekAutentikasiAdmin();
});

el('btnTutupDetailAdmin').addEventListener('click', tutupModalDetailAdmin);
el('modalDetailAdmin').addEventListener('click', e => {
    if (e.target === el('modalDetailAdmin')) tutupModalDetailAdmin();
});

el('filterStatusAdmin').addEventListener('change', renderDashboardAdmin);
el('btnExportCsv').addEventListener('click', exportRekapKeCsv);

cekAutentikasiAdmin();
