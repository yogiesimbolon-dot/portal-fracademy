import React, { useState, useEffect } from 'react';
import {
    HardHat, UserCheck, UserX, Award, Users, FileSpreadsheet, Plus,
    Upload, Download, Search, RefreshCw, Eye, Edit2, Trash2, X,
    AlertCircle, ChevronLeft, ChevronRight, ChevronUp, ChevronDown,
    CheckCircle2, AlertTriangle
} from 'lucide-react';

const formatRupiah = (val) => {
    if (val === null || val === undefined || val === '') return '-';
    const num = Number(val);
    if (Number.isNaN(num)) return '-';
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(num);
};

const formatDecimal = (val) => {
    if (val === null || val === undefined || val === '') return '-';
    const num = Number(val);
    if (Number.isNaN(num)) return '-';
    return new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    }).format(num);
};

const MandorApp = () => {
    // Data State
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pagination, setPagination] = useState({
        current_page: 1,
        last_page: 1,
        per_page: 15,
        total: 0,
        from: 0,
        to: 0,
    });
    const [summary, setSummary] = useState({
        total: 0,
        aktif: 0,
        resign: 0,
        total_angkatan: 0,
    });
    const [filterOptions, setFilterOptions] = useState({
        tahun_angkatan: [],
        angkatan: [],
        penempatan: [],
        status: [],
        asal_rekrut: [],
        region: [],
        wilayah_kerja: [],
        jabatan: [],
    });

    // Query Params
    const [currentPage, setCurrentPage] = useState(1);
    const [perPage, setPerPage] = useState(15);
    const [sortBy, setSortBy] = useState('id');
    const [sortDirection, setSortDirection] = useState('asc');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedTahun, setSelectedTahun] = useState('all');
    const [selectedAngkatan, setSelectedAngkatan] = useState('all');
    const [selectedPenempatan, setSelectedPenempatan] = useState('all');
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [selectedAsal, setSelectedAsal] = useState('all');
    const [selectedRegion, setSelectedRegion] = useState('all');
    const [selectedWilayahKerja, setSelectedWilayahKerja] = useState('all');
    const [selectedJabatan, setSelectedJabatan] = useState('all');

    // UI Feedback
    const [toast, setToast] = useState(null);

    // Modals
    const [formModalOpen, setFormModalOpen] = useState(false);
    const [formMode, setFormMode] = useState('create'); // 'create' | 'edit'
    const [formData, setFormData] = useState({
        id: null,
        nama_lengkap: '',
        ttl: '',
        usia: '',
        asal_rekrut: '',
        wilayah: '',
        region: '',
        wilayah_kerja: '',
        penempatan: '',
        kebun_saat_ini: '',
        jabatan: '',
        jabatan_saat_ini: '',
        upah_kerja: '',
        hke: '',
        teknis: '',
        non_teknis: '',
        pendidikan: '',
        angkatan: '',
        tahun_angkatan: '',
        status: 'Aktif',
        tanggal_resign: '',
        alasan_resign: '',
        determinate: '',
        asal_kampus: '',
        keterangan: '',
    });
    const [formSubmitting, setFormSubmitting] = useState(false);
    const [formErrors, setFormErrors] = useState({});

    // Detail Modal
    const [detailModalOpen, setDetailModalOpen] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);

    // Import Modal
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [importFile, setImportFile] = useState(null);
    const [importMode, setImportMode] = useState('append'); // 'append' | 'replace'
    const [importLoading, setImportLoading] = useState(false);
    const [importResult, setImportResult] = useState(null);

    // Delete Modal
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    // Reset All Modal
    const [resetAllModalOpen, setResetAllModalOpen] = useState(false);
    const [resetLoading, setResetLoading] = useState(false);

    // CSRF Token
    const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');

    // Toast helper
    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    };

    // Fetch Data
    const fetchData = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                page: currentPage,
                per_page: perPage,
                sort_by: sortBy,
                sort_direction: sortDirection,
                search: searchQuery,
                tahun_angkatan: selectedTahun,
                angkatan: selectedAngkatan,
                penempatan: selectedPenempatan,
                status: selectedStatus,
                asal_rekrut: selectedAsal,
                region: selectedRegion,
                wilayah_kerja: selectedWilayahKerja,
                jabatan: selectedJabatan,
            });

            const res = await fetch(`/administrasi/mandor/api/data?${params.toString()}`);
            const result = await res.json();

            if (result.status === 'success') {
                setData(result.data || []);
                setPagination(result.meta || { current_page: 1, last_page: 1, per_page: 15, total: 0 });
                setSummary(result.summary || { total: 0, aktif: 0, resign: 0, total_angkatan: 0 });
                setFilterOptions(result.filters || {
                    tahun_angkatan: [],
                    angkatan: [],
                    penempatan: [],
                    status: [],
                    asal_rekrut: [],
                    region: [],
                    wilayah_kerja: [],
                    jabatan: [],
                });
            }
        } catch (err) {
            console.error('Error fetching mandor data:', err);
            showToast('Gagal memuat data Mandor', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [currentPage, perPage, sortBy, sortDirection, selectedTahun, selectedAngkatan, selectedPenempatan, selectedStatus, selectedAsal, selectedRegion, selectedWilayahKerja, selectedJabatan]);

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setCurrentPage(1);
        fetchData();
    };

    const handleResetFilters = () => {
        setSelectedTahun('all');
        setSelectedAngkatan('all');
        setSelectedPenempatan('all');
        setSelectedStatus('all');
        setSelectedAsal('all');
        setSelectedRegion('all');
        setSelectedWilayahKerja('all');
        setSelectedJabatan('all');
        setSearchQuery('');
        setCurrentPage(1);
    };

    const handleSort = (column) => {
        if (sortBy === column) {
            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setSortBy(column);
            setSortDirection('asc');
        }
    };

    // Open Create Form
    const handleOpenCreate = () => {
        setFormData({
            id: null,
            nama_lengkap: '',
            ttl: '',
            usia: '',
            asal_rekrut: '',
            wilayah: '',
            region: '',
            wilayah_kerja: '',
            penempatan: '',
            kebun_saat_ini: '',
            jabatan: '',
            jabatan_saat_ini: '',
            upah_kerja: '',
            hke: '',
            teknis: '',
            non_teknis: '',
            pendidikan: '',
            angkatan: '',
            tahun_angkatan: new Date().getFullYear(),
            status: 'Aktif',
            tanggal_resign: '',
            alasan_resign: '',
            determinate: '',
            asal_kampus: '',
            keterangan: '',
        });
        setFormErrors({});
        setFormMode('create');
        setFormModalOpen(true);
    };

    // Open Edit Form
    const handleOpenEdit = (item) => {
        setFormData({
            id: item.id,
            nama_lengkap: item.nama_lengkap || '',
            ttl: item.ttl || '',
            usia: item.usia || '',
            asal_rekrut: item.asal_rekrut || '',
            wilayah: item.wilayah || '',
            region: item.region || '',
            wilayah_kerja: item.wilayah_kerja || '',
            penempatan: item.penempatan || '',
            kebun_saat_ini: item.kebun_saat_ini || '',
            jabatan: item.jabatan || '',
            jabatan_saat_ini: item.jabatan_saat_ini || '',
            upah_kerja: item.upah_kerja ?? '',
            hke: item.hke ?? '',
            teknis: item.teknis ?? '',
            non_teknis: item.non_teknis ?? '',
            pendidikan: item.pendidikan || '',
            angkatan: item.angkatan || '',
            tahun_angkatan: item.tahun_angkatan || '',
            status: item.status || 'Aktif',
            tanggal_resign: item.tanggal_resign || '',
            alasan_resign: item.alasan_resign || '',
            determinate: item.determinate || '',
            asal_kampus: item.asal_kampus || '',
            keterangan: item.keterangan || '',
        });
        setFormErrors({});
        setFormMode('edit');
        setFormModalOpen(true);
    };

    // Submit Form
    const handleFormSubmit = async (e) => {
        e.preventDefault();
        setFormSubmitting(true);
        setFormErrors({});

        const url = formMode === 'create'
            ? '/administrasi/mandor/api/store'
            : `/administrasi/mandor/api/${formData.id}`;

        const method = formMode === 'create' ? 'POST' : 'PUT';

        try {
            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    'Accept': 'application/json',
                },
                body: JSON.stringify(formData),
            });

            const result = await res.json();

            if (res.ok && result.status === 'success') {
                showToast(result.message || 'Data berhasil disimpan', 'success');
                setFormModalOpen(false);
                fetchData();
            } else if (res.status === 422) {
                setFormErrors(result.errors || {});
                showToast('Periksa kembali inputan Anda', 'error');
            } else {
                showToast(result.message || 'Gagal menyimpan data', 'error');
            }
        } catch (err) {
            console.error('Error saving mandor:', err);
            showToast('Terjadi kesalahan jaringan', 'error');
        } finally {
            setFormSubmitting(false);
        }
    };

    // Delete Item
    const handleDeleteConfirm = async () => {
        if (!itemToDelete) return;
        setDeleteLoading(true);

        try {
            const res = await fetch(`/administrasi/mandor/api/${itemToDelete.id}`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': csrfToken || '',
                    'Accept': 'application/json',
                },
            });

            const result = await res.json();
            if (res.ok && result.status === 'success') {
                showToast(result.message || 'Data berhasil dihapus', 'success');
                setDeleteModalOpen(false);
                setItemToDelete(null);
                fetchData();
            } else {
                showToast(result.message || 'Gagal menghapus data', 'error');
            }
        } catch (err) {
            console.error('Error deleting mandor:', err);
            showToast('Terjadi kesalahan jaringan', 'error');
        } finally {
            setDeleteLoading(false);
        }
    };

    // Reset All Data
    const handleResetAllConfirm = async () => {
        setResetLoading(true);

        try {
            const res = await fetch('/administrasi/mandor/api/destroy-all', {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': csrfToken || '',
                    'Accept': 'application/json',
                },
            });

            const result = await res.json();
            if (res.ok && result.status === 'success') {
                showToast(result.message || 'Seluruh data berhasil dihapus', 'success');
                setResetAllModalOpen(false);
                fetchData();
            } else {
                showToast(result.message || 'Gagal mereset data', 'error');
            }
        } catch (err) {
            console.error('Error resetting all mandor:', err);
            showToast('Terjadi kesalahan jaringan', 'error');
        } finally {
            setResetLoading(false);
        }
    };

    // Import File
    const handleImportSubmit = async (e) => {
        e.preventDefault();
        if (!importFile) {
            showToast('Pilih file Excel/CSV terlebih dahulu', 'error');
            return;
        }

        setImportLoading(true);
        setImportResult(null);

        const bodyData = new FormData();
        bodyData.append('file', importFile);
        bodyData.append('mode', importMode);

        try {
            const res = await fetch('/administrasi/mandor/api/import', {
                method: 'POST',
                headers: {
                    'X-CSRF-TOKEN': csrfToken || '',
                    'Accept': 'application/json',
                },
                body: bodyData,
            });

            const result = await res.json();

            if (res.ok && result.status === 'success') {
                showToast(result.message || 'Data berhasil diimpor', 'success');
                setImportResult({
                    success: true,
                    message: result.message,
                    imported: result.data?.total_imported || 0,
                    errorsCount: result.data?.errors_count || 0,
                    errors: result.data?.errors || [],
                });
                fetchData();
            } else {
                setImportResult({
                    success: false,
                    message: result.message || 'Gagal mengimpor file',
                    errors: result.errors || [],
                });
            }
        } catch (err) {
            console.error('Error importing file:', err);
            setImportResult({
                success: false,
                message: 'Terjadi kesalahan sistem saat mengimpor',
            });
        } finally {
            setImportLoading(false);
        }
    };

    // Export Excel
    const handleExport = () => {
        const params = new URLSearchParams({
            search: searchQuery,
            tahun_angkatan: selectedTahun,
            angkatan: selectedAngkatan,
            penempatan: selectedPenempatan,
            status: selectedStatus,
            asal_rekrut: selectedAsal,
            region: selectedRegion,
            wilayah_kerja: selectedWilayahKerja,
            jabatan: selectedJabatan,
        });

        window.location.href = `/administrasi/mandor/api/export?${params.toString()}`;
    };

    // Download Template
    const handleDownloadTemplate = () => {
        window.location.href = '/administrasi/mandor/api/template';
    };

    return (
        <div className="space-y-6">
            {/* Toast Alert */}
            {toast && (
                <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm transition-all animate-in slide-in-from-top-2 ${
                    toast.type === 'success'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}>
                    {toast.type === 'success' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : (
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    )}
                    <span className="font-medium">{toast.message}</span>
                </div>
            )}

            {/* Header Banner - Matching Database Asisten Style */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div className="flex items-center gap-3 mb-1">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#4B6A34] flex items-center justify-center font-bold">
                            <HardHat className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-gray-900 tracking-tight">Database Mandor</h1>
                            <p className="text-xs text-gray-500 font-medium">Manajemen profil, riwayat angkatan, penempatan, dan status kepegawaian mandor</p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Template Excel */}
                    <button
                        type="button"
                        onClick={handleDownloadTemplate}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50 hover:border-gray-400 transition shadow-xs"
                        title="Unduh format template Excel untuk Database Mandor"
                    >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                        <span>Template Excel</span>
                    </button>

                    {/* Export Excel */}
                    <button
                        type="button"
                        onClick={handleExport}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50 hover:border-gray-400 transition shadow-xs"
                        title="Ekspor Data ke File Excel"
                    >
                        <Download className="w-4 h-4 text-gray-500" />
                        <span>Export Excel</span>
                    </button>

                    {/* Import Excel / CSV */}
                    <button
                        type="button"
                        onClick={() => {
                            setImportFile(null);
                            setImportResult(null);
                            setImportModalOpen(true);
                        }}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50 hover:border-gray-400 transition shadow-xs"
                    >
                        <Upload className="w-4 h-4 text-gray-500" />
                        <span>Import CSV</span>
                    </button>

                    {/* Hapus Semua Data */}
                    <button
                        type="button"
                        onClick={() => setResetAllModalOpen(true)}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-rose-300 text-sm font-semibold text-rose-600 hover:bg-rose-50 hover:border-rose-400 transition shadow-xs"
                        title="Hapus Seluruh Data Mandor"
                    >
                        <Trash2 className="w-4 h-4 text-rose-500" />
                        <span>Hapus Semua Data</span>
                    </button>

                    {/* Tambah Data */}
                    <button
                        type="button"
                        onClick={handleOpenCreate}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4B6A34] text-white text-sm font-semibold hover:bg-[#3D572A] transition shadow-xs"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Tambah Data</span>
                    </button>
                </div>
            </div>

            {/* KPI Summary Cards (4 Cards) - Identical to Image 2 Structure */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Total Database */}
                <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs">
                    <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">TOTAL DATABASE</span>
                        <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Users className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-gray-900">{summary.total?.toLocaleString('id-ID') || 0}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">Seluruh data mandor</p>
                </div>

                {/* 2. Aktif Bekerja / Eksis */}
                <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs">
                    <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">AKTIF BEKERJA / EKSIS</span>
                        <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <UserCheck className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-emerald-700">{summary.aktif?.toLocaleString('id-ID') || 0}</p>
                    <p className="text-[11px] text-emerald-600/70 mt-0.5">Status karyawan aktif</p>
                </div>

                {/* 3. Resign / PHK */}
                <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs">
                    <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-rose-600 uppercase tracking-wider">RESIGN / PHK</span>
                        <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                            <UserX className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-rose-700">{summary.resign?.toLocaleString('id-ID') || 0}</p>
                    <p className="text-[11px] text-rose-600/70 mt-0.5">Mandor Resign</p>
                </div>

                {/* 4. Total Angkatan */}
                <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs">
                    <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-amber-600 uppercase tracking-wider">TOTAL ANGKATAN</span>
                        <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <Award className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-bold text-amber-700">{summary.total_angkatan?.toLocaleString('id-ID') || 0}</p>
                    <p className="text-[11px] text-amber-600/70 mt-0.5">Jumlah batch / angkatan</p>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs space-y-3">
                <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                    <div className="relative flex-1">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari nama mandor, region, wilayah kerja, penempatan, kebun saat ini, asal rekrut, jabatan, kampus..."
                            className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4B6A34] focus:bg-white transition"
                        />
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="submit"
                            className="px-4 py-2 bg-gray-900 text-white rounded-xl text-sm font-semibold hover:bg-gray-800 transition"
                        >
                            Cari
                        </button>
                        {(searchQuery || selectedTahun !== 'all' || selectedAngkatan !== 'all' || selectedPenempatan !== 'all' || selectedStatus !== 'all' || selectedAsal !== 'all' || selectedRegion !== 'all' || selectedWilayahKerja !== 'all' || selectedJabatan !== 'all') && (
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="px-3 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 transition flex items-center gap-1.5"
                                title="Reset Filter"
                            >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Reset</span>
                            </button>
                        )}
                    </div>
                </form>

                {/* Dropdown Filters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-3 pt-2 border-t border-gray-100">
                    {/* Tahun Angkatan */}
                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Tahun Angkatan</label>
                        <select
                            value={selectedTahun}
                            onChange={(e) => {
                                setSelectedTahun(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-[#4B6A34] focus:outline-none"
                        >
                            <option value="all">Semua Tahun ({filterOptions.tahun_angkatan?.length || 0})</option>
                            {filterOptions.tahun_angkatan?.map((th) => (
                                <option key={th} value={th}>{th}</option>
                            ))}
                        </select>
                    </div>

                    {/* Angkatan */}
                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Angkatan</label>
                        <select
                            value={selectedAngkatan}
                            onChange={(e) => {
                                setSelectedAngkatan(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-[#4B6A34] focus:outline-none"
                        >
                            <option value="all">Semua Angkatan ({filterOptions.angkatan?.length || 0})</option>
                            {filterOptions.angkatan?.map((ang) => (
                                <option key={ang} value={ang}>{ang}</option>
                            ))}
                        </select>
                    </div>

                    {/* Penempatan */}
                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Penempatan</label>
                        <select
                            value={selectedPenempatan}
                            onChange={(e) => {
                                setSelectedPenempatan(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-[#4B6A34] focus:outline-none"
                        >
                            <option value="all">Semua Penempatan ({filterOptions.penempatan?.length || 0})</option>
                            {filterOptions.penempatan?.map((pen) => (
                                <option key={pen} value={pen}>{pen}</option>
                            ))}
                        </select>
                    </div>

                    {/* Status */}
                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Status</label>
                        <select
                            value={selectedStatus}
                            onChange={(e) => {
                                setSelectedStatus(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-[#4B6A34] focus:outline-none"
                        >
                            <option value="all">Semua Status</option>
                            <option value="Aktif">Aktif</option>
                            <option value="Resign">Resign</option>
                            {filterOptions.status?.filter(s => s !== 'Aktif' && s !== 'Resign').map((st) => (
                                <option key={st} value={st}>{st}</option>
                            ))}
                        </select>
                    </div>

                    {/* Asal Rekrut */}
                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Asal Rekrut</label>
                        <select
                            value={selectedAsal}
                            onChange={(e) => {
                                setSelectedAsal(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-[#4B6A34] focus:outline-none"
                        >
                            <option value="all">Semua Asal ({filterOptions.asal_rekrut?.length || 0})</option>
                            {filterOptions.asal_rekrut?.map((asl) => (
                                <option key={asl} value={asl}>{asl}</option>
                            ))}
                        </select>
                    </div>

                    {/* Region */}
                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Region</label>
                        <select
                            value={selectedRegion}
                            onChange={(e) => {
                                setSelectedRegion(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-[#4B6A34] focus:outline-none"
                        >
                            <option value="all">Semua Region ({filterOptions.region?.length || 0})</option>
                            {filterOptions.region?.map((reg) => (
                                <option key={reg} value={reg}>{reg}</option>
                            ))}
                        </select>
                    </div>

                    {/* Wilayah Kerja */}
                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Wilayah Kerja</label>
                        <select
                            value={selectedWilayahKerja}
                            onChange={(e) => {
                                setSelectedWilayahKerja(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-[#4B6A34] focus:outline-none"
                        >
                            <option value="all">Semua Wilayah Kerja ({filterOptions.wilayah_kerja?.length || 0})</option>
                            {filterOptions.wilayah_kerja?.map((wk) => (
                                <option key={wk} value={wk}>{wk}</option>
                            ))}
                        </select>
                    </div>

                    {/* Jabatan */}
                    <div>
                        <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Jabatan</label>
                        <select
                            value={selectedJabatan}
                            onChange={(e) => {
                                setSelectedJabatan(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="w-full px-3 py-1.5 bg-gray-50 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-[#4B6A34] focus:outline-none"
                        >
                            <option value="all">Semua Jabatan ({filterOptions.jabatan?.length || 0})</option>
                            {filterOptions.jabatan?.map((jbt) => (
                                <option key={jbt} value={jbt}>{jbt}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Data Table */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-[#F9FAFB] text-gray-700 font-bold uppercase tracking-wider text-[11px] border-b border-gray-200">
                            <tr>
                                <th className="py-3 px-3 w-12 text-center">NO</th>
                                <th
                                    className="py-3 px-4 cursor-pointer hover:bg-gray-100 transition-colors"
                                    onClick={() => handleSort('nama_lengkap')}
                                >
                                    <div className="flex items-center gap-1.5">
                                        <span>NAMA LENGKAP</span>
                                        {sortBy === 'nama_lengkap' && (
                                            sortDirection === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#4B6A34]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#4B6A34]" />
                                        )}
                                    </div>
                                </th>
                                <th className="py-3 px-3">TTL</th>
                                <th className="py-3 px-3 text-center">USIA</th>
                                <th className="py-3 px-3">ASAL REKRUT</th>
                                <th className="py-3 px-3">WILAYAH</th>
                                <th
                                    className="py-3 px-3 cursor-pointer hover:bg-gray-100 transition-colors whitespace-nowrap"
                                    onClick={() => handleSort('region')}
                                >
                                    <div className="flex items-center gap-1.5">
                                        <span>REGION</span>
                                        {sortBy === 'region' && (
                                            sortDirection === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#4B6A34]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#4B6A34]" />
                                        )}
                                    </div>
                                </th>
                                <th
                                    className="py-3 px-3 cursor-pointer hover:bg-gray-100 transition-colors whitespace-nowrap"
                                    onClick={() => handleSort('wilayah_kerja')}
                                >
                                    <div className="flex items-center gap-1.5">
                                        <span>WILAYAH KERJA</span>
                                        {sortBy === 'wilayah_kerja' && (
                                            sortDirection === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#4B6A34]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#4B6A34]" />
                                        )}
                                    </div>
                                </th>
                                <th className="py-3 px-3">PENEMPATAN</th>
                                <th className="py-3 px-3 whitespace-nowrap">KEBUN SAAT INI</th>
                                <th className="py-3 px-3">JABATAN</th>
                                <th className="py-3 px-3 whitespace-nowrap">JABATAN SAAT INI</th>
                                <th className="py-3 px-3 whitespace-nowrap text-right">UPAH KERJA</th>
                                <th className="py-3 px-3 whitespace-nowrap text-center">HKE</th>
                                <th
                                    className="py-3 px-3 cursor-pointer hover:bg-gray-100 transition-colors whitespace-nowrap text-center"
                                    onClick={() => handleSort('teknis')}
                                >
                                    <div className="flex items-center justify-center gap-1.5">
                                        <span>TEKNIS</span>
                                        {sortBy === 'teknis' && (
                                            sortDirection === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#4B6A34]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#4B6A34]" />
                                        )}
                                    </div>
                                </th>
                                <th
                                    className="py-3 px-3 cursor-pointer hover:bg-gray-100 transition-colors whitespace-nowrap text-center"
                                    onClick={() => handleSort('non_teknis')}
                                >
                                    <div className="flex items-center justify-center gap-1.5">
                                        <span>NON TEKNIS</span>
                                        {sortBy === 'non_teknis' && (
                                            sortDirection === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-[#4B6A34]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#4B6A34]" />
                                        )}
                                    </div>
                                </th>
                                <th className="py-3 px-3">PENDIDIKAN</th>
                                <th className="py-3 px-3">ANGKATAN</th>
                                <th className="py-3 px-3 text-center">TAHUN</th>
                                <th className="py-3 px-3 text-center">STATUS</th>
                                <th className="py-3 px-3 whitespace-nowrap">TGL RESIGN</th>
                                <th className="py-3 px-3 whitespace-nowrap">ALASAN RESIGN</th>
                                <th className="py-3 px-3">DETERMINATE</th>
                                <th className="py-3 px-3">ASAL KAMPUS</th>
                                <th className="py-3 px-4 text-center w-28">AKSI</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan="25" className="py-12 text-center text-gray-500">
                                        <div className="flex items-center justify-center gap-2">
                                            <RefreshCw className="w-5 h-5 animate-spin text-[#4B6A34]" />
                                            <span>Memuat data mandor...</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : data.length === 0 ? (
                                <tr>
                                    <td colSpan="25" className="py-12 text-center text-gray-400">
                                        <div className="flex flex-col items-center justify-center gap-2">
                                            <AlertCircle className="w-8 h-8 text-gray-300" />
                                            <p className="font-semibold text-gray-600">Tidak ada data Mandor yang ditemukan.</p>
                                            <p className="text-[11px] text-gray-400">Silakan tambahkan data baru atau impor dari file Excel / CSV.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                data.map((item, index) => {
                                    const isAktif = (item.status || '').toLowerCase() === 'aktif';
                                    const isResign = (item.status || '').toLowerCase() === 'resign';

                                    return (
                                        <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                                            <td className="py-3 px-3 text-center font-medium text-gray-400">
                                                {item.no || (pagination.from ? pagination.from + index : index + 1)}
                                            </td>
                                            <td className="py-3 px-4 font-semibold text-gray-900 whitespace-nowrap">
                                                {item.nama_lengkap}
                                            </td>
                                            <td className="py-3 px-3 text-gray-600 whitespace-nowrap">
                                                {item.ttl || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-center font-medium text-gray-700">
                                                {item.usia ? `${item.usia} thn` : '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-600 whitespace-nowrap">
                                                {item.asal_rekrut || '-'}
                                            </td>
                                            <td className="py-3 px-3 whitespace-nowrap">
                                                {item.wilayah ? (
                                                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                                        {item.wilayah}
                                                    </span>
                                                ) : '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-700 whitespace-nowrap font-medium">
                                                {item.region || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-700 whitespace-nowrap font-medium">
                                                {item.wilayah_kerja || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-700 whitespace-nowrap font-medium">
                                                {item.penempatan || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                                                {item.kebun_saat_ini || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-600 whitespace-nowrap">
                                                {item.jabatan || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-700 whitespace-nowrap">
                                                {item.jabatan_saat_ini || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-700 font-medium whitespace-nowrap text-right tabular-nums">
                                                {formatRupiah(item.upah_kerja)}
                                            </td>
                                            <td className="py-3 px-3 text-center font-medium text-gray-700 tabular-nums">
                                                {item.hke !== null && item.hke !== undefined && item.hke !== '' ? item.hke : '-'}
                                            </td>
                                            <td className="py-3 px-3 text-center font-medium text-gray-700 tabular-nums whitespace-nowrap">
                                                {formatDecimal(item.teknis)}
                                            </td>
                                            <td className="py-3 px-3 text-center font-medium text-gray-700 tabular-nums whitespace-nowrap">
                                                {formatDecimal(item.non_teknis)}
                                            </td>
                                            <td className="py-3 px-3 text-gray-600">
                                                {item.pendidikan || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-700 font-medium whitespace-nowrap">
                                                {item.angkatan || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-center text-gray-600">
                                                {item.tahun_angkatan || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-center whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                                    isAktif
                                                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                                        : isResign
                                                        ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                                        : 'bg-gray-100 text-gray-600 border border-gray-200'
                                                }`}>
                                                    {item.status || 'Aktif'}
                                                </span>
                                            </td>
                                            <td className="py-3 px-3 text-gray-500 whitespace-nowrap">
                                                {item.tanggal_resign || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-600 max-w-[220px] truncate" title={item.alasan_resign || ''}>
                                                {item.alasan_resign || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-600 whitespace-nowrap">
                                                {item.determinate || '-'}
                                            </td>
                                            <td className="py-3 px-3 text-gray-600 whitespace-nowrap">
                                                {item.asal_kampus || '-'}
                                            </td>
                                            <td className="py-3 px-4 text-center">
                                                <div className="flex items-center justify-center gap-1">
                                                    {/* Detail */}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedItem(item);
                                                            setDetailModalOpen(true);
                                                        }}
                                                        className="px-2.5 py-1 bg-emerald-50 text-[#4B6A34] hover:bg-emerald-100 font-bold text-[11px] rounded-lg transition inline-flex items-center gap-1 border border-emerald-200"
                                                        title="Lihat Detail Kartu"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" />
                                                        <span>Detail</span>
                                                    </button>
                                                    {/* Edit */}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenEdit(item)}
                                                        className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition"
                                                        title="Edit Data"
                                                    >
                                                        <Edit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                    {/* Delete */}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setItemToDelete(item);
                                                            setDeleteModalOpen(true);
                                                        }}
                                                        className="p-1 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition"
                                                        title="Hapus Data"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls - Identical to Database Asisten */}
                <div className="px-5 py-3.5 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600 flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                        <span>Menampilkan</span>
                        <select
                            value={perPage}
                            onChange={(e) => {
                                setPerPage(Number(e.target.value));
                                setCurrentPage(1);
                            }}
                            className="px-2 py-1 border border-gray-300 rounded-lg focus:outline-none focus:border-[#4B6A34] bg-white font-medium text-xs"
                        >
                            <option value="10">10</option>
                            <option value="15">15</option>
                            <option value="25">25</option>
                            <option value="50">50</option>
                            <option value="100">100</option>
                        </select>
                        <span>dari <span className="font-bold text-gray-900">{pagination.total}</span> data</span>
                    </div>

                    {pagination.last_page > 1 ? (
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                disabled={pagination.current_page <= 1 || loading}
                                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                                className="px-2.5 py-1 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent font-medium transition inline-flex items-center gap-1"
                            >
                                <ChevronLeft className="w-3.5 h-3.5" />
                                <span>Sebelumnya</span>
                            </button>

                            <span className="px-2 font-mono font-bold text-gray-700">
                                {pagination.current_page} / {pagination.last_page}
                            </span>

                            <button
                                type="button"
                                disabled={pagination.current_page >= pagination.last_page || loading}
                                onClick={() => setCurrentPage(prev => Math.min(pagination.last_page, prev + 1))}
                                className="px-2.5 py-1 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent font-medium transition inline-flex items-center gap-1"
                            >
                                <span>Berikutnya</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    ) : (
                        <div className="text-gray-400 text-xs">
                            Halaman 1 dari 1
                        </div>
                    )}
                </div>
            </div>

            {/* MODAL: Tambah / Edit Mandor */}
            {formModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-in fade-in">
                    <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100 flex flex-col">
                        <div className="flex items-center justify-between p-5 border-b border-gray-100 sticky top-0 bg-white z-10">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-emerald-50 text-[#4B6A34] rounded-xl">
                                    <HardHat className="w-5 h-5" />
                                </div>
                                <h3 className="font-bold text-gray-900">
                                    {formMode === 'create' ? 'Tambah Data Mandor Baru' : 'Edit Data Mandor'}
                                </h3>
                            </div>
                            <button
                                onClick={() => setFormModalOpen(false)}
                                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
                            {/* Nama Lengkap */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Nama Lengkap <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={formData.nama_lengkap}
                                    onChange={(e) => setFormData({ ...formData, nama_lengkap: e.target.value })}
                                    placeholder="Contoh: Budi Santoso"
                                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                />
                                {formErrors.nama_lengkap && (
                                    <p className="text-[11px] text-rose-600 mt-1">{formErrors.nama_lengkap[0]}</p>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* TTL */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Tempat, Tanggal Lahir (TTL)
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.ttl}
                                        onChange={(e) => setFormData({ ...formData, ttl: e.target.value })}
                                        placeholder="Contoh: Medan, 15-04-1996"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>

                                {/* Usia */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Usia (Tahun)
                                    </label>
                                    <input
                                        type="number"
                                        min="15"
                                        max="100"
                                        value={formData.usia}
                                        onChange={(e) => setFormData({ ...formData, usia: e.target.value })}
                                        placeholder="Contoh: 28"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                {/* Asal Rekrut */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Asal Rekrut
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.asal_rekrut}
                                        onChange={(e) => setFormData({ ...formData, asal_rekrut: e.target.value })}
                                        placeholder="Contoh: Medan / Pontianak"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>

                                {/* Wilayah */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Wilayah
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.wilayah}
                                        onChange={(e) => setFormData({ ...formData, wilayah: e.target.value })}
                                        placeholder="SUMATERA / KALBAR / NON SUMATERA"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>

                                {/* Region */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Region
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.region}
                                        onChange={(e) => setFormData({ ...formData, region: e.target.value })}
                                        placeholder="Contoh: Riau / Kalbar / Kaltim"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                    {formErrors.region && (
                                        <p className="text-[11px] text-rose-600 mt-1">{formErrors.region[0]}</p>
                                    )}
                                </div>

                                {/* Wilayah Kerja */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Wilayah Kerja
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.wilayah_kerja}
                                        onChange={(e) => setFormData({ ...formData, wilayah_kerja: e.target.value })}
                                        placeholder="Contoh: Wilayah I / Wilayah II"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                    {formErrors.wilayah_kerja && (
                                        <p className="text-[11px] text-rose-600 mt-1">{formErrors.wilayah_kerja[0]}</p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Penempatan */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Penempatan
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.penempatan}
                                        onChange={(e) => setFormData({ ...formData, penempatan: e.target.value })}
                                        placeholder="Contoh: USP / MKSS"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>

                                {/* Kebun Saat Ini */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Kebun Saat Ini
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.kebun_saat_ini}
                                        onChange={(e) => setFormData({ ...formData, kebun_saat_ini: e.target.value })}
                                        placeholder="Contoh: Kebun Sei Rampah"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Jabatan */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Jabatan
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.jabatan}
                                        onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })}
                                        placeholder="Contoh: Mandor Panen / Mandor Rawat"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>

                                {/* Jabatan Saat Ini */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Jabatan Saat Ini
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.jabatan_saat_ini}
                                        onChange={(e) => setFormData({ ...formData, jabatan_saat_ini: e.target.value })}
                                        placeholder="Contoh: Mandor Panen / Asisten Lapangan"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                {/* Upah Kerja */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Upah Kerja (Rp)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        value={formData.upah_kerja}
                                        onChange={(e) => setFormData({ ...formData, upah_kerja: e.target.value })}
                                        placeholder="Contoh: 5000000"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                    {formErrors.upah_kerja && (
                                        <p className="text-[11px] text-rose-600 mt-1">{formErrors.upah_kerja[0]}</p>
                                    )}
                                </div>

                                {/* HKE */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        HKE (Hari Kerja Efektif)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={formData.hke}
                                        onChange={(e) => setFormData({ ...formData, hke: e.target.value })}
                                        placeholder="Contoh: 25"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                    {formErrors.hke && (
                                        <p className="text-[11px] text-rose-600 mt-1">{formErrors.hke[0]}</p>
                                    )}
                                </div>

                                {/* Pendidikan */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Pendidikan
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.pendidikan}
                                        onChange={(e) => setFormData({ ...formData, pendidikan: e.target.value })}
                                        placeholder="Contoh: SMA / SMK / D3 / S1"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Teknis */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Teknis
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        value={formData.teknis}
                                        onChange={(e) => setFormData({ ...formData, teknis: e.target.value })}
                                        placeholder="Contoh: 85.5"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                    {formErrors.teknis && (
                                        <p className="text-[11px] text-rose-600 mt-1">{formErrors.teknis[0]}</p>
                                    )}
                                </div>

                                {/* Non Teknis */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Non Teknis
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        value={formData.non_teknis}
                                        onChange={(e) => setFormData({ ...formData, non_teknis: e.target.value })}
                                        placeholder="Contoh: 82.0"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                    {formErrors.non_teknis && (
                                        <p className="text-[11px] text-rose-600 mt-1">{formErrors.non_teknis[0]}</p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Angkatan */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Angkatan
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.angkatan}
                                        onChange={(e) => setFormData({ ...formData, angkatan: e.target.value })}
                                        placeholder="Contoh: PMT I / Batch 1"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>

                                {/* Tahun Angkatan */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Tahun Angkatan
                                    </label>
                                    <input
                                        type="number"
                                        value={formData.tahun_angkatan}
                                        onChange={(e) => setFormData({ ...formData, tahun_angkatan: e.target.value })}
                                        placeholder="Contoh: 2024"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Status */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Status
                                    </label>
                                    <select
                                        value={formData.status}
                                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[#4B6A34] bg-white"
                                    >
                                        <option value="Aktif">Aktif</option>
                                        <option value="Resign">Resign</option>
                                    </select>
                                </div>

                                {/* Tanggal Resign */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Tanggal Resign (opsional)
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.tanggal_resign}
                                        onChange={(e) => setFormData({ ...formData, tanggal_resign: e.target.value })}
                                        placeholder="Contoh: 2024-10-15"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>
                            </div>

                            {/* Alasan Resign */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Alasan Resign (opsional)
                                </label>
                                <textarea
                                    rows="2"
                                    value={formData.alasan_resign}
                                    onChange={(e) => setFormData({ ...formData, alasan_resign: e.target.value })}
                                    placeholder="Contoh: Mengundurkan diri / Pindah domisili"
                                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Determinate */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Determinate
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.determinate}
                                        onChange={(e) => setFormData({ ...formData, determinate: e.target.value })}
                                        placeholder="Contoh: PKWT"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>

                                {/* Asal Kampus / Sekolah */}
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Asal Kampus / Sekolah
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.asal_kampus}
                                        onChange={(e) => setFormData({ ...formData, asal_kampus: e.target.value })}
                                        placeholder="Contoh: SMA Negeri 1 Medan"
                                        className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                    />
                                </div>
                            </div>

                            {/* Keterangan */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                    Keterangan
                                </label>
                                <textarea
                                    rows="2"
                                    value={formData.keterangan}
                                    onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })}
                                    placeholder="Catatan tambahan (opsional)"
                                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4B6A34]/20 focus:border-[#4B6A34]"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setFormModalOpen(false)}
                                    className="px-4 py-2 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-xl transition-colors"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={formSubmitting}
                                    className="px-5 py-2 text-xs font-semibold text-white bg-[#4B6A34] hover:bg-[#3D572A] rounded-xl transition-colors disabled:opacity-60 flex items-center gap-2"
                                >
                                    {formSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                                    <span>{formMode === 'create' ? 'Simpan Mandor' : 'Perbarui Data'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: Detail Mandor */}
            {detailModalOpen && selectedItem && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-in fade-in">
                    <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100">
                        <div className="flex items-center justify-between p-5 border-b border-gray-100 sticky top-0 bg-white z-10">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-emerald-50 text-[#4B6A34] rounded-xl">
                                    <HardHat className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-gray-900">{selectedItem.nama_lengkap}</h3>
                                    <p className="text-xs text-gray-500">{selectedItem.jabatan || 'Mandor'} • {selectedItem.penempatan || '-'}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setDetailModalOpen(false)}
                                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 space-y-4 text-xs">
                            <div className="grid grid-cols-2 gap-3 p-4 bg-gray-50 rounded-xl border border-gray-100">
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Status</span>
                                    <span className={`inline-flex items-center px-2 py-0.5 mt-0.5 rounded-full font-semibold ${
                                        (selectedItem.status || '').toLowerCase() === 'aktif'
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : 'bg-rose-100 text-rose-800'
                                    }`}>
                                        {selectedItem.status || 'Aktif'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Tanggal Resign</span>
                                    <span className="font-medium text-gray-800">{selectedItem.tanggal_resign || '-'}</span>
                                </div>
                                <div className="col-span-2">
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Alasan Resign</span>
                                    <span className="font-medium text-gray-800">{selectedItem.alasan_resign || '-'}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">TTL</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.ttl || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Usia</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.usia ? `${selectedItem.usia} Tahun` : '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Asal Rekrut</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.asal_rekrut || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Wilayah</span>
                                    <span className="font-semibold text-blue-700">{selectedItem.wilayah || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Region</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.region || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Wilayah Kerja</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.wilayah_kerja || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Penempatan</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.penempatan || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Kebun Saat Ini</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.kebun_saat_ini || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Jabatan</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.jabatan || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Jabatan Saat Ini</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.jabatan_saat_ini || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Upah Kerja</span>
                                    <span className="font-semibold text-emerald-700">{formatRupiah(selectedItem.upah_kerja)}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">HKE</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.hke !== null && selectedItem.hke !== undefined && selectedItem.hke !== '' ? `${selectedItem.hke} Hari` : '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Teknis</span>
                                    <span className="font-semibold text-gray-900">{formatDecimal(selectedItem.teknis)}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Non Teknis</span>
                                    <span className="font-semibold text-gray-900">{formatDecimal(selectedItem.non_teknis)}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Pendidikan</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.pendidikan || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Asal Kampus / Sekolah</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.asal_kampus || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Angkatan / Batch</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.angkatan || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Tahun Angkatan</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.tahun_angkatan || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Determinate</span>
                                    <span className="font-semibold text-gray-900">{selectedItem.determinate || '-'}</span>
                                </div>
                            </div>

                            {selectedItem.keterangan && (
                                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                                    <span className="text-gray-400 block text-[10px] uppercase font-bold mb-1">Keterangan</span>
                                    <p className="text-gray-700">{selectedItem.keterangan}</p>
                                </div>
                            )}

                            <div className="pt-3 border-t border-gray-100 flex justify-end">
                                <button
                                    onClick={() => setDetailModalOpen(false)}
                                    className="px-4 py-2 text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-xl transition-colors"
                                >
                                    Tutup
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Import Excel / CSV */}
            {importModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
                    <div className="bg-white rounded-3xl max-w-xl w-full border border-gray-200 shadow-2xl overflow-hidden">
                        <div className="p-6 pb-0 flex items-start justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                                    <Upload className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-gray-900">Import Data dari Excel / CSV</h2>
                                    <p className="text-xs text-gray-400">Mendukung file .xlsx, .xls, atau .csv (25 kolom master)</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setImportModalOpen(false)}
                                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center transition"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleImportSubmit} className="p-6 space-y-4">
                            {/* Download Template Banner */}
                            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />
                                    <div>
                                        <p className="text-xs font-bold text-gray-900">Belum punya format file?</p>
                                        <p className="text-[11px] text-gray-500">Unduh template Excel siap isi dengan contoh data.</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={handleDownloadTemplate}
                                        className="px-2.5 py-1.5 bg-[#4B6A34] hover:bg-[#3d562a] text-white text-xs font-semibold rounded-lg shadow-2xs transition flex items-center gap-1"
                                        title="Unduh Template Excel Mandor"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>Template Excel</span>
                                    </button>
                                </div>
                            </div>

                            {/* File Drag/Drop Input */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Pilih File Excel / CSV</label>
                                <input
                                    type="file"
                                    accept=".csv,.txt,.xlsx,.xls"
                                    onChange={(e) => {
                                        setImportFile(e.target.files[0] || null);
                                        setImportResult(null);
                                    }}
                                    className="w-full text-xs text-gray-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-[#4B6A34] hover:file:bg-emerald-100 cursor-pointer border border-gray-300 rounded-xl p-2 bg-gray-50"
                                />
                            </div>

                            {/* Mode Selection */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Mode Import</label>
                                <div className="grid grid-cols-2 gap-3">
                                    <label className={`p-3 rounded-xl border cursor-pointer text-xs transition ${
                                        importMode === 'append' ? 'border-[#4B6A34] bg-emerald-50/50 text-[#4B6A34] font-semibold' : 'border-gray-200 text-gray-600'
                                    }`}>
                                        <input
                                            type="radio"
                                            name="importMode"
                                            value="append"
                                            checked={importMode === 'append'}
                                            onChange={() => setImportMode('append')}
                                            className="mr-2"
                                        />
                                        <span>Tambah Data (Append)</span>
                                        <p className="text-[10px] text-gray-400 mt-1 font-normal">Menambahkan baris tanpa menghapus data yang ada</p>
                                    </label>

                                    <label className={`p-3 rounded-xl border cursor-pointer text-xs transition ${
                                        importMode === 'replace' ? 'border-rose-500 bg-rose-50/50 text-rose-700 font-semibold' : 'border-gray-200 text-gray-600'
                                    }`}>
                                        <input
                                            type="radio"
                                            name="importMode"
                                            value="replace"
                                            checked={importMode === 'replace'}
                                            onChange={() => setImportMode('replace')}
                                            className="mr-2"
                                        />
                                        <span>Timpa Semua (Replace)</span>
                                        <p className="text-[10px] text-gray-400 mt-1 font-normal">Menghapus seluruh data lama dan mengganti dengan CSV baru</p>
                                    </label>
                                </div>
                            </div>

                            {/* Result Summary */}
                            {importResult && (
                                <div className={`p-3.5 rounded-xl border text-xs ${
                                    importResult.success
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                        : 'bg-rose-50 border-rose-200 text-rose-800'
                                }`}>
                                    <div className="flex items-center gap-2 font-bold mb-1">
                                        {importResult.success ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
                                        <span>{importResult.message}</span>
                                    </div>
                                    {importResult.errors && importResult.errors.length > 0 && (
                                        <div className="mt-2 text-[11px] max-h-32 overflow-y-auto space-y-1">
                                            <p className="font-semibold text-rose-700">Detail Baris Bermasalah:</p>
                                            {importResult.errors.slice(0, 5).map((err, i) => (
                                                <p key={i} className="text-gray-600">Baris {err.row}: {err.reason}</p>
                                            ))}
                                            {importResult.errors.length > 5 && (
                                                <p className="text-gray-400">... dan {importResult.errors.length - 5} baris lainnya</p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Buttons */}
                            <div className="pt-2 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setImportModalOpen(false)}
                                    className="px-4 py-2 border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 hover:bg-gray-50 transition"
                                >
                                    Tutup
                                </button>
                                <button
                                    type="submit"
                                    disabled={!importFile || importLoading}
                                    className="px-5 py-2 bg-[#4B6A34] text-white rounded-xl text-xs font-bold hover:bg-[#3D572A] disabled:opacity-40 transition flex items-center gap-1.5"
                                >
                                    {importLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                                    <span>Mulai Import</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: Konfirmasi Hapus Data Tunggal */}
            {deleteModalOpen && itemToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-in fade-in">
                    <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center shadow-2xl border border-gray-100">
                        <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <Trash2 className="w-6 h-6" />
                        </div>
                        <h3 className="font-bold text-gray-900 text-base">Hapus Data Mandor?</h3>
                        <p className="text-xs text-gray-500 mt-1 mb-6">
                            Apakah Anda yakin ingin menghapus data <strong>{itemToDelete.nama_lengkap}</strong>? Tindakan ini tidak dapat dibatalkan.
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setDeleteModalOpen(false)}
                                className="flex-1 px-4 py-2 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
                            >
                                Batal
                            </button>
                            <button
                                onClick={handleDeleteConfirm}
                                disabled={deleteLoading}
                                className="flex-1 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors disabled:opacity-50"
                            >
                                {deleteLoading ? 'Menghapus...' : 'Ya, Hapus'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Konfirmasi Reset Semua Data */}
            {resetAllModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-2xs animate-in fade-in">
                    <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center shadow-2xl border border-rose-100">
                        <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <AlertTriangle className="w-6 h-6" />
                        </div>
                        <h3 className="font-bold text-gray-900 text-base">Hapus Seluruh Database Mandor?</h3>
                        <p className="text-xs text-gray-500 mt-1 mb-6">
                            Peringatan: Seluruh data mandor yang tersimpan akan dikosongkan. Pastikan Anda sudah mengekspor data cadangan sebelum melanjutkan.
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setResetAllModalOpen(false)}
                                className="flex-1 px-4 py-2 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
                            >
                                Batal
                            </button>
                            <button
                                onClick={handleResetAllConfirm}
                                disabled={resetLoading}
                                className="flex-1 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors disabled:opacity-50"
                            >
                                {resetLoading ? 'Mereset...' : 'Ya, Kosongkan Semua'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MandorApp;
