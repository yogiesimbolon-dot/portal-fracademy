import React, { useState, useEffect, useMemo } from 'react';
import {
    BarChart,
    Bar,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    ComposedChart,
    ScatterChart,
    Scatter,
    ZAxis,
    ReferenceArea,
    ReferenceLine,
    LabelList
} from 'recharts';
import {
    HardHat,
    Users,
    UserCheck,
    UserX,
    TrendingUp,
    MapPin,
    GraduationCap,
    Filter,
    RefreshCw,
    Building2,
    Layers,
    Award,
    Briefcase,
    Wallet,
    ChevronLeft,
    ChevronRight,
    Target,
    Search,
    Calendar,
    AlertCircle
} from 'lucide-react';
import ExcelFilterDropdown from './Components/ExcelFilterDropdown.jsx';

const TABS = [
    { id: 'pt', label: 'Exist Vs Resign : PT', icon: Building2 },
    { id: 'angkatan', label: 'Exist Vs Resign : Angkatan', icon: Layers },
    { id: 'pendidikan', label: 'Exist Vs Resign : Pendidikan', icon: GraduationCap },
    { id: 'daerah', label: 'Exist Vs Resign : Asal Daerah', icon: MapPin },
    { id: 'jabatan', label: 'Exist Vs Resign : Jabatan', icon: Briefcase },
    { id: 'resign', label: 'Mandor Resign', icon: UserX },
    { id: 'pendapatan', label: 'Pendapatan Mandor', icon: Wallet },
    { id: 'competency', label: 'Competency Mapping', icon: Target },
    { id: 'usia', label: 'Demografi Usia', icon: Users },
];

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

const formatAvgHke = (val) => {
    if (val === null || val === undefined || val === '') return '-';
    const num = Number(val);
    if (Number.isNaN(num)) return '-';
    return Number.isInteger(num) ? `${num}` : num.toFixed(1);
};

export default function MonitoringMandorApp() {
    const [activeTab, setActiveTab] = useState('pt');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [data, setData] = useState(null);

    // Filter states
    const [selectedYears, setSelectedYears] = useState([]);
    const [selectedRegions, setSelectedRegions] = useState([]);
    const [eduFilterLevel, setEduFilterLevel] = useState('D1/D4'); // for tab 3 chart

    // Fetch analytical data from backend based on global selected years & regions
    const fetchData = async (yearsToFetch = null, regionsToFetch = null) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams();
            if (yearsToFetch && yearsToFetch.length > 0) {
                params.append('years', yearsToFetch.join(','));
            }
            const knownRegions = data?.meta?.available_regions || [];
            if (regionsToFetch && regionsToFetch.length > 0 && (knownRegions.length === 0 || regionsToFetch.length < knownRegions.length)) {
                params.append('regions', regionsToFetch.join(','));
            }

            const res = await fetch(`/administrasi/monitoring-mandor/api/data?${params.toString()}`, {
                headers: {
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                }
            });

            if (!res.ok) {
                throw new Error(`Gagal memuat data (HTTP ${res.status})`);
            }

            const json = await res.json();
            if (json.success) {
                setData(json);
                setSelectedYears(json.meta.selected_years || []);
                setSelectedRegions(json.meta.selected_regions || []);
            } else {
                throw new Error(json.message || 'Gagal memproses data');
            }
        } catch (err) {
            console.error(err);
            setError(err.message || 'Terjadi kesalahan sistem');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // Quick Year & Region Presets
    const availableYears = data?.meta?.available_years || [];
    const availableRegions = data?.meta?.available_regions || [];
    const isRegionFiltered = availableRegions.length > 0 && selectedRegions.length > 0 && selectedRegions.length < availableRegions.length;

    const handleApplyYears = (newYears) => {
        setSelectedYears(newYears);
        fetchData(newYears, selectedRegions);
    };

    const handleSelectAllYears = () => {
        setSelectedYears(availableYears);
        fetchData(availableYears, selectedRegions);
    };

    const handleSelectLast3Years = () => {
        const last3 = availableYears.slice(-3);
        setSelectedYears(last3);
        fetchData(last3, selectedRegions);
    };

    const handleApplyRegions = (newRegions) => {
        setSelectedRegions(newRegions);
        fetchData(selectedYears, newRegions);
    };

    const handleSelectAllRegions = () => {
        setSelectedRegions(availableRegions);
        fetchData(selectedYears, availableRegions);
    };

    // Custom Tooltip for Dual-Axis Combo Charts
    const CustomComboTooltip = ({ active, payload, label }) => {
        if (!active || !payload || !payload.length) return null;
        return (
            <div className="bg-white p-3 border border-slate-200 rounded-lg shadow-lg text-xs space-y-1 z-50">
                <div className="font-bold text-slate-800 border-b border-slate-100 pb-1 mb-1">{label}</div>
                {payload.map((entry, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-4">
                        <span className="flex items-center gap-1.5 font-medium" style={{ color: entry.color }}>
                            <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: entry.color }} />
                            {entry.name}:
                        </span>
                        <span className="font-semibold text-slate-700">
                            {entry.dataKey.startsWith('pct_') ? `${entry.value}%` : entry.value}
                        </span>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className="space-y-6">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-xs">
                <div>
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                            <TrendingUp className="w-5 h-5 text-emerald-600" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Monitoring Mandor</h1>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Analisis dinamik retensi, kelulusan, dan status exist vs resign mandor dari database.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        onClick={() => fetchData(selectedYears, selectedRegions)}
                        disabled={loading}
                        className="inline-flex items-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
                        title="Segarkan Data"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        <span>Refresh</span>
                    </button>
                    <a
                        href="/administrasi/mandor"
                        className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 rounded-xl text-xs font-semibold shadow-xs transition-all"
                    >
                        <HardHat className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Ke Database Mandor</span>
                    </a>
                </div>
            </div>

            {/* Top KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
                    <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Mandor</div>
                        <div className="text-2xl font-extrabold text-slate-900 mt-1">
                            {loading ? '...' : (data?.kpi?.total_mandor ?? 0).toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                            {(isRegionFiltered || (availableYears.length > 0 && selectedYears.length < availableYears.length))
                                ? 'Sesuai filter aktif'
                                : 'Sesuai tahun & region'}
                        </div>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <Users className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
                    <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Mandor Aktif / Eksis</div>
                        <div className="text-2xl font-extrabold text-emerald-600 mt-1">
                            {loading ? '...' : (data?.kpi?.total_exist ?? 0).toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                            {data?.kpi?.total_mandor ? `${Math.round(((data.kpi.total_exist || 0) / data.kpi.total_mandor) * 100)}% dari total` : '0%'}
                        </div>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <UserCheck className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
                    <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Mandor Resign</div>
                        <div className="text-2xl font-extrabold text-rose-600 mt-1">
                            {loading ? '...' : (data?.kpi?.total_resign ?? 0).toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                            {data?.kpi?.total_mandor ? `${Math.round(((data.kpi.total_resign || 0) / data.kpi.total_mandor) * 100)}% dari total` : '0%'}
                        </div>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                        <UserX className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-xs flex items-center justify-between">
                    <div>
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Tingkat Retensi</div>
                        <div className="text-2xl font-extrabold text-amber-600 mt-1">
                            {loading ? '...' : `${data?.kpi?.retention_rate ?? 0}%`}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{data?.kpi?.total_kebun ?? 0} Unit Kebun Aktif</div>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                        <Award className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="bg-white p-2 rounded-2xl border border-slate-100 shadow-xs">
                <div className="flex flex-wrap gap-2">
                    {TABS.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                                    isActive
                                        ? 'bg-[#509c38] text-white shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                                }`}
                            >
                                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Multi-Year & Region Global Filter Bar */}
            <div className="bg-white px-5 py-3.5 rounded-2xl border border-slate-100 shadow-xs flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-wrap">
                    {activeTab !== 'usia' && (
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                                <Filter className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Filter Tahun Angkatan:</span>
                            </div>

                            <ExcelFilterDropdown
                                label="Tahun"
                                items={availableYears.map(yr => ({ id: yr, label: `Tahun ${yr}` }))}
                                selected={selectedYears}
                                onApply={handleApplyYears}
                            />

                            {/* Badges of selected years */}
                            <div className="flex flex-wrap items-center gap-1">
                                {selectedYears.map(yr => (
                                    <span
                                        key={yr}
                                        className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200"
                                    >
                                        {yr}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Region Filter */}
                    <div className="flex items-center gap-2.5 flex-wrap">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                            <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Filter Region:</span>
                        </div>

                        <ExcelFilterDropdown
                            label="Region"
                            items={availableRegions.map(reg => ({ id: reg, label: reg }))}
                            selected={selectedRegions}
                            onApply={handleApplyRegions}
                        />

                        {isRegionFiltered && (
                            <div className="flex flex-wrap items-center gap-1">
                                {selectedRegions.map(reg => (
                                    <span
                                        key={reg}
                                        className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200"
                                    >
                                        {reg}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {isRegionFiltered && (
                        <button
                            onClick={handleSelectAllRegions}
                            className="px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-50 rounded-lg transition-colors border border-blue-200"
                        >
                            Semua Region
                        </button>
                    )}
                    {activeTab !== 'usia' && (
                        <>
                            <button
                                onClick={handleSelectLast3Years}
                                className="px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50 rounded-lg transition-colors border border-emerald-200"
                            >
                                3 Tahun Terakhir
                            </button>
                            <button
                                onClick={handleSelectAllYears}
                                className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                            >
                                Semua Tahun
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* TAB CONTENT */}
            {loading ? (
                <div className="bg-white p-12 rounded-2xl border border-slate-100 text-center space-y-3">
                    <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
                    <div className="text-sm font-semibold text-slate-700">Memuat analisis data mandor...</div>
                    <div className="text-xs text-slate-400">Menghitung agregasi exist vs resign dari database</div>
                </div>
            ) : error ? (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 p-6 rounded-2xl text-center space-y-2">
                    <div className="font-bold text-sm">Gagal Menampilkan Data</div>
                    <div className="text-xs">{error}</div>
                    <button
                        onClick={() => fetchData(selectedYears, selectedRegions)}
                        className="mt-2 px-4 py-2 bg-rose-600 text-white rounded-lg text-xs font-semibold hover:bg-rose-700"
                    >
                        Coba Lagi
                    </button>
                </div>
            ) : (
                <>
                    {activeTab === 'pt' && (
                        <TabExistResignPT
                            data={data.tab1}
                            selectedYears={selectedYears}
                            CustomTooltip={CustomComboTooltip}
                        />
                    )}

                    {activeTab === 'angkatan' && (
                        <TabExistResignAngkatan
                            data={data.tab2}
                            selectedYears={selectedYears}
                            CustomTooltip={CustomComboTooltip}
                        />
                    )}

                    {activeTab === 'pendidikan' && (
                        <TabExistResignPendidikan
                            data={data.tab3}
                            selectedYears={selectedYears}
                            eduFilterLevel={eduFilterLevel}
                            setEduFilterLevel={setEduFilterLevel}
                            CustomTooltip={CustomComboTooltip}
                        />
                    )}

                    {activeTab === 'daerah' && (
                        <TabExistResignDaerah
                            data={data.tab4}
                            selectedYears={selectedYears}
                            CustomTooltip={CustomComboTooltip}
                        />
                    )}

                    {activeTab === 'jabatan' && (
                        <TabExistResignJabatan
                            data={data.tab6}
                            selectedYears={selectedYears}
                        />
                    )}

                    {activeTab === 'resign' && (
                        <TabMandorResign
                            data={data.tab9}
                            selectedYears={selectedYears}
                        />
                    )}

                    {activeTab === 'pendapatan' && (
                        <TabPendapatanMandor
                            data={data.tab7}
                            selectedYears={selectedYears}
                        />
                    )}

                    {activeTab === 'competency' && (
                        <TabCompetencyMapping
                            data={data.tab8}
                            selectedYears={selectedYears}
                        />
                    )}

                    {activeTab === 'usia' && (
                        <TabDemografiUsia data={data.tab5} />
                    )}
                </>
            )}
        </div>
    );
}

// -----------------------------------------------------------------------------------------
// TAB 1: Exist Vs Resign per PT
// -----------------------------------------------------------------------------------------
function TabExistResignPT({ data, selectedYears, CustomTooltip }) {
    if (!data) return null;
    const { matrix, totals_per_year, grand_total, chart_data } = data;

    return (
        <div className="space-y-6">
            {/* Chart Section */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <h2 className="text-base font-bold text-slate-800">
                            Grafik Exist vs Resign Mandor Berdasarkan Kebun
                        </h2>
                        <p className="text-xs text-slate-500">
                            Menampilkan perbandingan jumlah mandor aktif (Hijau) vs resign (Merah) beserta persentasenya
                        </p>
                    </div>
                </div>

                <div className="h-80 w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={chart_data} margin={{ top: 20, right: 30, left: 10, bottom: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis
                                dataKey="name"
                                tickLine={false}
                                stroke="#64748b"
                                fontSize={11}
                                fontWeight={600}
                            />
                            <YAxis
                                yAxisId="left"
                                stroke="#64748b"
                                fontSize={11}
                                tickLine={false}
                                axisLine={false}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                stroke="#64748b"
                                fontSize={11}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 100]}
                                tickFormatter={(v) => `${v}%`}
                            />
                            <Tooltip content={<CustomTooltip />} />
                            <Legend
                                verticalAlign="bottom"
                                wrapperStyle={{ paddingTop: 10 }}
                                iconType="circle"
                            />
                            <Bar yAxisId="left" dataKey="exist" name="Exist" fill="#22c55e" radius={[4, 4, 0, 0]} maxBarSize={30} />
                            <Bar yAxisId="left" dataKey="resign" name="Resign" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={30} />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="pct_exist"
                                name="% Exist"
                                stroke="#16a34a"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#16a34a', strokeWidth: 1, stroke: '#fff' }}
                            />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="pct_resign"
                                name="% Resign"
                                stroke="#dc2626"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#dc2626', strokeWidth: 1, stroke: '#fff' }}
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Table Section with Freeze Column */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-slate-800">Tabel Rekapitulasi Exist vs Resign per PT / Kebun</h3>
                        <p className="text-xs text-slate-400">Kolom Kebun difreeze untuk kemudahan navigasi multi-tahun</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-xs text-slate-700 border-collapse">
                        <thead>
                            {/* Year Tier Headers */}
                            <tr className="bg-[#1e3a8a] text-white">
                                <th
                                    rowSpan={2}
                                    className="sticky left-0 bg-[#1e3a8a] z-20 px-4 py-2.5 text-center font-bold border border-slate-300 w-32 shadow-xs"
                                >
                                    Kebun
                                </th>
                                {selectedYears.map(yr => (
                                    <th
                                        key={yr}
                                        colSpan={5}
                                        className="px-3 py-2 text-center font-bold border border-slate-300 bg-[#2563eb]"
                                    >
                                        {yr}
                                    </th>
                                ))}
                                <th colSpan={5} className="px-3 py-2 text-center font-bold border border-slate-300 bg-[#1d4ed8]">
                                    Total / Akumulasi
                                </th>
                                <th colSpan={2} className="px-3 py-2 text-center font-bold border border-slate-300 bg-[#0f766e]">
                                    Rata-Rata Kebun
                                </th>
                            </tr>

                            {/* Metric Tier Headers */}
                            <tr className="bg-[#bfdbfe] text-[#1e3a8a] font-bold">
                                {selectedYears.map(yr => (
                                    <React.Fragment key={yr}>
                                        <th className="px-2.5 py-2 text-center border border-slate-300 w-14">Exist</th>
                                        <th className="px-2.5 py-2 text-center border border-slate-300 w-14">Resign</th>
                                        <th className="px-2.5 py-2 text-center border border-slate-300 w-14">Total</th>
                                        <th className="px-2 py-2 text-center border border-slate-300 w-16">%Exist</th>
                                        <th className="px-2 py-2 text-center border border-slate-300 w-16">%Resign</th>
                                    </React.Fragment>
                                ))}
                                <th className="px-2.5 py-2 text-center border border-slate-300 w-14 bg-[#93c5fd]">Exist</th>
                                <th className="px-2.5 py-2 text-center border border-slate-300 w-14 bg-[#93c5fd]">Resign</th>
                                <th className="px-2.5 py-2 text-center border border-slate-300 w-14 bg-[#93c5fd]">Total</th>
                                <th className="px-2 py-2 text-center border border-slate-300 w-16 bg-[#93c5fd]">%Exist</th>
                                <th className="px-2 py-2 text-center border border-slate-300 w-16 bg-[#93c5fd]">%Resign</th>
                                <th className="px-3 py-2 text-center border border-slate-300 min-w-[120px] bg-teal-100 text-teal-900 whitespace-nowrap">Avg Upah Kerja</th>
                                <th className="px-2.5 py-2 text-center border border-slate-300 min-w-[85px] bg-teal-100 text-teal-900 whitespace-nowrap">Avg HKE</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {matrix.map((row, idx) => (
                                <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                                    {/* Sticky Kebun Column */}
                                    <td className="sticky left-0 bg-emerald-50/70 z-10 px-4 py-2 font-bold text-slate-800 text-center border border-slate-200">
                                        {row.kebun}
                                    </td>
                                    {selectedYears.map(yr => {
                                        const yData = row.years[yr] || { exist: 0, resign: 0, total: 0, pct_exist: 0, pct_resign: 0 };
                                        return (
                                            <React.Fragment key={yr}>
                                                <td className="px-2.5 py-2 text-center border border-slate-200 font-medium text-emerald-700">
                                                    {yData.exist}
                                                </td>
                                                <td className="px-2.5 py-2 text-center border border-slate-200 font-medium text-rose-700">
                                                    {yData.resign}
                                                </td>
                                                <td className="px-2.5 py-2 text-center border border-slate-200 font-medium text-slate-800">
                                                    {yData.total}
                                                </td>
                                                <td className="px-2 py-2 text-center border border-slate-200 text-slate-600 font-semibold">
                                                    {yData.pct_exist}%
                                                </td>
                                                <td className="px-2 py-2 text-center border border-slate-200 text-slate-600 font-semibold">
                                                    {yData.pct_resign}%
                                                </td>
                                            </React.Fragment>
                                        );
                                    })}
                                    {/* Grand Total per row */}
                                    <td className="px-2.5 py-2 text-center border border-slate-200 font-bold text-emerald-800 bg-blue-50/30">
                                        {row.total_exist}
                                    </td>
                                    <td className="px-2.5 py-2 text-center border border-slate-200 font-bold text-rose-800 bg-blue-50/30">
                                        {row.total_resign}
                                    </td>
                                    <td className="px-2.5 py-2 text-center border border-slate-200 font-bold text-slate-900 bg-blue-50/30">
                                        {row.total}
                                    </td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-bold text-emerald-700 bg-blue-50/30">
                                        {row.pct_exist}%
                                    </td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-bold text-rose-700 bg-blue-50/30">
                                        {row.pct_resign}%
                                    </td>
                                    <td className="px-3 py-2 text-right border border-slate-200 font-semibold text-teal-800 bg-teal-50/30 whitespace-nowrap tabular-nums">
                                        {formatRupiah(row.avg_upah)}
                                    </td>
                                    <td className="px-2.5 py-2 text-center border border-slate-200 font-semibold text-teal-800 bg-teal-50/30 whitespace-nowrap tabular-nums">
                                        {formatAvgHke(row.avg_hke)}
                                    </td>
                                </tr>
                            ))}

                            {/* Summary Total Row */}
                            <tr className="bg-[#bfdbfe] font-extrabold text-[#1e3a8a]">
                                <td className="sticky left-0 bg-[#bfdbfe] z-10 px-4 py-2.5 text-center border border-slate-300">
                                    Total
                                </td>
                                {selectedYears.map(yr => {
                                    const yTot = totals_per_year[yr] || { exist: 0, resign: 0, total: 0, pct_exist: 0, pct_resign: 0 };
                                    return (
                                        <React.Fragment key={yr}>
                                            <td className="px-2.5 py-2.5 text-center border border-slate-300">{yTot.exist}</td>
                                            <td className="px-2.5 py-2.5 text-center border border-slate-300">{yTot.resign}</td>
                                            <td className="px-2.5 py-2.5 text-center border border-slate-300">{yTot.total}</td>
                                            <td className="px-2 py-2.5 text-center border border-slate-300">{yTot.pct_exist}%</td>
                                            <td className="px-2 py-2.5 text-center border border-slate-300">{yTot.pct_resign}%</td>
                                        </React.Fragment>
                                    );
                                })}
                                <td className="px-2.5 py-2.5 text-center border border-slate-300 bg-[#93c5fd]">{grand_total.exist}</td>
                                <td className="px-2.5 py-2.5 text-center border border-slate-300 bg-[#93c5fd]">{grand_total.resign}</td>
                                <td className="px-2.5 py-2.5 text-center border border-slate-300 bg-[#93c5fd]">{grand_total.total}</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300 bg-[#93c5fd]">{grand_total.pct_exist}%</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300 bg-[#93c5fd]">{grand_total.pct_resign}%</td>
                                <td className="px-3 py-2.5 text-right border border-slate-300 bg-teal-200/70 text-teal-950 whitespace-nowrap tabular-nums">
                                    {formatRupiah(grand_total.avg_upah)}
                                </td>
                                <td className="px-2.5 py-2.5 text-center border border-slate-300 bg-teal-200/70 text-teal-950 whitespace-nowrap tabular-nums">
                                    {formatAvgHke(grand_total.avg_hke)}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

// -----------------------------------------------------------------------------------------
// TAB 2: Exist Vs Resign per Angkatan
// -----------------------------------------------------------------------------------------
function TabExistResignAngkatan({ data, selectedYears, CustomTooltip }) {
    if (!data) return null;
    const { kebun_list, years_data, chart_data } = data;

    return (
        <div className="space-y-6">
            {/* Chart Section */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <h2 className="text-base font-bold text-slate-800">
                            Grafik Exist vs Resign Lulusan Mandor per Angkatan
                        </h2>
                        <p className="text-xs text-slate-500">
                            Perbandingan kelulusan tiap batch angkatan (PMT) pada tahun terpilih
                        </p>
                    </div>
                </div>

                <div className="h-80 w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={chart_data} margin={{ top: 20, right: 30, left: 10, bottom: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis
                                dataKey="name"
                                tickLine={false}
                                stroke="#64748b"
                                fontSize={11}
                                fontWeight={600}
                            />
                            <YAxis
                                yAxisId="left"
                                stroke="#64748b"
                                fontSize={11}
                                tickLine={false}
                                axisLine={false}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                stroke="#64748b"
                                fontSize={11}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 100]}
                                tickFormatter={(v) => `${v}%`}
                            />
                            <Tooltip content={<CustomTooltip />} />
                            <Legend verticalAlign="bottom" wrapperStyle={{ paddingTop: 10 }} />
                            <Bar yAxisId="left" dataKey="exist" name="Exist" fill="#22c55e" radius={[4, 4, 0, 0]} maxBarSize={30} />
                            <Bar yAxisId="left" dataKey="resign" name="Resign" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={30} />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="pct_exist"
                                name="% Exist"
                                stroke="#16a34a"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#16a34a' }}
                            />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="pct_resign"
                                name="% Resign"
                                stroke="#dc2626"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#dc2626' }}
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Table Section */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-slate-800">Tabel Rekapitulasi per Angkatan & Penempatan Kebun</h3>
                        <p className="text-xs text-slate-400">Dikelompokkan berdasarkan Tahun &rarr; Angkatan (PMT)</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-xs text-slate-700 border-collapse">
                        <thead>
                            <tr className="bg-[#bbf7d0] text-emerald-950 font-bold">
                                <th rowSpan={2} className="px-3 py-2 text-center border border-slate-300 w-20 bg-[#86efac]">
                                    Tahun
                                </th>
                                <th rowSpan={2} className="px-3 py-2 text-center border border-slate-300 w-24 bg-[#86efac]">
                                    Angkatan
                                </th>
                                {kebun_list.map(k => (
                                    <th key={k} colSpan={2} className="px-2 py-1.5 text-center border border-slate-300">
                                        {k}
                                    </th>
                                ))}
                                <th colSpan={2} className="px-2 py-1.5 text-center border border-slate-300 bg-[#4ade80]">
                                    Total
                                </th>
                            </tr>
                            <tr className="bg-[#dcfce7] text-emerald-900 font-semibold">
                                {kebun_list.map(k => (
                                    <React.Fragment key={k}>
                                        <th className="px-2 py-1 text-center border border-slate-300 w-12 text-emerald-700">Exist</th>
                                        <th className="px-2 py-1 text-center border border-slate-300 w-12 text-rose-700">Resign</th>
                                    </React.Fragment>
                                ))}
                                <th className="px-2 py-1 text-center border border-slate-300 w-14 bg-[#86efac] text-emerald-900 font-bold">Exist</th>
                                <th className="px-2 py-1 text-center border border-slate-300 w-14 bg-[#86efac] text-rose-900 font-bold">Resign</th>
                            </tr>
                        </thead>
                        <tbody>
                            {years_data.map((yGroup) => {
                                const yr = yGroup.year;
                                const rowCount = yGroup.rows.length + 1; // including total row
                                return (
                                    <React.Fragment key={yr}>
                                        {yGroup.rows.map((row, rIdx) => (
                                            <tr key={rIdx} className="hover:bg-slate-50 transition-colors">
                                                {rIdx === 0 && (
                                                    <td
                                                        rowSpan={rowCount}
                                                        className="px-3 py-2 font-bold text-center border border-slate-300 bg-sky-50 text-sky-900 align-middle"
                                                    >
                                                        {yr}
                                                    </td>
                                                )}
                                                <td className="px-3 py-2 font-bold text-center border border-slate-300 bg-emerald-50/40 text-slate-800">
                                                    {row.angkatan}
                                                </td>
                                                {kebun_list.map(k => (
                                                    <React.Fragment key={k}>
                                                        <td className="px-2 py-1.5 text-center border border-slate-200 font-medium text-emerald-700">
                                                            {row.kebun[k]?.exist ?? 0}
                                                        </td>
                                                        <td className="px-2 py-1.5 text-center border border-slate-200 font-medium text-rose-700">
                                                            {row.kebun[k]?.resign ?? 0}
                                                        </td>
                                                    </React.Fragment>
                                                ))}
                                                <td className="px-2 py-1.5 text-center border border-slate-300 font-bold text-emerald-800 bg-emerald-50">
                                                    {row.total_exist}
                                                </td>
                                                <td className="px-2 py-1.5 text-center border border-slate-300 font-bold text-rose-800 bg-rose-50">
                                                    {row.total_resign}
                                                </td>
                                            </tr>
                                        ))}
                                        {/* Total Row per Year */}
                                        <tr className="bg-[#65a30d] text-white font-bold">
                                            <td className="px-3 py-2 text-center border border-slate-300">Total</td>
                                            {kebun_list.map(k => (
                                                <React.Fragment key={k}>
                                                    <td className="px-2 py-1.5 text-center border border-slate-300">
                                                        {yGroup.totals.kebun[k]?.exist ?? 0}
                                                    </td>
                                                    <td className="px-2 py-1.5 text-center border border-slate-300">
                                                        {yGroup.totals.kebun[k]?.resign ?? 0}
                                                    </td>
                                                </React.Fragment>
                                            ))}
                                            <td className="px-2 py-1.5 text-center border border-slate-300 bg-[#4d7c0f]">
                                                {yGroup.totals.grand_exist}
                                            </td>
                                            <td className="px-2 py-1.5 text-center border border-slate-300 bg-[#4d7c0f]">
                                                {yGroup.totals.grand_resign}
                                            </td>
                                        </tr>
                                    </React.Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

// -----------------------------------------------------------------------------------------
// TAB 3: Exist Vs Resign per Pendidikan
// -----------------------------------------------------------------------------------------
function TabExistResignPendidikan({ data, selectedYears, eduFilterLevel, setEduFilterLevel, CustomTooltip }) {
    if (!data) return null;
    const { year, rows, totals, campus_data } = data;

    // Filter chart data by selected education level (SMA, D1/D4, S1)
    const chartData = useMemo(() => {
        return rows.map(r => {
            const e = r.exist[eduFilterLevel] || 0;
            const res = r.resign[eduFilterLevel] || 0;
            const pe = r.pct_exist[eduFilterLevel] || 0;
            const pr = r.pct_resign[eduFilterLevel] || 0;
            return {
                name: r.kebun,
                exist: e,
                resign: res,
                pct_exist: pe,
                pct_resign: pr,
            };
        });
    }, [rows, eduFilterLevel]);

    // Campus / School list for current education level
    const campusList = useMemo(() => {
        if (!campus_data || !campus_data[eduFilterLevel]) return [];
        return campus_data[eduFilterLevel];
    }, [campus_data, eduFilterLevel]);

    const isSchool = eduFilterLevel === 'SMA';
    const cardTitle = isSchool ? 'ASAL SEKOLAH' : 'ASAL UNIVERSITAS';
    const badgeText = `${campusList.length} ${isSchool ? 'Sekolah' : 'Kampus'}`;

    return (
        <div className="space-y-6">
            {/* Chart Section */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <h2 className="text-base font-bold text-slate-800">
                            Grafik Exist vs Resign Berdasarkan Jenjang Pendidikan ({eduFilterLevel})
                        </h2>
                        <p className="text-xs text-slate-500">
                            Perbandingan status exist dan resign berdasarkan kualifikasi pendidikan di setiap kebun
                        </p>
                    </div>

                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                        {['SMA', 'D1/D4', 'S1'].map(lvl => (
                            <button
                                key={lvl}
                                onClick={() => setEduFilterLevel(lvl)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                    eduFilterLevel === lvl
                                        ? 'bg-blue-600 text-white shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {lvl}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="h-80 w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 10, bottom: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis
                                dataKey="name"
                                tickLine={false}
                                stroke="#64748b"
                                fontSize={11}
                                fontWeight={600}
                            />
                            <YAxis
                                yAxisId="left"
                                stroke="#64748b"
                                fontSize={11}
                                tickLine={false}
                                axisLine={false}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                stroke="#64748b"
                                fontSize={11}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 100]}
                                tickFormatter={(v) => `${v}%`}
                            />
                            <Tooltip content={<CustomTooltip />} />
                            <Legend verticalAlign="bottom" wrapperStyle={{ paddingTop: 10 }} />
                            <Bar yAxisId="left" dataKey="exist" name={`Exist (${eduFilterLevel})`} fill="#22c55e" radius={[4, 4, 0, 0]} maxBarSize={30} />
                            <Bar yAxisId="left" dataKey="resign" name={`Resign (${eduFilterLevel})`} fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={30} />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="pct_exist"
                                name="% Exist"
                                stroke="#16a34a"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#16a34a' }}
                            />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="pct_resign"
                                name="% Resign"
                                stroke="#dc2626"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#dc2626' }}
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* ASAL UNIVERSITAS / SEKOLAH CARD (Matching User Reference Image) */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                            <GraduationCap className="w-5 h-5 text-emerald-700" />
                        </div>
                        <div>
                            <h2 className="text-base font-extrabold text-slate-800 tracking-wide uppercase">
                                {cardTitle}
                            </h2>
                            <p className="text-xs text-slate-500">
                                Distribusi asal institusi pendidikan mandor untuk jenjang {eduFilterLevel}
                            </p>
                        </div>
                    </div>

                    <div className="px-3 py-1 rounded-full text-xs font-bold border border-emerald-300 text-emerald-700 bg-emerald-50/70 shadow-2xs">
                        {badgeText}
                    </div>
                </div>

                {campusList.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-xs">
                        Tidak ada data asal {isSchool ? 'sekolah' : 'kampus'} yang tercatat untuk jenjang {eduFilterLevel} pada tahun angkatan terpilih.
                    </div>
                ) : (
                    <div className="overflow-y-auto max-h-[420px] pr-2">
                        <div style={{ height: Math.max(260, campusList.length * 44) }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    layout="vertical"
                                    data={campusList}
                                    margin={{ top: 10, right: 30, left: 10, bottom: 10 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f1f5f9" />
                                    <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                                    <YAxis
                                        type="category"
                                        dataKey="name"
                                        width={240}
                                        stroke="#334155"
                                        fontSize={11}
                                        fontWeight={600}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <Tooltip
                                        content={({ active, payload }) => {
                                            if (active && payload && payload.length) {
                                                const item = payload[0].payload;
                                                return (
                                                    <div className="bg-slate-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-[200px]">
                                                        <div className="font-bold text-slate-100 border-b border-slate-700 pb-1">
                                                            {item.name}
                                                        </div>
                                                        <div className="flex justify-between items-center text-slate-300">
                                                            <span>Total Lulusan:</span>
                                                            <span className="font-bold text-emerald-400">{item.total} orang</span>
                                                        </div>
                                                        <div className="flex justify-between items-center text-slate-300">
                                                            <span>Status Exist (Aktif):</span>
                                                            <span className="font-bold text-green-400">{item.exist} orang</span>
                                                        </div>
                                                        <div className="flex justify-between items-center text-slate-300">
                                                            <span>Status Resign:</span>
                                                            <span className="font-bold text-rose-400">{item.resign} orang</span>
                                                        </div>
                                                    </div>
                                                );
                                            }
                                            return null;
                                        }}
                                    />
                                    <Bar
                                        dataKey="total"
                                        name="Jumlah Lulusan"
                                        fill="#649942"
                                        radius={[0, 8, 8, 0]}
                                        barSize={20}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </div>

            {/* Table Section */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-slate-800">Tabel Rekapitulasi per Jenjang Pendidikan (Tahun {year})</h3>
                        <p className="text-xs text-slate-400">Rincian jenjang SMA/SMK, D1/D4, dan S1 per kebun</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-xs text-slate-700 border-collapse">
                        <thead>
                            <tr className="bg-[#1e3a8a] text-white">
                                <th rowSpan={2} className="sticky left-0 bg-[#1e3a8a] z-20 px-4 py-2.5 text-center font-bold border border-slate-300 w-32">
                                    Kebun
                                </th>
                                <th colSpan={4} className="px-3 py-2 text-center font-bold border border-slate-300 bg-[#2563eb]">
                                    Exist
                                </th>
                                <th colSpan={4} className="px-3 py-2 text-center font-bold border border-slate-300 bg-[#dc2626]">
                                    Resign
                                </th>
                                <th colSpan={3} className="px-3 py-2 text-center font-bold border border-slate-300 bg-[#15803d]">
                                    % Exist
                                </th>
                                <th colSpan={3} className="px-3 py-2 text-center font-bold border border-slate-300 bg-[#b91c1c]">
                                    % Resign
                                </th>
                            </tr>
                            <tr className="bg-[#bfdbfe] text-[#1e3a8a] font-bold">
                                {/* Exist */}
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-12">SMA</th>
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-12">D1/D4</th>
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-12">S1</th>
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-14 bg-blue-200">Total</th>
                                {/* Resign */}
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-12">SMA</th>
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-12">D1/D4</th>
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-12">S1</th>
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-14 bg-rose-200">Total</th>
                                {/* % Exist */}
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-14">SMA</th>
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-14">D1/D4</th>
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-14">S1</th>
                                {/* % Resign */}
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-14">SMA</th>
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-14">D1/D4</th>
                                <th className="px-2 py-1.5 text-center border border-slate-300 w-14">S1</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {rows.map((r, idx) => (
                                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                    <td className="sticky left-0 bg-emerald-50/70 z-10 px-4 py-2 font-bold text-slate-800 text-center border border-slate-200">
                                        {r.kebun}
                                    </td>
                                    {/* Exist */}
                                    <td className="px-2 py-2 text-center border border-slate-200 font-medium text-emerald-700">{r.exist['SMA']}</td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-medium text-emerald-700">{r.exist['D1/D4']}</td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-medium text-emerald-700">{r.exist['S1']}</td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-bold text-emerald-800 bg-emerald-50/50">{r.exist.total}</td>
                                    {/* Resign */}
                                    <td className="px-2 py-2 text-center border border-slate-200 font-medium text-rose-700">{r.resign['SMA']}</td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-medium text-rose-700">{r.resign['D1/D4']}</td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-medium text-rose-700">{r.resign['S1']}</td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-bold text-rose-800 bg-rose-50/50">{r.resign.total}</td>
                                    {/* % Exist */}
                                    <td className="px-2 py-2 text-center border border-slate-200 font-semibold">{r.pct_exist['SMA']}%</td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-semibold">{r.pct_exist['D1/D4']}%</td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-semibold">{r.pct_exist['S1']}%</td>
                                    {/* % Resign */}
                                    <td className="px-2 py-2 text-center border border-slate-200 font-semibold">{r.pct_resign['SMA']}%</td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-semibold">{r.pct_resign['D1/D4']}%</td>
                                    <td className="px-2 py-2 text-center border border-slate-200 font-semibold">{r.pct_resign['S1']}%</td>
                                </tr>
                            ))}
                            {/* Total Row */}
                            <tr className="bg-[#bfdbfe] font-extrabold text-[#1e3a8a]">
                                <td className="sticky left-0 bg-[#bfdbfe] z-10 px-4 py-2.5 text-center border border-slate-300">
                                    Total
                                </td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.exist['SMA']}</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.exist['D1/D4']}</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.exist['S1']}</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300 bg-blue-300">{totals.exist.total}</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.resign['SMA']}</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.resign['D1/D4']}</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.resign['S1']}</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300 bg-rose-300">{totals.resign.total}</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.pct_exist['SMA']}%</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.pct_exist['D1/D4']}%</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.pct_exist['S1']}%</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.pct_resign['SMA']}%</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.pct_resign['D1/D4']}%</td>
                                <td className="px-2 py-2.5 text-center border border-slate-300">{totals.pct_resign['S1']}%</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

// -----------------------------------------------------------------------------------------
// TAB 4: Exist Vs Resign per Asal Daerah
// -----------------------------------------------------------------------------------------
function TabExistResignDaerah({ data, selectedYears, CustomTooltip }) {
    if (!data) return null;
    const { years_data, chart_data } = data;

    return (
        <div className="space-y-6">
            {/* Chart Section */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <h2 className="text-base font-bold text-slate-800">
                            Grafik Exist vs Resign Berdasarkan Wilayah
                        </h2>
                        <p className="text-xs text-slate-500">
                            Distribusi wilayah (Sumatera, Kalbar, Non-Sumatera) berdasarkan data kolom Wilayah
                        </p>
                    </div>
                </div>

                <div className="h-80 w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={chart_data} margin={{ top: 20, right: 30, left: 10, bottom: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis
                                dataKey="name"
                                tickLine={false}
                                stroke="#64748b"
                                fontSize={11}
                                fontWeight={600}
                            />
                            <YAxis
                                yAxisId="left"
                                stroke="#64748b"
                                fontSize={11}
                                tickLine={false}
                                axisLine={false}
                            />
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                stroke="#64748b"
                                fontSize={11}
                                tickLine={false}
                                axisLine={false}
                                domain={[0, 100]}
                                tickFormatter={(v) => `${v}%`}
                            />
                            <Tooltip content={<CustomTooltip />} />
                            <Legend verticalAlign="bottom" wrapperStyle={{ paddingTop: 10 }} />
                            <Bar yAxisId="left" dataKey="exist" name="Exist" fill="#22c55e" radius={[4, 4, 0, 0]} maxBarSize={40} />
                            <Bar yAxisId="left" dataKey="resign" name="Resign" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={40} />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="pct_exist"
                                name="% Exist"
                                stroke="#16a34a"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#16a34a' }}
                            />
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="pct_resign"
                                name="% Resign"
                                stroke="#dc2626"
                                strokeWidth={2.5}
                                dot={{ r: 4, fill: '#dc2626' }}
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Table Section */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-bold text-slate-800">Tabel Rekapitulasi per Wilayah</h3>
                        <p className="text-xs text-slate-400">Dikelompokkan per tahun angkatan dan wilayah</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-xs text-slate-700 border-collapse">
                        <thead>
                            <tr className="bg-[#1e3a8a] text-white">
                                <th className="px-4 py-2.5 text-center font-bold border border-slate-300 w-24">Tahun</th>
                                <th className="px-4 py-2.5 text-center font-bold border border-slate-300">Wilayah</th>
                                <th className="px-3 py-2.5 text-center font-bold border border-slate-300 w-20">Exist</th>
                                <th className="px-3 py-2.5 text-center font-bold border border-slate-300 w-20">Resign</th>
                                <th className="px-3 py-2.5 text-center font-bold border border-slate-300 w-20">Total</th>
                                <th className="px-3 py-2.5 text-center font-bold border border-slate-300 w-24">% Exist</th>
                                <th className="px-3 py-2.5 text-center font-bold border border-slate-300 w-24">% Resign</th>
                            </tr>
                        </thead>
                        <tbody>
                            {years_data.map(yGroup => {
                                const yr = yGroup.year;
                                const rowCount = yGroup.rows.length + 1;
                                return (
                                    <React.Fragment key={yr}>
                                        {yGroup.rows.map((r, rIdx) => (
                                            <tr key={rIdx} className="hover:bg-slate-50 transition-colors">
                                                {rIdx === 0 && (
                                                    <td
                                                        rowSpan={rowCount}
                                                        className="px-3 py-2 font-bold text-center border border-slate-300 bg-sky-50 text-sky-900 align-middle"
                                                    >
                                                        {yr}
                                                    </td>
                                                )}
                                                <td className="px-4 py-2 text-center border border-slate-200 font-bold text-slate-800 bg-emerald-50/30">
                                                    {r.region}
                                                </td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-medium text-emerald-700">
                                                    {r.exist}
                                                </td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-medium text-rose-700">
                                                    {r.resign}
                                                </td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-bold text-slate-800">
                                                    {r.total}
                                                </td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-semibold text-emerald-700">
                                                    {r.pct_exist}%
                                                </td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-semibold text-rose-700">
                                                    {r.pct_resign}%
                                                </td>
                                            </tr>
                                        ))}
                                        {/* Total Row */}
                                        <tr className="bg-[#bfdbfe] font-extrabold text-[#1e3a8a]">
                                            <td className="px-4 py-2 text-center border border-slate-300">Total</td>
                                            <td className="px-3 py-2 text-center border border-slate-300">{yGroup.totals.exist}</td>
                                            <td className="px-3 py-2 text-center border border-slate-300">{yGroup.totals.resign}</td>
                                            <td className="px-3 py-2 text-center border border-slate-300">{yGroup.totals.total}</td>
                                            <td className="px-3 py-2 text-center border border-slate-300">{yGroup.totals.pct_exist}%</td>
                                            <td className="px-3 py-2 text-center border border-slate-300">{yGroup.totals.pct_resign}%</td>
                                        </tr>
                                    </React.Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

// -----------------------------------------------------------------------------------------
// TAB 5: Demografi Usia
// -----------------------------------------------------------------------------------------
function TabDemografiUsia({ data }) {
    if (!data) return null;
    const { exist, resign } = data;

    return (
        <div className="space-y-6">
            {/* Top Demografi Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* 1. Exist Demografi Tube / Cylinder Progress */}
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                <UserCheck className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-slate-800">Demografi Usia Mandor Exist</h3>
                                <p className="text-[11px] text-slate-400">Total: {exist.total} Mandor Aktif</p>
                            </div>
                        </div>
                        <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold">
                            Eksis / Bekerja
                        </span>
                    </div>

                    {/* Cylinder / Bar list */}
                    <div className="space-y-3.5">
                        {exist.rows.map(item => (
                            <div key={item.umur} className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-semibold text-slate-700">Usia {item.umur} Thn</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-slate-400 text-[11px]">{item.total} orang</span>
                                        <span className="font-bold text-emerald-700">{item.persentase}%</span>
                                    </div>
                                </div>
                                <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden p-0.5">
                                    <div
                                        className="h-full bg-gradient-to-r from-emerald-500 to-green-600 rounded-full transition-all duration-500"
                                        style={{ width: `${item.persentase}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Table Exist */}
                    <div className="pt-2 border-t border-slate-100">
                        <table className="w-full text-xs text-slate-700 border-collapse">
                            <thead>
                                <tr className="bg-emerald-700 text-white font-bold">
                                    <th className="px-3 py-2 text-center border border-slate-300">Umur</th>
                                    <th className="px-3 py-2 text-center border border-slate-300">Total</th>
                                    <th className="px-3 py-2 text-center border border-slate-300">Persentase</th>
                                </tr>
                            </thead>
                            <tbody>
                                {exist.rows.map((r, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-3 py-1.5 text-center font-bold border border-slate-200 bg-emerald-50/50">{r.umur}</td>
                                        <td className="px-3 py-1.5 text-center font-semibold text-slate-800 border border-slate-200">{r.total}</td>
                                        <td className="px-3 py-1.5 text-center font-bold text-emerald-700 border border-slate-200">{r.persentase}%</td>
                                    </tr>
                                ))}
                                <tr className="bg-emerald-100 font-extrabold text-emerald-950">
                                    <td className="px-3 py-2 text-center border border-slate-300">Total</td>
                                    <td className="px-3 py-2 text-center border border-slate-300">{exist.total}</td>
                                    <td className="px-3 py-2 text-center border border-slate-300">{exist.percentage}%</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* 2. Resign Demografi Tube / Cylinder Progress */}
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                                <UserX className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-slate-800">Demografi Usia Mandor Resign</h3>
                                <p className="text-[11px] text-slate-400">Total: {resign.total} Mandor Resign</p>
                            </div>
                        </div>
                        <span className="px-2.5 py-1 bg-rose-100 text-rose-800 rounded-full text-xs font-bold">
                            Resign
                        </span>
                    </div>

                    {/* Cylinder / Bar list */}
                    <div className="space-y-3.5">
                        {resign.rows.map(item => (
                            <div key={item.umur} className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-semibold text-slate-700">Usia {item.umur} Thn</span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-slate-400 text-[11px]">{item.total} orang</span>
                                        <span className="font-bold text-rose-700">{item.persentase}%</span>
                                    </div>
                                </div>
                                <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden p-0.5">
                                    <div
                                        className="h-full bg-gradient-to-r from-rose-500 to-red-600 rounded-full transition-all duration-500"
                                        style={{ width: `${item.persentase}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Table Resign */}
                    <div className="pt-2 border-t border-slate-100">
                        <table className="w-full text-xs text-slate-700 border-collapse">
                            <thead>
                                <tr className="bg-rose-700 text-white font-bold">
                                    <th className="px-3 py-2 text-center border border-slate-300">Umur</th>
                                    <th className="px-3 py-2 text-center border border-slate-300">Total</th>
                                    <th className="px-3 py-2 text-center border border-slate-300">Persentase</th>
                                </tr>
                            </thead>
                            <tbody>
                                {resign.rows.map((r, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                        <td className="px-3 py-1.5 text-center font-bold border border-slate-200 bg-rose-50/50">{r.umur}</td>
                                        <td className="px-3 py-1.5 text-center font-semibold text-slate-800 border border-slate-200">{r.total}</td>
                                        <td className="px-3 py-1.5 text-center font-bold text-rose-700 border border-slate-200">{r.persentase}%</td>
                                    </tr>
                                ))}
                                <tr className="bg-rose-100 font-extrabold text-rose-950">
                                    <td className="px-3 py-2 text-center border border-slate-300">Total</td>
                                    <td className="px-3 py-2 text-center border border-slate-300">{resign.total}</td>
                                    <td className="px-3 py-2 text-center border border-slate-300">{resign.percentage}%</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}

// -----------------------------------------------------------------------------------------
// TAB 6: Exist Vs Resign berdasarkan Jabatan Awal & Persebaran Jabatan Saat Ini (Exist)
// -----------------------------------------------------------------------------------------
function TabExistResignJabatan({ data, selectedYears }) {
    if (!data) return null;
    const { rows = [], totals = {}, empty_jabatan_count = 0, current_exist = {} } = data;
    const currentRows = current_exist.rows || [];
    const totalPopulatedCurrent = current_exist.total_populated || 0;
    const emptyCurrentCount = current_exist.empty_count || 0;
    const yearSummaryLabel = selectedYears?.length ? selectedYears.join(', ') : '-';

    return (
        <div className="space-y-6">
            {/* BAGIAN 1 (ATAS): Perbandingan Jabatan Awal (Exist vs Resign) */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                            <Briefcase className="w-4 h-4 text-emerald-700" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-slate-800">
                                Grafik Perbandingan Jabatan Awal : Exist vs Resign
                            </h2>
                            <p className="text-xs text-slate-500">
                                Perbandingan jumlah mandor aktif (Hijau) vs resign (Merah) berdasarkan kolom jabatan awal untuk tahun angkatan {yearSummaryLabel}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {empty_jabatan_count > 0 && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                {empty_jabatan_count} data jabatan awal kosong
                            </span>
                        )}
                        <span className="px-3 py-1 rounded-full text-xs font-bold border border-emerald-300 text-emerald-700 bg-emerald-50/70">
                            {rows.length} Jabatan Awal
                        </span>
                    </div>
                </div>

                {rows.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-xs">
                        Tidak ada data jabatan awal yang tercatat untuk tahun angkatan terpilih.
                    </div>
                ) : (
                    <div className="overflow-y-auto max-h-[460px] pr-2">
                        <div style={{ height: Math.max(300, rows.length * 46) }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    layout="vertical"
                                    data={rows}
                                    margin={{ top: 10, right: 30, left: 10, bottom: 10 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f1f5f9" />
                                    <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                                    <YAxis
                                        type="category"
                                        dataKey="name"
                                        width={230}
                                        stroke="#334155"
                                        fontSize={11}
                                        fontWeight={600}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <Tooltip
                                        content={({ active, payload }) => {
                                            if (!active || !payload || !payload.length) return null;
                                            const item = payload[0].payload;
                                            return (
                                                <div className="bg-slate-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-[210px]">
                                                    <div className="font-bold text-slate-100 border-b border-slate-700 pb-1">
                                                        {item.name}
                                                    </div>
                                                    <div className="flex justify-between items-center text-slate-300">
                                                        <span>Exist (Aktif):</span>
                                                        <span className="font-bold text-green-400">
                                                            {item.exist} orang ({item.pct_exist}%)
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between items-center text-slate-300">
                                                        <span>Resign:</span>
                                                        <span className="font-bold text-rose-400">
                                                            {item.resign} orang ({item.pct_resign}%)
                                                        </span>
                                                    </div>
                                                    <div className="flex justify-between items-center text-slate-200 border-t border-slate-700 pt-1">
                                                        <span>Total Jabatan Awal:</span>
                                                        <span className="font-bold">{item.total} orang</span>
                                                    </div>
                                                </div>
                                            );
                                        }}
                                    />
                                    <Legend verticalAlign="top" height={34} iconType="circle" />
                                    <Bar dataKey="exist" name="Exist (Aktif)" fill="#22c55e" radius={[0, 6, 6, 0]} barSize={14} />
                                    <Bar dataKey="resign" name="Resign" fill="#ef4444" radius={[0, 6, 6, 0]} barSize={14} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </div>

            {/* Tabel Rekapitulasi Perbandingan Jabatan Awal */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100">
                    <h3 className="text-sm font-bold text-slate-800">Tabel Rekapitulasi Perbandingan Jabatan Awal (Exist vs Resign)</h3>
                    <p className="text-xs text-slate-400">Menampilkan detail jumlah dan persentase exist vs resign pada setiap jabatan awal</p>
                </div>

                <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                    <table className="w-full text-xs text-slate-700 border-collapse">
                        <thead className="sticky top-0 z-10">
                            <tr className="bg-[#509c38] text-white font-bold">
                                <th className="px-3 py-2.5 border border-[#43832f] text-center w-12">No</th>
                                <th className="px-4 py-2.5 border border-[#43832f] text-left">Jabatan Awal</th>
                                <th className="px-3 py-2.5 border border-[#43832f] text-center bg-emerald-700">Exist</th>
                                <th className="px-3 py-2.5 border border-[#43832f] text-center bg-rose-700">Resign</th>
                                <th className="px-3 py-2.5 border border-[#43832f] text-center">Total</th>
                                <th className="px-3 py-2.5 border border-[#43832f] text-center bg-emerald-800">% Exist</th>
                                <th className="px-3 py-2.5 border border-[#43832f] text-center bg-rose-800">% Resign</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="px-4 py-8 text-center text-slate-400">
                                        Tidak ada data jabatan awal yang tersedia.
                                    </td>
                                </tr>
                            ) : (
                                <>
                                    {rows.map((r, idx) => (
                                        <tr key={r.name} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-3 py-2 text-center border border-slate-200 text-slate-400 font-medium">{idx + 1}</td>
                                            <td className="px-4 py-2 text-left font-bold border border-slate-200 text-slate-800">{r.name}</td>
                                            <td className="px-3 py-2 text-center border border-slate-200 text-emerald-700 font-semibold">{r.exist}</td>
                                            <td className="px-3 py-2 text-center border border-slate-200 text-rose-600 font-semibold">{r.resign}</td>
                                            <td className="px-3 py-2 text-center border border-slate-200 font-bold text-slate-900">{r.total}</td>
                                            <td className="px-3 py-2 text-center border border-slate-200 bg-emerald-50/40 text-emerald-700 font-bold">{r.pct_exist}%</td>
                                            <td className="px-3 py-2 text-center border border-slate-200 bg-rose-50/40 text-rose-700 font-bold">{r.pct_resign}%</td>
                                        </tr>
                                    ))}
                                    <tr className="bg-[#bfdbfe] font-extrabold text-[#1e3a8a] sticky bottom-0">
                                        <td colSpan="2" className="px-4 py-2.5 text-center border border-slate-300">Total Keseluruhan</td>
                                        <td className="px-3 py-2.5 text-center border border-slate-300">{totals.exist ?? 0}</td>
                                        <td className="px-3 py-2.5 text-center border border-slate-300">{totals.resign ?? 0}</td>
                                        <td className="px-3 py-2.5 text-center border border-slate-300">{totals.total ?? 0}</td>
                                        <td className="px-3 py-2.5 text-center border border-slate-300">{totals.pct_exist ?? 0}%</td>
                                        <td className="px-3 py-2.5 text-center border border-slate-300">{totals.pct_resign ?? 0}%</td>
                                    </tr>
                                </>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* BAGIAN 2 (BAWAH): Persebaran Jabatan Saat Ini (Khusus Mandor Exist) */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                            <UserCheck className="w-4 h-4 text-emerald-700" />
                        </div>
                        <div>
                            <h2 className="text-base font-extrabold text-slate-800 tracking-wide uppercase">
                                PERSEBARAN JABATAN SAAT INI (MANDOR EXIST)
                            </h2>
                            <p className="text-xs text-slate-500">
                                Distribusi posisi/jabatan terkini dari {totalPopulatedCurrent} mandor yang berstatus Exist (aktif bekerja) pada tahun angkatan {yearSummaryLabel}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {emptyCurrentCount > 0 && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                {emptyCurrentCount} exist belum terisi
                            </span>
                        )}
                        <span className="px-3 py-1 rounded-full text-xs font-bold border border-emerald-300 text-emerald-700 bg-emerald-50/70">
                            {currentRows.length} Jabatan Saat Ini
                        </span>
                    </div>
                </div>

                {currentRows.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-xs">
                        Belum ada data jabatan saat ini yang tercatat untuk mandor berstatus Exist pada tahun angkatan terpilih.
                    </div>
                ) : (
                    <>
                        <div className="overflow-y-auto max-h-[420px] pr-2">
                            <div style={{ height: Math.max(260, currentRows.length * 42) }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        layout="vertical"
                                        data={currentRows}
                                        margin={{ top: 10, right: 30, left: 10, bottom: 10 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f1f5f9" />
                                        <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                                        <YAxis
                                            type="category"
                                            dataKey="name"
                                            width={230}
                                            stroke="#334155"
                                            fontSize={11}
                                            fontWeight={600}
                                            tickLine={false}
                                            axisLine={false}
                                        />
                                        <Tooltip
                                            content={({ active, payload }) => {
                                                if (!active || !payload || !payload.length) return null;
                                                const item = payload[0].payload;
                                                return (
                                                    <div className="bg-slate-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-[200px]">
                                                        <div className="font-bold text-slate-100 border-b border-slate-700 pb-1">
                                                            {item.name}
                                                        </div>
                                                        <div className="flex justify-between items-center text-slate-300">
                                                            <span>Mandor Exist:</span>
                                                            <span className="font-bold text-emerald-400">{item.total} orang</span>
                                                        </div>
                                                        <div className="flex justify-between items-center text-slate-300">
                                                            <span>Persentase:</span>
                                                            <span className="font-bold text-green-400">{item.persentase}%</span>
                                                        </div>
                                                        <div className="flex justify-between items-center text-slate-300 border-t border-slate-700 pt-1">
                                                            <span>Avg Upah Kerja:</span>
                                                            <span className="font-bold text-teal-300">{formatRupiah(item.avg_upah)}</span>
                                                        </div>
                                                    </div>
                                                );
                                            }}
                                        />
                                        <Bar
                                            dataKey="total"
                                            name="Jumlah Mandor Exist"
                                            fill="#649942"
                                            radius={[0, 8, 8, 0]}
                                            barSize={20}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Tabel Ringkasan Persebaran Jabatan Saat Ini */}
                        <div className="pt-2 border-t border-slate-100 overflow-x-auto max-h-[340px] overflow-y-auto">
                            <table className="w-full text-xs text-slate-700 border-collapse">
                                <thead className="sticky top-0 z-10">
                                    <tr className="bg-emerald-700 text-white font-bold">
                                        <th className="px-3 py-2 text-center border border-emerald-800 w-12">No</th>
                                        <th className="px-4 py-2 text-left border border-emerald-800">Jabatan Saat Ini</th>
                                        <th className="px-3 py-2 text-center border border-emerald-800">Jumlah Exist</th>
                                        <th className="px-3 py-2 text-center border border-emerald-800">Persentase</th>
                                        <th className="px-3 py-2 text-right border border-emerald-800 bg-teal-700 whitespace-nowrap">Avg Upah Kerja</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {currentRows.map((cr, idx) => (
                                        <tr key={cr.name} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-3 py-1.5 text-center border border-slate-200 text-slate-400 font-medium">{idx + 1}</td>
                                            <td className="px-4 py-1.5 text-left font-bold border border-slate-200 text-slate-800">{cr.name}</td>
                                            <td className="px-3 py-1.5 text-center font-semibold text-slate-800 border border-slate-200">{cr.total}</td>
                                            <td className="px-3 py-1.5 text-center font-bold text-emerald-700 border border-slate-200">{cr.persentase}%</td>
                                            <td className="px-3 py-1.5 text-right font-semibold text-teal-800 border border-slate-200 bg-teal-50/30 whitespace-nowrap tabular-nums">{formatRupiah(cr.avg_upah)}</td>
                                        </tr>
                                    ))}
                                    <tr className="bg-emerald-100 font-extrabold text-emerald-950 sticky bottom-0">
                                        <td colSpan="2" className="px-4 py-2 text-center border border-slate-300">Total Terdata</td>
                                        <td className="px-3 py-2 text-center border border-slate-300">{totalPopulatedCurrent}</td>
                                        <td className="px-3 py-2 text-center border border-slate-300">100%</td>
                                        <td className="px-3 py-2 text-right border border-slate-300 bg-teal-200/70 text-teal-950 whitespace-nowrap tabular-nums">{formatRupiah(current_exist.avg_upah)}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

// -----------------------------------------------------------------------------------------
// TAB 7: Pendapatan Mandor (Rata-Rata Upah Kerja Exist per Jabatan Saat Ini & per Kebun)
// -----------------------------------------------------------------------------------------
const WILAYAH_KERJA_COLORS = [
    '#f97316', // Orange
    '#2563eb', // Blue
    '#16a34a', // Green
    '#9333ea', // Purple
    '#e11d48', // Rose
    '#0891b2', // Cyan
    '#eab308', // Yellow
    '#0f766e', // Teal
];

function TabPendapatanMandor({ data, selectedYears }) {
    const {
        kebun_list = [],
        jabatan_list = [],
        matrix = [],
        wilayah_kerja_matrix = [],
        jabatan_totals = {},
        overall = {},
        empty_jabatan_count = 0,
        chart_data = [],
        wilayah_kerja_list = [],
        jabatan_wilayah_chart_data = [],
    } = data || {};

    const yearSummaryLabel = selectedYears?.length ? selectedYears.join(', ') : '-';

    const [jabatanPage, setJabatanPage] = useState(1);
    const JABATAN_PER_PAGE = 8;
    const [heatmapEnabled, setHeatmapEnabled] = useState(true);
    const neutralBandPct = 0.1; // 10% di bawah rata-rata sebagai zona putih netral

    useEffect(() => {
        setJabatanPage(1);
    }, [jabatan_wilayah_chart_data]);

    // Hitung statistik keseluruhan (avg, min, max) dari seluruh sel Kebun x Jabatan untuk heatmap global
    const globalHeatmapStats = useMemo(() => {
        const allVals = [];
        matrix.forEach((row) => {
            jabatan_list.forEach((jab) => {
                const cell = row.jabatan?.[jab];
                if (cell && cell.avg_upah !== null && cell.count > 0) {
                    allVals.push(Number(cell.avg_upah));
                }
            });
        });

        const kebunAvgs = matrix
            .map((r) => (r.avg_upah !== null && r.count > 0 ? Number(r.avg_upah) : null))
            .filter((v) => v !== null);
        const wkVals = [];
        wilayah_kerja_matrix.forEach((wkRow) => {
            jabatan_list.forEach((jab) => {
                const cell = wkRow.jabatan?.[jab];
                if (cell && cell.avg_upah !== null && cell.count > 0) {
                    wkVals.push(Number(cell.avg_upah));
                }
            });
            if (wkRow.avg_upah !== null && wkRow.count > 0) {
                wkVals.push(Number(wkRow.avg_upah));
            }
        });
        const combinedVals = [...allVals, ...kebunAvgs, ...wkVals];

        const backendOverallAvg = overall?.avg_upah;
        const computedAvg = allVals.length > 0 ? allVals.reduce((a, b) => a + b, 0) / allVals.length : null;

        return {
            avg: backendOverallAvg !== null && backendOverallAvg !== undefined ? Number(backendOverallAvg) : computedAvg,
            min: combinedVals.length > 0 ? Math.min(...combinedVals) : null,
            max: combinedVals.length > 0 ? Math.max(...combinedVals) : null,
        };
    }, [matrix, wilayah_kerja_matrix, jabatan_list, overall]);

    const lerpRgb = (c1, c2, t) => {
        const clamped = Math.min(1, Math.max(0, t));
        const r = Math.round(c1[0] + (c2[0] - c1[0]) * clamped);
        const g = Math.round(c1[1] + (c2[1] - c1[1]) * clamped);
        const b = Math.round(c1[2] + (c2[2] - c1[2]) * clamped);
        return `rgb(${r}, ${g}, ${b})`;
    };

    const getHeatmapCellMeta = (val, stat) => {
        if (!heatmapEnabled || val === null || val === undefined || !stat || !stat.avg || stat.avg <= 0) {
            return {
                tdStyle: undefined,
                primaryClass: 'text-slate-800',
                subClass: 'text-slate-400',
                tooltipText: undefined,
            };
        }

        const num = Number(val);
        const avg = Number(stat.avg);
        const min = stat.min !== null ? Number(stat.min) : avg;
        const max = stat.max !== null ? Number(stat.max) : avg;
        const diffRatio = (num - avg) / avg;
        const diffPctLabel = `${diffRatio >= 0 ? '+' : ''}${(diffRatio * 100).toFixed(1)}%`;

        if (diffRatio > 0) {
            const t = max > avg ? Math.min(1, Math.max(0, (num - avg) / (max - avg))) : 0.45;
            // Hijau muda (#dcfce7) -> Hijau tua (#15803d)
            const bg = lerpRgb([220, 252, 231], [21, 128, 61], t);
            const isDark = t >= 0.55;
            return {
                tdStyle: { backgroundColor: bg },
                primaryClass: isDark ? 'text-white' : 'text-emerald-950',
                subClass: isDark ? 'text-emerald-100' : 'text-emerald-800',
                tooltipText: `Di atas rata-rata keseluruhan (${diffPctLabel} dari ${formatRupiah(avg)})`,
            };
        }

        if (diffRatio >= -neutralBandPct) {
            return {
                tdStyle: { backgroundColor: '#ffffff' },
                primaryClass: 'text-slate-800',
                subClass: 'text-slate-500',
                tooltipText: `Netral (${diffPctLabel} dari ${formatRupiah(avg)}, batas -${Math.round(neutralBandPct * 100)}%)`,
            };
        }

        const lowerStart = avg * (1 - neutralBandPct);
        const t = min < lowerStart ? Math.min(1, Math.max(0, (lowerStart - num) / (lowerStart - min))) : 0.45;
        // Merah muda (#fee2e2) -> Merah tua (#b91c1c)
        const bg = lerpRgb([254, 226, 226], [185, 28, 28], t);
        const isDark = t >= 0.55;
        return {
            tdStyle: { backgroundColor: bg },
            primaryClass: isDark ? 'text-white' : 'text-rose-950',
            subClass: isDark ? 'text-rose-100' : 'text-rose-800',
            tooltipText: `Di bawah batas toleransi (${diffPctLabel} dari ${formatRupiah(avg)})`,
        };
    };

    const totalJabatanItems = jabatan_wilayah_chart_data.length;
    const totalJabatanPages = Math.max(1, Math.ceil(totalJabatanItems / JABATAN_PER_PAGE));
    const safeJabatanPage = Math.min(jabatanPage, totalJabatanPages);
    const jabatanStartIdx = (safeJabatanPage - 1) * JABATAN_PER_PAGE;
    const paginatedJabatanChartData = jabatan_wilayah_chart_data.slice(
        jabatanStartIdx,
        jabatanStartIdx + JABATAN_PER_PAGE
    );

    const rotateXLabels = chart_data.length > 5;
    const rotateJabatanLabels = paginatedJabatanChartData.length > 5;

    // Skala sumbu Y kelipatan 1.000.000 dengan ruang ekstra +1.000.000 di atas nilai maksimum
    const buildMillionAxis = (maxVal) => {
        const step = 1_000_000;
        const yMax = maxVal > 0
            ? Math.ceil(maxVal / step) * step + step
            : step * 5;
        const ticks = [];
        for (let v = 0; v <= yMax; v += step) {
            ticks.push(v);
        }
        return { yMax, ticks };
    };

    const maxKebunAvg = chart_data.reduce((max, item) => Math.max(max, Number(item.avg_upah) || 0), 0);
    const { yMax: kebunYMax, ticks: kebunYTicks } = buildMillionAxis(maxKebunAvg);

    const maxWilayahAvg = jabatan_wilayah_chart_data.reduce((max, row) => {
        let rowMax = max;
        wilayah_kerja_list.forEach((wk) => {
            rowMax = Math.max(rowMax, Number(row[wk]) || 0);
        });
        return rowMax;
    }, 0);
    const { yMax: wilayahYMax, ticks: wilayahYTicks } = buildMillionAxis(maxWilayahAvg);

    if (!data) return null;

    const formatFullRupiahTick = (val) => {
        const num = Number(val);
        if (Number.isNaN(num)) return '0';
        return new Intl.NumberFormat('id-ID').format(num);
    };

    return (
        <div className="space-y-6">
            {/* 1. TABEL RATA-RATA PENDAPATAN PER JABATAN DI SETIAP KEBUN */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 mt-0.5">
                            <Wallet className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-slate-800">
                                Rata-Rata Pendapatan per Jabatan di Setiap Kebun
                            </h2>
                            <p className="text-xs text-slate-500">
                                Rata-rata upah kerja Mandor (Exist &amp; Resign dengan upah &gt; 0) berdasarkan Jabatan Saat Ini untuk tahun angkatan {yearSummaryLabel}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {empty_jabatan_count > 0 && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                {empty_jabatan_count} tanpa jabatan saat ini
                            </span>
                        )}
                        <span className="px-3 py-1 rounded-full text-xs font-bold border border-teal-200 text-teal-800 bg-teal-50">
                            {kebun_list.length} Kebun • {jabatan_list.length} Jabatan
                        </span>
                    </div>
                </div>

                {/* Bar Legenda & Kontrol Heatmap 3 Warna */}
                {matrix.length > 0 && jabatan_list.length > 0 && (
                    <div className="px-5 py-2.5 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 text-[11px]">
                        <div className="flex flex-wrap items-center gap-3">
                            <span className="font-bold text-slate-600">
                                Heatmap (vs Rata-Rata Keseluruhan{globalHeatmapStats.avg ? `: ${formatRupiah(Math.round(globalHeatmapStats.avg))}` : ''}):
                            </span>
                            <div className="flex items-center gap-1.5">
                                <span className="inline-block w-3.5 h-3.5 rounded-xs border border-rose-700" style={{ backgroundColor: '#b91c1c' }} />
                                <span className="inline-block w-3.5 h-3.5 rounded-xs border border-rose-300" style={{ backgroundColor: '#fee2e2' }} />
                                <span className="text-rose-800 font-semibold">&lt; -10%</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="inline-block w-3.5 h-3.5 rounded-xs border border-slate-300 bg-white" />
                                <span className="text-slate-700 font-semibold">Netral (-10% s/d Rata-Rata)</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="inline-block w-3.5 h-3.5 rounded-xs border border-emerald-300" style={{ backgroundColor: '#dcfce7' }} />
                                <span className="inline-block w-3.5 h-3.5 rounded-xs border border-emerald-700" style={{ backgroundColor: '#15803d' }} />
                                <span className="text-emerald-800 font-semibold">&gt; Rata-Rata</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none font-semibold text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={heatmapEnabled}
                                    onChange={(e) => setHeatmapEnabled(e.target.checked)}
                                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                                />
                                <span>Aktifkan Heatmap</span>
                            </label>
                        </div>
                    </div>
                )}

                {matrix.length === 0 || jabatan_list.length === 0 ? (
                    <div className="py-12 px-6 text-center text-slate-400 text-xs">
                        Belum ada data upah kerja dan jabatan saat ini untuk Mandor pada filter yang dipilih.
                    </div>
                ) : (
                    <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                        <table className="w-full text-xs text-slate-700 border-collapse">
                            <thead className="sticky top-0 z-20">
                                <tr className="bg-[#0f766e] text-white font-bold">
                                    <th className="sticky left-0 z-30 bg-[#0f766e] px-4 py-3 text-left border border-teal-800 min-w-[150px] shadow-xs">
                                        Kebun (Penempatan)
                                    </th>
                                    {jabatan_list.map((jab) => (
                                        <th
                                            key={jab}
                                            className="px-3 py-3 text-right border border-teal-800 min-w-[135px] whitespace-nowrap"
                                        >
                                            {jab}
                                        </th>
                                    ))}
                                    <th className="px-4 py-3 text-right border border-teal-800 bg-[#115e59] min-w-[145px] whitespace-nowrap">
                                        Rata-Rata Kebun
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {matrix.map((row) => (
                                    <tr key={row.kebun} className="hover:bg-slate-50/80 transition-colors">
                                        <td className="sticky left-0 z-10 bg-emerald-50/80 px-4 py-2.5 font-bold text-slate-800 border border-slate-200 whitespace-nowrap">
                                            {row.kebun}
                                        </td>
                                        {jabatan_list.map((jab) => {
                                            const cell = row.jabatan?.[jab];
                                            const hasVal = cell && cell.avg_upah !== null && cell.count > 0;
                                            const hm = hasVal
                                                ? getHeatmapCellMeta(cell.avg_upah, globalHeatmapStats)
                                                : { tdStyle: undefined, primaryClass: 'text-slate-800', subClass: 'text-slate-400', tooltipText: undefined };
                                            return (
                                                <td
                                                    key={jab}
                                                    style={hm.tdStyle}
                                                    title={hm.tooltipText}
                                                    className="px-3 py-2 text-right border border-slate-200 whitespace-nowrap tabular-nums transition-colors"
                                                >
                                                    {hasVal ? (
                                                        <div>
                                                            <div className={`font-semibold ${hm.primaryClass}`}>
                                                                {formatRupiah(cell.avg_upah)}
                                                            </div>
                                                            <div className={`text-[10px] ${hm.subClass}`}>
                                                                {cell.count} mandor
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="text-slate-300">-</span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                        {(() => {
                                            const hasRowAvg = row.avg_upah !== null && row.count > 0;
                                            const hmRow = hasRowAvg
                                                ? getHeatmapCellMeta(row.avg_upah, globalHeatmapStats)
                                                : { tdStyle: undefined, primaryClass: 'text-teal-900', subClass: 'text-teal-700/70', tooltipText: undefined };
                                            return (
                                                <td
                                                    style={hmRow.tdStyle}
                                                    title={hmRow.tooltipText}
                                                    className={`px-4 py-2 text-right border border-slate-200 whitespace-nowrap tabular-nums transition-colors ${
                                                        !heatmapEnabled || !hasRowAvg ? 'bg-teal-50/50' : ''
                                                    }`}
                                                >
                                                    {row.avg_upah !== null ? (
                                                        <div>
                                                            <div className={`font-bold ${heatmapEnabled && hasRowAvg ? hmRow.primaryClass : 'text-teal-900'}`}>
                                                                {formatRupiah(row.avg_upah)}
                                                            </div>
                                                            <div className={`text-[10px] ${heatmapEnabled && hasRowAvg ? hmRow.subClass : 'text-teal-700/70'}`}>
                                                                {row.count} mandor
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="text-slate-300">-</span>
                                                    )}
                                                </td>
                                            );
                                        })()}
                                    </tr>
                                ))}
                                {wilayah_kerja_matrix.length > 0 && (
                                    <>
                                        <tr className="bg-orange-100/90 text-orange-950 font-bold text-[11px] uppercase tracking-wider">
                                            <td
                                                colSpan={jabatan_list.length + 2}
                                                className="sticky left-0 z-10 px-4 py-2 border border-orange-200 bg-orange-100/90"
                                            >
                                                Rata-Rata Pendapatan Berdasarkan Wilayah Kerja
                                            </td>
                                        </tr>
                                        {wilayah_kerja_matrix.map((wkRow) => (
                                            <tr key={`wk-${wkRow.wilayah_kerja}`} className="bg-orange-50/50 hover:bg-orange-100/50 transition-colors">
                                                <td className="sticky left-0 z-10 bg-orange-100 px-4 py-2.5 font-bold text-orange-950 border border-orange-200 whitespace-nowrap">
                                                    {wkRow.wilayah_kerja}
                                                </td>
                                                {jabatan_list.map((jab) => {
                                                    const cell = wkRow.jabatan?.[jab];
                                                    const hasVal = cell && cell.avg_upah !== null && cell.count > 0;
                                                    const hm = hasVal
                                                        ? getHeatmapCellMeta(cell.avg_upah, globalHeatmapStats)
                                                        : { tdStyle: undefined, primaryClass: 'text-slate-800', subClass: 'text-orange-700/80', tooltipText: undefined };
                                                    return (
                                                        <td
                                                            key={jab}
                                                            style={hm.tdStyle}
                                                            title={hm.tooltipText}
                                                            className="px-3 py-2 text-right border border-orange-200/80 whitespace-nowrap tabular-nums transition-colors"
                                                        >
                                                            {hasVal ? (
                                                                <div>
                                                                    <div className={`font-semibold ${heatmapEnabled ? hm.primaryClass : 'text-slate-800'}`}>
                                                                        {formatRupiah(cell.avg_upah)}
                                                                    </div>
                                                                    <div className={`text-[10px] ${heatmapEnabled ? hm.subClass : 'text-orange-700/80'}`}>
                                                                        {cell.count} mandor
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <span className="text-slate-300">-</span>
                                                            )}
                                                        </td>
                                                    );
                                                })}
                                                {(() => {
                                                    const hasWkAvg = wkRow.avg_upah !== null && wkRow.count > 0;
                                                    const hmWk = hasWkAvg
                                                        ? getHeatmapCellMeta(wkRow.avg_upah, globalHeatmapStats)
                                                        : { tdStyle: undefined, primaryClass: 'text-orange-950', subClass: 'text-orange-800/80', tooltipText: undefined };
                                                    return (
                                                        <td
                                                            style={hmWk.tdStyle}
                                                            title={hmWk.tooltipText}
                                                            className={`px-4 py-2 text-right border border-orange-200 whitespace-nowrap tabular-nums transition-colors ${
                                                                !heatmapEnabled || !hasWkAvg ? 'bg-orange-100/80' : ''
                                                            }`}
                                                        >
                                                            {wkRow.avg_upah !== null ? (
                                                                <div>
                                                                    <div className={`font-bold ${heatmapEnabled && hasWkAvg ? hmWk.primaryClass : 'text-orange-950'}`}>
                                                                        {formatRupiah(wkRow.avg_upah)}
                                                                    </div>
                                                                    <div className={`text-[10px] ${heatmapEnabled && hasWkAvg ? hmWk.subClass : 'text-orange-800/80'}`}>
                                                                        {wkRow.count} mandor
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <span className="text-slate-300">-</span>
                                                            )}
                                                        </td>
                                                    );
                                                })()}
                                            </tr>
                                        ))}
                                    </>
                                )}
                                <tr className="bg-teal-100 font-extrabold text-teal-950 sticky bottom-0 z-20">
                                    <td className="sticky left-0 z-30 bg-teal-100 px-4 py-2.5 text-left border border-slate-300 whitespace-nowrap">
                                        Rata-Rata Keseluruhan
                                    </td>
                                    {jabatan_list.map((jab) => {
                                        const tot = jabatan_totals?.[jab];
                                        return (
                                            <td
                                                key={jab}
                                                className="px-3 py-2.5 text-right border border-slate-300 whitespace-nowrap tabular-nums"
                                            >
                                                {tot && tot.avg_upah !== null ? (
                                                    <div>
                                                        <div>{formatRupiah(tot.avg_upah)}</div>
                                                        <div className="text-[10px] font-semibold text-teal-800/80">
                                                            {tot.count} mandor
                                                        </div>
                                                    </div>
                                                ) : (
                                                    '-'
                                                )}
                                            </td>
                                        );
                                    })}
                                    <td className="px-4 py-2.5 text-right border border-slate-300 bg-teal-200/80 whitespace-nowrap tabular-nums">
                                        {overall?.avg_upah !== null ? (
                                            <div>
                                                <div>{formatRupiah(overall.avg_upah)}</div>
                                                <div className="text-[10px] font-semibold text-teal-900/80">
                                                    {overall.count} mandor
                                                </div>
                                            </div>
                                        ) : (
                                            '-'
                                        )}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* 2 & 3. DUA GRAFIK PENDAPATAN DALAM 1 BARIS (2 KOLOM) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                {/* 2. DIAGRAM BATANG RATA-RATA PENDAPATAN PER KEBUN */}
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-4 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <h2 className="text-base font-bold text-slate-800">
                            Grafik Rata-Rata Pendapatan per Kebun
                        </h2>
                        <p className="text-xs text-slate-500">
                            Perbandingan rata-rata upah kerja Mandor (Exist &amp; Resign dengan upah &gt; 0) di setiap kebun (penempatan)
                        </p>
                    </div>
                    {overall?.avg_upah !== null && (
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums">
                            Rata-Rata Total: {formatRupiah(overall.avg_upah)}
                        </span>
                    )}
                </div>

                {chart_data.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-xs">
                        Belum ada data rata-rata pendapatan per kebun pada filter yang dipilih.
                    </div>
                ) : (
                    <div className="w-full flex-1 pt-2">
                        <div className="h-[440px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    data={chart_data}
                                    margin={{ top: 12, right: 12, left: 4, bottom: rotateXLabels ? 44 : 16 }}
                                >
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis
                                    dataKey="name"
                                    stroke="#64748b"
                                    fontSize={10}
                                    fontWeight={600}
                                    tickLine={false}
                                    interval={0}
                                    angle={rotateXLabels ? -35 : 0}
                                    textAnchor={rotateXLabels ? 'end' : 'middle'}
                                    height={rotateXLabels ? 70 : 30}
                                />
                                <YAxis
                                    stroke="#64748b"
                                    fontSize={10}
                                    tickLine={false}
                                    axisLine={false}
                                    width={78}
                                    domain={[0, kebunYMax]}
                                    ticks={kebunYTicks}
                                    tickFormatter={formatFullRupiahTick}
                                />
                                <Tooltip
                                    content={({ active, payload }) => {
                                        if (!active || !payload || !payload.length) return null;
                                        const item = payload[0].payload;
                                        return (
                                            <div className="bg-slate-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-[220px]">
                                                <div className="font-bold text-slate-100 border-b border-slate-700 pb-1">
                                                    {item.name}
                                                </div>
                                                <div className="flex justify-between items-center text-slate-300">
                                                    <span>Rata-Rata Upah:</span>
                                                    <span className="font-bold text-teal-300 tabular-nums">
                                                        {formatRupiah(item.avg_upah)}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between items-center text-slate-300">
                                                    <span>Jumlah Mandor:</span>
                                                    <span className="font-bold text-emerald-400">
                                                        {item.count} orang
                                                    </span>
                                                </div>
                                                <div className="flex justify-between items-center text-slate-400 border-t border-slate-700 pt-1">
                                                    <span>Min / Max:</span>
                                                    <span className="font-medium text-slate-200 tabular-nums">
                                                        {formatRupiah(item.min_upah)} – {formatRupiah(item.max_upah)}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    }}
                                />
                                <Legend verticalAlign="top" height={32} iconType="circle" />
                                <Bar
                                    dataKey="avg_upah"
                                    name="Rata-Rata Pendapatan (Upah Kerja)"
                                    fill="#0f766e"
                                    radius={[5, 5, 0, 0]}
                                    maxBarSize={32}
                                />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </div>

                {/* 3. DIAGRAM BATANG PERBANDINGAN PENDAPATAN PER JABATAN ANTAR WILAYAH KERJA */}
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs flex flex-col justify-between gap-4 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                        <h2 className="text-base font-bold text-slate-800">
                            Grafik Perbandingan Pendapatan per Jabatan antar Wilayah Kerja
                        </h2>
                        <p className="text-xs text-slate-500">
                            Rata-rata pendapatan per Jabatan Saat Ini yang dibandingkan antar Wilayah Kerja (Exist &amp; Resign dengan upah &gt; 0)
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {totalJabatanItems > 0 && (
                            <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                {totalJabatanItems} Jabatan
                            </span>
                        )}
                        {wilayah_kerja_list.length > 0 && (
                            <span className="px-3 py-1 rounded-full text-xs font-bold bg-orange-50 text-orange-800 border border-orange-200">
                                {wilayah_kerja_list.length} Wilayah Kerja
                            </span>
                        )}
                    </div>
                </div>

                {jabatan_wilayah_chart_data.length === 0 || wilayah_kerja_list.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-xs">
                        Belum ada data Wilayah Kerja dan Jabatan Saat Ini dengan upah kerja &gt; 0 pada filter yang dipilih.
                    </div>
                ) : (
                    <>
                        <div className="overflow-x-auto flex-1">
                            <div className="h-[440px] min-w-[540px] w-full pt-2">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={paginatedJabatanChartData}
                                        margin={{ top: 16, right: 24, left: 16, bottom: rotateJabatanLabels ? 48 : 20 }}
                                    >
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis
                                    dataKey="jabatan"
                                    stroke="#64748b"
                                    fontSize={11}
                                    fontWeight={600}
                                    tickLine={false}
                                    interval={0}
                                    angle={rotateJabatanLabels ? -20 : 0}
                                    textAnchor={rotateJabatanLabels ? 'end' : 'middle'}
                                    height={rotateJabatanLabels ? 70 : 34}
                                />
                                <YAxis
                                    stroke="#64748b"
                                    fontSize={11}
                                    tickLine={false}
                                    axisLine={false}
                                    width={88}
                                    domain={[0, wilayahYMax]}
                                    ticks={wilayahYTicks}
                                    tickFormatter={formatFullRupiahTick}
                                />
                                <Tooltip
                                    content={({ active, payload, label }) => {
                                        if (!active || !payload || !payload.length) return null;
                                        const rowItem = payload[0].payload;
                                        return (
                                            <div className="bg-slate-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-[230px]">
                                                <div className="font-bold text-slate-100 border-b border-slate-700 pb-1">
                                                    {label}
                                                </div>
                                                {payload.map((entry) => {
                                                    const cnt = rowItem.counts?.[entry.dataKey] ?? 0;
                                                    return (
                                                        <div key={entry.dataKey} className="flex items-center justify-between gap-4">
                                                            <span className="flex items-center gap-1.5 text-slate-200 font-medium">
                                                                <span
                                                                    className="w-2.5 h-2.5 rounded-xs inline-block shrink-0"
                                                                    style={{ backgroundColor: entry.color }}
                                                                />
                                                                <span>{entry.name} ({cnt})</span>
                                                            </span>
                                                            <span className="font-bold text-white tabular-nums">
                                                                {formatRupiah(entry.value)}
                                                            </span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        );
                                    }}
                                />
                                <Legend verticalAlign="top" height={36} iconType="circle" />
                                {wilayah_kerja_list.map((wk, idx) => (
                                    <Bar
                                        key={wk}
                                        dataKey={wk}
                                        name={wk}
                                        fill={WILAYAH_KERJA_COLORS[idx % WILAYAH_KERJA_COLORS.length]}
                                        radius={[6, 6, 0, 0]}
                                        maxBarSize={36}
                                    />
                                ))}
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {totalJabatanPages > 1 && (
                            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                                <div>
                                    Menampilkan <span className="font-bold text-slate-900">{jabatanStartIdx + 1}–{Math.min(jabatanStartIdx + JABATAN_PER_PAGE, totalJabatanItems)}</span> dari <span className="font-bold text-slate-900">{totalJabatanItems}</span> jabatan
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        disabled={safeJabatanPage <= 1}
                                        onClick={() => setJabatanPage((p) => Math.max(1, p - 1))}
                                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-transparent font-semibold transition inline-flex items-center gap-1"
                                    >
                                        <ChevronLeft className="w-3.5 h-3.5" />
                                        <span>Sebelumnya</span>
                                    </button>
                                    <span className="px-2.5 font-mono font-bold text-slate-700">
                                        {safeJabatanPage} / {totalJabatanPages}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={safeJabatanPage >= totalJabatanPages}
                                        onClick={() => setJabatanPage((p) => Math.min(totalJabatanPages, p + 1))}
                                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-transparent font-semibold transition inline-flex items-center gap-1"
                                    >
                                        <span>Berikutnya</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
            </div>
        </div>
    );
}

// -----------------------------------------------------------------------------------------
// TAB 8: Competency Mapping (Scatter Plot Teknis vs Non Teknis - Mandor Aktif)
// -----------------------------------------------------------------------------------------
const COMPETENCY_QUADRANTS = {
    mentoring: {
        key: 'mentoring',
        title: 'Mentoring',
        subtitle: 'Pendampingan User/Asisten/Askep',
        color: '#2563eb',
        areaFill: 'rgba(37, 99, 235, 0.06)',
        badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
        cardClass: 'border-blue-200 bg-blue-50/70 hover:bg-blue-100/70',
        cardActiveClass: 'border-blue-600 bg-blue-100 ring-2 ring-blue-500/30',
        dotBg: 'bg-blue-600',
        textAccent: 'text-blue-800',
    },
    talent: {
        key: 'talent',
        title: 'Potensi Talent',
        subtitle: 'Promosi Jabatan Produksi/ Program FAT',
        color: '#16a34a',
        areaFill: 'rgba(22, 163, 74, 0.06)',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        cardClass: 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70',
        cardActiveClass: 'border-emerald-600 bg-emerald-100 ring-2 ring-emerald-500/30',
        dotBg: 'bg-emerald-600',
        textAccent: 'text-emerald-800',
    },
    refreshment: {
        key: 'refreshment',
        title: 'Program Refreshment',
        subtitle: 'KKM & Famgath',
        color: '#e11d48',
        areaFill: 'rgba(225, 29, 72, 0.06)',
        badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
        cardClass: 'border-rose-200 bg-rose-50/70 hover:bg-rose-100/70',
        cardActiveClass: 'border-rose-600 bg-rose-100 ring-2 ring-rose-500/30',
        dotBg: 'bg-rose-600',
        textAccent: 'text-rose-800',
    },
    coaching: {
        key: 'coaching',
        title: 'Coaching',
        subtitle: 'Pembinaan by TC & Kebun',
        color: '#d97706',
        areaFill: 'rgba(217, 119, 6, 0.06)',
        badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
        cardClass: 'border-amber-200 bg-amber-50/70 hover:bg-amber-100/70',
        cardActiveClass: 'border-amber-600 bg-amber-100 ring-2 ring-amber-500/30',
        dotBg: 'bg-amber-600',
        textAccent: 'text-amber-800',
    },
};

function classifyCompetencyQuadrant(teknis, nonTeknis, threshold = 2.5) {
    if (teknis < threshold && nonTeknis >= threshold) return 'mentoring';
    if (teknis >= threshold && nonTeknis >= threshold) return 'talent';
    if (teknis < threshold && nonTeknis < threshold) return 'refreshment';
    return 'coaching';
}

function TabCompetencyMapping({ data, selectedYears }) {
    if (!data) return null;

    const {
        points = [],
        total_exist = 0,
        empty_count = 0,
        threshold = 2.5,
    } = data;

    const [activeQuadrant, setActiveQuadrant] = useState('all');
    const [showLabels, setShowLabels] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    const yearSummaryLabel = selectedYears?.length ? selectedYears.join(', ') : '-';

    const enrichedPoints = useMemo(() => {
        return points.map((p) => {
            const qKey = classifyCompetencyQuadrant(p.teknis, p.non_teknis, threshold);
            const firstName = String(p.nama_lengkap || '').trim().split(/\s+/)[0] || p.nama_lengkap;
            return {
                ...p,
                quadrant: qKey,
                short_name: firstName.length > 14 ? `${firstName.slice(0, 12)}…` : firstName,
            };
        });
    }, [points, threshold]);

    const groupedByQuadrant = useMemo(() => {
        const groups = {
            mentoring: [],
            talent: [],
            refreshment: [],
            coaching: [],
        };
        enrichedPoints.forEach((p) => {
            if (groups[p.quadrant]) {
                groups[p.quadrant].push(p);
            }
        });
        return groups;
    }, [enrichedPoints]);

    const filteredTableRows = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return enrichedPoints.filter((p) => {
            if (activeQuadrant !== 'all' && p.quadrant !== activeQuadrant) {
                return false;
            }
            if (!q) return true;
            return (
                (p.nama_lengkap || '').toLowerCase().includes(q) ||
                (p.penempatan || '').toLowerCase().includes(q) ||
                (p.jabatan || '').toLowerCase().includes(q) ||
                (p.wilayah_kerja || '').toLowerCase().includes(q)
            );
        });
    }, [enrichedPoints, activeQuadrant, searchTerm]);

    const handleToggleQuadrant = (qKey) => {
        setActiveQuadrant((prev) => (prev === qKey ? 'all' : qKey));
    };

    const matrixOrder = ['mentoring', 'talent', 'refreshment', 'coaching'];

    return (
        <div className="space-y-6">
            {/* HEADER + SCATTER + MATRIKS 2x2 */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-start gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                            <Target className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-slate-800">
                                Competency Mapping Mandor Aktif (Teknis vs Non Teknis)
                            </h2>
                            <p className="text-xs text-slate-500">
                                Sebaran skor Teknis (Sumbu X) dan Non Teknis (Sumbu Y) rentang 0,0 – 5,0 dengan batas kuadran {threshold} untuk tahun angkatan {yearSummaryLabel}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {empty_count > 0 && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                {empty_count} mandor aktif belum memiliki skor
                            </span>
                        )}
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {enrichedPoints.length} / {total_exist} Mandor Terpetakan
                        </span>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 cursor-pointer select-none hover:bg-slate-200/70 transition">
                            <input
                                type="checkbox"
                                checked={showLabels}
                                onChange={(e) => setShowLabels(e.target.checked)}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 accent-emerald-600"
                            />
                            <span>Tampilkan Nama</span>
                        </label>
                    </div>
                </div>

                {enrichedPoints.length === 0 ? (
                    <div className="py-14 text-center text-slate-400 text-xs space-y-1">
                        <p className="font-semibold text-slate-600">Belum ada data skor Teknis &amp; Non Teknis untuk Mandor Aktif.</p>
                        <p>Silakan lengkapi kolom Teknis dan Non Teknis di halaman Database Mandor.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                        {/* KIRI (8 COL): SCATTER PLOT 4 KUADRAN */}
                        <div className="lg:col-span-8 bg-slate-50/40 rounded-2xl border border-slate-200/80 p-4 flex flex-col">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-bold text-slate-700">
                                    Sebaran Hasil Monitoring Mandor Aktif
                                </span>
                                {activeQuadrant !== 'all' && (
                                    <button
                                        type="button"
                                        onClick={() => setActiveQuadrant('all')}
                                        className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 underline"
                                    >
                                        Tampilkan Semua Kuadran
                                    </button>
                                )}
                            </div>

                            <div className="h-[460px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <ScatterChart margin={{ top: 20, right: 28, bottom: 32, left: 16 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />

                                        {/* 4 Kuadran Pastel Background + Corner Labels */}
                                        <ReferenceArea
                                            x1={0}
                                            x2={threshold}
                                            y1={threshold}
                                            y2={5}
                                            fill={COMPETENCY_QUADRANTS.mentoring.areaFill}
                                            fillOpacity={1}
                                            label={{
                                                value: 'Mentoring',
                                                position: 'insideTopLeft',
                                                fill: '#1d4ed8',
                                                fontSize: 11,
                                                fontWeight: 700,
                                            }}
                                        />
                                        <ReferenceArea
                                            x1={threshold}
                                            x2={5}
                                            y1={threshold}
                                            y2={5}
                                            fill={COMPETENCY_QUADRANTS.talent.areaFill}
                                            fillOpacity={1}
                                            label={{
                                                value: 'Potensi Talent',
                                                position: 'insideTopRight',
                                                fill: '#15803d',
                                                fontSize: 11,
                                                fontWeight: 700,
                                            }}
                                        />
                                        <ReferenceArea
                                            x1={0}
                                            x2={threshold}
                                            y1={0}
                                            y2={threshold}
                                            fill={COMPETENCY_QUADRANTS.refreshment.areaFill}
                                            fillOpacity={1}
                                            label={{
                                                value: 'Program Refreshment',
                                                position: 'insideBottomLeft',
                                                fill: '#be123c',
                                                fontSize: 11,
                                                fontWeight: 700,
                                            }}
                                        />
                                        <ReferenceArea
                                            x1={threshold}
                                            x2={5}
                                            y1={0}
                                            y2={threshold}
                                            fill={COMPETENCY_QUADRANTS.coaching.areaFill}
                                            fillOpacity={1}
                                            label={{
                                                value: 'Coaching',
                                                position: 'insideBottomRight',
                                                fill: '#b45309',
                                                fontSize: 11,
                                                fontWeight: 700,
                                            }}
                                        />

                                        {/* Garis Tengah Kuadran */}
                                        <ReferenceLine x={threshold} stroke="#64748b" strokeDasharray="4 4" strokeWidth={1.5} />
                                        <ReferenceLine y={threshold} stroke="#64748b" strokeDasharray="4 4" strokeWidth={1.5} />

                                        <XAxis
                                            type="number"
                                            dataKey="teknis"
                                            name="Teknis"
                                            domain={[0, 5]}
                                            ticks={[0, 1, 2, 2.5, 3, 4, 5]}
                                            stroke="#64748b"
                                            fontSize={11}
                                            tickLine={false}
                                            label={{
                                                value: 'Teknis',
                                                position: 'insideBottom',
                                                offset: -18,
                                                fill: '#334155',
                                                fontSize: 12,
                                                fontWeight: 700,
                                            }}
                                        />
                                        <YAxis
                                            type="number"
                                            dataKey="non_teknis"
                                            name="Non Teknis"
                                            domain={[0, 5]}
                                            ticks={[0, 1, 2, 2.5, 3, 4, 5]}
                                            stroke="#64748b"
                                            fontSize={11}
                                            tickLine={false}
                                            width={42}
                                            label={{
                                                value: 'Non Teknis',
                                                angle: -90,
                                                position: 'insideLeft',
                                                offset: 4,
                                                fill: '#334155',
                                                fontSize: 12,
                                                fontWeight: 700,
                                            }}
                                        />
                                        <ZAxis range={[100, 100]} />

                                        <Tooltip
                                            cursor={{ strokeDasharray: '3 3' }}
                                            content={({ active, payload }) => {
                                                if (!active || !payload || !payload.length) return null;
                                                const item = payload[0].payload;
                                                const qMeta = COMPETENCY_QUADRANTS[item.quadrant];
                                                return (
                                                    <div className="bg-slate-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-[230px]">
                                                        <div className="font-bold text-slate-100 border-b border-slate-700 pb-1">
                                                            {item.nama_lengkap}
                                                        </div>
                                                        <div className="text-[11px] text-slate-300">
                                                            {item.jabatan} • {item.penempatan}
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-2 pt-1">
                                                            <div className="bg-slate-800/80 rounded-lg px-2 py-1">
                                                                <span className="text-[10px] text-slate-400 block">Teknis (X)</span>
                                                                <span className="font-bold text-white tabular-nums">{item.teknis}</span>
                                                            </div>
                                                            <div className="bg-slate-800/80 rounded-lg px-2 py-1">
                                                                <span className="text-[10px] text-slate-400 block">Non Teknis (Y)</span>
                                                                <span className="font-bold text-white tabular-nums">{item.non_teknis}</span>
                                                            </div>
                                                        </div>
                                                        {qMeta && (
                                                            <div className="pt-1 border-t border-slate-700">
                                                                <div className="flex items-center gap-1.5 font-bold" style={{ color: qMeta.color === '#2563eb' ? '#60a5fa' : qMeta.color === '#16a34a' ? '#4ade80' : qMeta.color === '#e11d48' ? '#fb7185' : '#fbbf24' }}>
                                                                    <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: qMeta.color }} />
                                                                    <span>{qMeta.title}</span>
                                                                </div>
                                                                <div className="text-[10px] text-slate-300 mt-0.5">
                                                                    {qMeta.subtitle}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            }}
                                        />

                                        {matrixOrder.map((qKey) => {
                                            const qMeta = COMPETENCY_QUADRANTS[qKey];
                                            const qPoints = groupedByQuadrant[qKey] || [];
                                            const isDimmed = activeQuadrant !== 'all' && activeQuadrant !== qKey;
                                            return (
                                                <Scatter
                                                    key={qKey}
                                                    name={qMeta.title}
                                                    data={qPoints}
                                                    fill={qMeta.color}
                                                    fillOpacity={isDimmed ? 0.18 : 0.9}
                                                    stroke="#ffffff"
                                                    strokeWidth={1.5}
                                                >
                                                    {showLabels && !isDimmed && (
                                                        <LabelList
                                                            dataKey="short_name"
                                                            position="right"
                                                            offset={6}
                                                            style={{
                                                                fontSize: 10,
                                                                fontWeight: 600,
                                                                fill: '#334155',
                                                                pointerEvents: 'none',
                                                            }}
                                                        />
                                                    )}
                                                </Scatter>
                                            );
                                        })}
                                    </ScatterChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* KANAN (4 COL): MATRIKS KETERANGAN 2x2 INTERAKTIF */}
                        <div className="lg:col-span-4 flex flex-col justify-between gap-3">
                            <div className="space-y-1">
                                <h3 className="text-sm font-bold text-slate-800">
                                    Keterangan Kuadran &amp; Tindak Lanjut
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Klik kotak kuadran di bawah untuk menyorot titik &amp; memfilter daftar mandor.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-3 flex-1">
                                {matrixOrder.map((qKey) => {
                                    const qMeta = COMPETENCY_QUADRANTS[qKey];
                                    const count = (groupedByQuadrant[qKey] || []).length;
                                    const pct = enrichedPoints.length > 0 ? Math.round((count / enrichedPoints.length) * 100) : 0;
                                    const isSelected = activeQuadrant === qKey;

                                    return (
                                        <button
                                            key={qKey}
                                            type="button"
                                            onClick={() => handleToggleQuadrant(qKey)}
                                            className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                                                isSelected ? qMeta.cardActiveClass : qMeta.cardClass
                                            }`}
                                        >
                                            <div className="space-y-1.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                                                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${qMeta.dotBg}`} />
                                                        <span>{qMeta.title}</span>
                                                    </span>
                                                </div>
                                                <p className="text-[11px] font-medium text-slate-700 leading-snug">
                                                    ({qMeta.subtitle})
                                                </p>
                                            </div>

                                            <div className="pt-2 border-t border-slate-900/10 flex items-end justify-between gap-2">
                                                <div>
                                                    <span className={`text-lg font-extrabold tabular-nums ${qMeta.textAccent}`}>
                                                        {count}
                                                    </span>
                                                    <span className="text-[11px] text-slate-600 ml-1">mandor</span>
                                                </div>
                                                <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                                                    {pct}%
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 space-y-1">
                                <div className="font-bold text-slate-700">Panduan Sumbu:</div>
                                <div>• <span className="font-semibold">Atas / Bawah</span>: Skor Non Teknis ≥ {threshold} vs &lt; {threshold}</div>
                                <div>• <span className="font-semibold">Kanan / Kiri</span>: Skor Teknis ≥ {threshold} vs &lt; {threshold}</div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* TABEL DAFTAR MANDOR & KATEGORI KUADRAN */}
            {enrichedPoints.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
                    <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-bold text-slate-800">
                                Daftar Mandor Aktif &amp; Rekomendasi Program
                            </h3>
                            <p className="text-xs text-slate-400">
                                Cari nama mandor (mis. Rafi) untuk langsung melihat skor Teknis, Non Teknis, dan kategori tindak lanjutnya
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder="Cari nama, kebun, jabatan..."
                                    className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 w-56"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Filter Pills */}
                    <div className="px-5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveQuadrant('all')}
                            className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                                activeQuadrant === 'all'
                                    ? 'bg-slate-800 text-white border-slate-800'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                            Semua ({enrichedPoints.length})
                        </button>
                        {matrixOrder.map((qKey) => {
                            const qMeta = COMPETENCY_QUADRANTS[qKey];
                            const cnt = (groupedByQuadrant[qKey] || []).length;
                            const isActive = activeQuadrant === qKey;
                            return (
                                <button
                                    key={qKey}
                                    type="button"
                                    onClick={() => setActiveQuadrant(isActive ? 'all' : qKey)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition ${
                                        isActive
                                            ? qMeta.cardActiveClass + ' text-slate-900'
                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                >
                                    <span className={`w-2 h-2 rounded-full ${qMeta.dotBg}`} />
                                    <span>{qMeta.title} ({cnt})</span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                        <table className="w-full text-xs text-slate-700 border-collapse">
                            <thead className="sticky top-0 z-10">
                                <tr className="bg-slate-800 text-white font-bold">
                                    <th className="px-3 py-2.5 text-center border border-slate-700 w-12">No</th>
                                    <th className="px-4 py-2.5 text-left border border-slate-700">Nama Lengkap</th>
                                    <th className="px-3 py-2.5 text-left border border-slate-700">Kebun</th>
                                    <th className="px-3 py-2.5 text-left border border-slate-700">Jabatan Saat Ini</th>
                                    <th className="px-3 py-2.5 text-left border border-slate-700">Wilayah Kerja</th>
                                    <th className="px-3 py-2.5 text-center border border-slate-700">Teknis</th>
                                    <th className="px-3 py-2.5 text-center border border-slate-700">Non Teknis</th>
                                    <th className="px-4 py-2.5 text-left border border-slate-700">Kategori / Tindak Lanjut</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredTableRows.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="px-4 py-8 text-center text-slate-400">
                                            Tidak ada mandor yang cocok dengan filter atau pencarian.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredTableRows.map((row, idx) => {
                                        const qMeta = COMPETENCY_QUADRANTS[row.quadrant];
                                        return (
                                            <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-3 py-2 text-center text-slate-400 font-medium border border-slate-200">{idx + 1}</td>
                                                <td className="px-4 py-2 font-bold text-slate-900 border border-slate-200 whitespace-nowrap">{row.nama_lengkap}</td>
                                                <td className="px-3 py-2 text-slate-700 border border-slate-200 whitespace-nowrap">{row.penempatan}</td>
                                                <td className="px-3 py-2 text-slate-700 border border-slate-200 whitespace-nowrap">{row.jabatan}</td>
                                                <td className="px-3 py-2 text-slate-600 border border-slate-200 whitespace-nowrap">{row.wilayah_kerja || '-'}</td>
                                                <td className="px-3 py-2 text-center font-bold text-slate-800 border border-slate-200 tabular-nums">{row.teknis}</td>
                                                <td className="px-3 py-2 text-center font-bold text-slate-800 border border-slate-200 tabular-nums">{row.non_teknis}</td>
                                                <td className="px-4 py-2 border border-slate-200 whitespace-nowrap">
                                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${qMeta.badgeClass}`}>
                                                        <span className={`w-2 h-2 rounded-full ${qMeta.dotBg}`} />
                                                        <span>{qMeta.title}</span>
                                                    </span>
                                                    <span className="text-[11px] text-slate-400 ml-2">
                                                        {qMeta.subtitle}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}

// -----------------------------------------------------------------------------------------
// TAB 9: Mandor Resign (Cluster Alasan, Kebun, Tanggal Resign Bulanan 1-12, Jabatan)
// -----------------------------------------------------------------------------------------
function TabMandorResign({ data, selectedYears }) {
    const totalResign = data?.total_resign ?? 0;
    const filledReasonCount = data?.filled_reason_count ?? 0;
    const emptyReasonCount = data?.empty_reason_count ?? 0;
    const reasonClusters = data?.reason_clusters || [];
    const reasonByPenempatan = data?.reason_by_penempatan || {};
    const kebunDistribution = data?.kebun_distribution || [];
    const availableResignYears = data?.available_resign_years || [];
    const defaultResignYear = data?.default_resign_year || '';
    const monthlyByYear = data?.monthly_by_year || {};
    const yearTotals = data?.year_totals || {};
    const parsedDateCount = data?.parsed_date_count ?? 0;
    const unparsedDateCount = data?.unparsed_date_count ?? 0;
    const jabatanDistribution = data?.jabatan_distribution || [];

    const [selectedResignYear, setSelectedResignYear] = useState(defaultResignYear);
    const [selectedPenempatan, setSelectedPenempatan] = useState(null);

    const availablePenempatan = useMemo(
        () => kebunDistribution.map((k) => k.kebun),
        [kebunDistribution]
    );

    useEffect(() => {
        if (!availablePenempatan.length) {
            setSelectedPenempatan(null);
            return;
        }
        setSelectedPenempatan((prev) => {
            if (prev === null) return null;
            const kept = prev.filter((p) => availablePenempatan.includes(p));
            if (kept.length === 0 || kept.length === availablePenempatan.length) {
                return null;
            }
            return kept;
        });
    }, [availablePenempatan]);

    useEffect(() => {
        if (!availableResignYears.length) {
            setSelectedResignYear('');
            return;
        }
        if (!selectedResignYear || !availableResignYears.includes(selectedResignYear)) {
            setSelectedResignYear(defaultResignYear || availableResignYears[0]);
        }
    }, [availableResignYears, defaultResignYear, selectedResignYear]);

    const yearSummaryLabel = selectedYears?.length ? selectedYears.join(', ') : 'Semua Tahun';
    const topKebun = kebunDistribution[0] || null;
    const topReason = reasonClusters.find((r) => r.cluster !== 'Belum Diisi') || reasonClusters[0] || null;

    const isPenempatanFiltered =
        selectedPenempatan !== null &&
        selectedPenempatan.length > 0 &&
        selectedPenempatan.length < availablePenempatan.length;

    const activeReasonStats = useMemo(() => {
        if (!isPenempatanFiltered) {
            return {
                totalResign,
                filledReasonCount,
                emptyReasonCount,
                reasonClusters,
            };
        }

        if (selectedPenempatan.length === 1) {
            const single = reasonByPenempatan[selectedPenempatan[0]];
            if (single) {
                return {
                    totalResign: single.total_resign ?? 0,
                    filledReasonCount: single.filled_reason_count ?? 0,
                    emptyReasonCount: single.empty_reason_count ?? 0,
                    reasonClusters: single.reason_clusters || [],
                };
            }
        }

        let sumTotal = 0;
        let sumFilled = 0;
        let sumEmpty = 0;
        const merged = new Map();

        selectedPenempatan.forEach((p) => {
            const entry = reasonByPenempatan[p];
            if (!entry) return;
            sumTotal += entry.total_resign ?? 0;
            sumFilled += entry.filled_reason_count ?? 0;
            sumEmpty += entry.empty_reason_count ?? 0;

            (entry.reason_clusters || []).forEach((rc) => {
                const mapKey = rc.key || rc.cluster;
                const existing = merged.get(mapKey);
                if (existing) {
                    existing.count += rc.count;
                } else {
                    merged.set(mapKey, {
                        key: mapKey,
                        cluster: rc.cluster,
                        count: rc.count,
                    });
                }
            });
        });

        let belumDiisi = null;
        const list = [];
        merged.forEach((item) => {
            const isEmpty = item.key === '__belum_diisi__' || item.cluster === 'Belum Diisi';
            const formatted = {
                key: item.key,
                cluster: item.cluster,
                count: item.count,
                pct: sumTotal > 0 ? Number(((item.count / sumTotal) * 100).toFixed(1)) : 0,
                pct_filled: !isEmpty && sumFilled > 0 ? Number(((item.count / sumFilled) * 100).toFixed(1)) : null,
            };
            if (isEmpty) {
                belumDiisi = formatted;
            } else {
                list.push(formatted);
            }
        });

        list.sort((a, b) => {
            if (b.count !== a.count) return b.count - a.count;
            return a.cluster.localeCompare(b.cluster);
        });
        if (belumDiisi) {
            list.push(belumDiisi);
        }

        return {
            totalResign: sumTotal,
            filledReasonCount: sumFilled,
            emptyReasonCount: sumEmpty,
            reasonClusters: list,
        };
    }, [
        isPenempatanFiltered,
        selectedPenempatan,
        reasonByPenempatan,
        totalResign,
        filledReasonCount,
        emptyReasonCount,
        reasonClusters,
    ]);

    const populatedReasons = activeReasonStats.reasonClusters.filter(
        (r) => r.key !== '__belum_diisi__' && r.cluster !== 'Belum Diisi'
    );
    const populatedReasonsCount = populatedReasons.length;
    const top10Reasons = populatedReasons.slice(0, 10);

    const activeMonthlySeries = useMemo(() => {
        if (selectedResignYear && monthlyByYear[selectedResignYear]) {
            return monthlyByYear[selectedResignYear];
        }
        const shortNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        const fullNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        return shortNames.map((s, idx) => ({
            month_num: idx + 1,
            month: `${idx + 1} (${s})`,
            short_name: s,
            full_name: fullNames[idx],
            count: 0,
            pct: 0,
        }));
    }, [selectedResignYear, monthlyByYear]);

    const activeYearTotal = selectedResignYear ? (yearTotals[selectedResignYear] ?? 0) : 0;

    return (
        <div className="space-y-6">
            {/* Ringkasan KPI Khusus Mandor Resign */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Mandor Resign</div>
                    <div className="text-2xl font-extrabold text-rose-600 mt-1 tabular-nums">{totalResign.toLocaleString('id-ID')}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Angkatan {yearSummaryLabel}</div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Alasan Resign Terbanyak</div>
                    <div className="text-sm font-extrabold text-slate-900 mt-1.5 truncate" title={topReason?.cluster || '-'}>
                        {topReason ? topReason.cluster : '-'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                        {topReason ? `${topReason.count} mandor (${topReason.pct}%)` : 'Belum ada data'}
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Kebun Resign Tertinggi</div>
                    <div className="text-sm font-extrabold text-slate-900 mt-1.5 truncate" title={topKebun?.kebun || '-'}>
                        {topKebun ? topKebun.kebun : '-'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                        {topKebun ? `${topKebun.resign} resign (${topKebun.pct_share}% total)` : 'Belum ada data'}
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Kelengkapan Data Resign</div>
                    <div className="text-sm font-extrabold text-slate-900 mt-1.5 tabular-nums">
                        {parsedDateCount}/{totalResign} <span className="text-xs font-semibold text-slate-500">Tgl</span> • {filledReasonCount}/{totalResign} <span className="text-xs font-semibold text-slate-500">Alasan</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">Format tanggal DD/MM/YYYY</div>
                </div>
            </div>

            {totalResign === 0 ? (
                <div className="bg-white p-12 rounded-2xl border border-slate-100 shadow-xs text-center space-y-2">
                    <UserX className="w-8 h-8 text-slate-300 mx-auto" />
                    <div className="text-sm font-bold text-slate-700">Tidak ada data Mandor Resign pada filter terpilih</div>
                    <div className="text-xs text-slate-400">Sesuaikan filter Tahun Angkatan atau Region untuk melihat analisis Mandor Resign.</div>
                </div>
            ) : (
                <>
                    {/* GRID ATAS: 1. Cluster Penyebab Resign & 2. Persentase Perbandingan Antar Kebun */}
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                        {/* 1. Top 10 Alasan Resign */}
                        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-5 flex flex-col">
                            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div className="flex items-start gap-2.5">
                                        <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                                            <AlertCircle className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <h2 className="text-base font-extrabold text-slate-800 tracking-wide uppercase">
                                                1. TOP 10 ALASAN RESIGN
                                            </h2>
                                            <p className="text-xs text-slate-500">
                                                10 alasan resign terbanyak dari {populatedReasonsCount} alasan tercatat ({activeReasonStats.filledReasonCount} terisi, {activeReasonStats.emptyReasonCount} belum diisi)
                                            </p>
                                        </div>
                                    </div>
                                    <span className="px-3 py-1 rounded-full text-xs font-bold border border-rose-200 text-rose-700 bg-rose-50/70 self-start sm:self-center whitespace-nowrap">
                                        Top {Math.min(10, populatedReasonsCount)} / {populatedReasonsCount} Alasan
                                    </span>
                                </div>

                                {availablePenempatan.length > 0 && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <ExcelFilterDropdown
                                                label="Penempatan"
                                                items={kebunDistribution.map((k) => ({
                                                    id: k.kebun,
                                                    label: k.kebun,
                                                    count: k.resign,
                                                }))}
                                                selected={selectedPenempatan ?? availablePenempatan}
                                                onApply={(next) => {
                                                    if (!next || next.length === 0 || next.length === availablePenempatan.length) {
                                                        setSelectedPenempatan(null);
                                                    } else {
                                                        setSelectedPenempatan(next);
                                                    }
                                                }}
                                                buttonVariant="chart"
                                                searchPlaceholder="Cari penempatan..."
                                            />
                                            {isPenempatanFiltered && (
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedPenempatan(null)}
                                                    className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 rounded-lg transition-colors border border-rose-200"
                                                >
                                                    Semua Penempatan
                                                </button>
                                            )}
                                        </div>
                                        {isPenempatanFiltered && (
                                            <div className="flex flex-wrap items-center gap-1">
                                                {selectedPenempatan.slice(0, 3).map((p) => (
                                                    <span
                                                        key={p}
                                                        className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200"
                                                    >
                                                        {p}
                                                    </span>
                                                ))}
                                                {selectedPenempatan.length > 3 && (
                                                    <span className="text-[11px] font-semibold text-slate-500">
                                                        +{selectedPenempatan.length - 3} lainnya
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {top10Reasons.length === 0 ? (
                                <div className="py-12 text-center text-slate-400 text-xs">
                                    Belum ada data alasan resign yang terisi pada filter aktif.
                                </div>
                            ) : (
                                <div style={{ height: Math.max(240, top10Reasons.length * 40) }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart
                                            layout="vertical"
                                            data={top10Reasons}
                                            margin={{ top: 5, right: 55, left: 10, bottom: 5 }}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f1f5f9" />
                                            <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                                            <YAxis
                                                type="category"
                                                dataKey="cluster"
                                                width={225}
                                                stroke="#334155"
                                                fontSize={11}
                                                fontWeight={600}
                                                tickLine={false}
                                                axisLine={false}
                                                tickFormatter={(val) => (val && val.length > 34 ? `${val.slice(0, 32)}…` : val)}
                                            />
                                            <Tooltip
                                                content={({ active, payload }) => {
                                                    if (!active || !payload || !payload.length) return null;
                                                    const item = payload[0].payload;
                                                    return (
                                                        <div className="bg-slate-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 max-w-[280px]">
                                                            <div className="font-bold text-slate-100 border-b border-slate-700 pb-1">{item.cluster}</div>
                                                            <div className="flex justify-between gap-4 text-slate-300">
                                                                <span>Jumlah Resign:</span>
                                                                <span className="font-bold text-rose-400">{item.count} mandor</span>
                                                            </div>
                                                            <div className="flex justify-between gap-4 text-slate-300">
                                                                <span>Proporsi Total Resign:</span>
                                                                <span className="font-bold text-amber-300">{item.pct}%</span>
                                                            </div>
                                                            {item.pct_filled !== null && (
                                                                <div className="flex justify-between gap-4 text-slate-300">
                                                                    <span>Dari Alasan Terisi:</span>
                                                                    <span className="font-bold text-emerald-300">{item.pct_filled}%</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                }}
                                            />
                                            <Bar
                                                dataKey="count"
                                                name="Jumlah Resign"
                                                fill="#e11d48"
                                                radius={[0, 8, 8, 0]}
                                                barSize={20}
                                            >
                                                <LabelList
                                                    dataKey="count"
                                                    position="right"
                                                    formatter={(val) => `${val}`}
                                                    style={{ fill: '#334155', fontSize: 11, fontWeight: 700 }}
                                                />
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            )}

                            <div className="pt-2 border-t border-slate-100 overflow-x-auto max-h-[260px] overflow-y-auto mt-auto">
                                <table className="w-full text-xs text-slate-700 border-collapse">
                                    <thead className="sticky top-0 z-10">
                                        <tr className="bg-rose-700 text-white font-bold">
                                            <th className="px-3 py-2 text-center border border-rose-800 w-10">No</th>
                                            <th className="px-3 py-2 text-left border border-rose-800">Alasan Resign</th>
                                            <th className="px-3 py-2 text-center border border-rose-800">Jumlah</th>
                                            <th className="px-3 py-2 text-center border border-rose-800 whitespace-nowrap">% Total</th>
                                            <th className="px-3 py-2 text-center border border-rose-800 whitespace-nowrap">% Terisi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {activeReasonStats.reasonClusters.map((rc, idx) => (
                                            <tr key={rc.key || rc.cluster} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-3 py-2 text-center border border-slate-200 text-slate-400 font-medium">{idx + 1}</td>
                                                <td className="px-3 py-2 font-bold border border-slate-200 text-slate-800">{rc.cluster}</td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-bold text-rose-600 tabular-nums">{rc.count}</td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-bold text-slate-700 tabular-nums">{rc.pct}%</td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-semibold text-emerald-700 tabular-nums">
                                                    {rc.pct_filled !== null ? `${rc.pct_filled}%` : '-'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* 2. Persentase Perbandingan Antar Kebun */}
                        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-5 flex flex-col">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                                <div className="flex items-start gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                                        <Building2 className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <h2 className="text-base font-extrabold text-slate-800 tracking-wide uppercase">
                                            2. PERSENTASE PERBANDINGAN ANTAR KEBUN
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            Proporsi kontribusi mandor resign per kebun penempatan (total 100% dari {totalResign} resign)
                                        </p>
                                    </div>
                                </div>
                                <span className="px-3 py-1 rounded-full text-xs font-bold border border-amber-200 text-amber-700 bg-amber-50/70 self-start sm:self-center">
                                    {kebunDistribution.length} Kebun
                                </span>
                            </div>

                            <div className="overflow-y-auto max-h-[360px] pr-2">
                                <div style={{ height: Math.max(240, kebunDistribution.length * 38) }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart
                                            layout="vertical"
                                            data={kebunDistribution}
                                            margin={{ top: 5, right: 65, left: 10, bottom: 5 }}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f1f5f9" />
                                            <XAxis
                                                type="number"
                                                domain={[0, 'dataMax']}
                                                tickFormatter={(v) => `${v}%`}
                                                stroke="#94a3b8"
                                                fontSize={11}
                                            />
                                            <YAxis
                                                type="category"
                                                dataKey="kebun"
                                                width={150}
                                                stroke="#334155"
                                                fontSize={11}
                                                fontWeight={600}
                                                tickLine={false}
                                                axisLine={false}
                                            />
                                            <Tooltip
                                                content={({ active, payload }) => {
                                                    if (!active || !payload || !payload.length) return null;
                                                    const item = payload[0].payload;
                                                    return (
                                                        <div className="bg-slate-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-[190px]">
                                                            <div className="font-bold text-slate-100 border-b border-slate-700 pb-1">{item.kebun}</div>
                                                            <div className="flex justify-between gap-4 text-slate-300">
                                                                <span>Jumlah Resign:</span>
                                                                <span className="font-bold text-rose-400">{item.resign} mandor</span>
                                                            </div>
                                                            <div className="flex justify-between gap-4 text-slate-300">
                                                                <span>Kontribusi Resign:</span>
                                                                <span className="font-bold text-amber-300">{item.pct_share}%</span>
                                                            </div>
                                                        </div>
                                                    );
                                                }}
                                            />
                                            <Bar
                                                dataKey="pct_share"
                                                name="% Kontribusi Resign"
                                                fill="#f59e0b"
                                                radius={[0, 8, 8, 0]}
                                                barSize={18}
                                            >
                                                <LabelList
                                                    dataKey="pct_share"
                                                    position="right"
                                                    formatter={(val) => `${val}%`}
                                                    style={{ fill: '#334155', fontSize: 11, fontWeight: 700 }}
                                                />
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 overflow-x-auto max-h-[260px] overflow-y-auto mt-auto">
                                <table className="w-full text-xs text-slate-700 border-collapse">
                                    <thead className="sticky top-0 z-10">
                                        <tr className="bg-amber-600 text-white font-bold">
                                            <th className="px-3 py-2 text-center border border-amber-700 w-10">No</th>
                                            <th className="px-3 py-2 text-left border border-amber-700">Kebun Penempatan</th>
                                            <th className="px-3 py-2 text-center border border-amber-700">Jumlah Resign</th>
                                            <th className="px-3 py-2 text-center border border-amber-700">% Kontribusi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {kebunDistribution.map((kb, idx) => (
                                            <tr key={kb.kebun} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-3 py-2 text-center border border-slate-200 text-slate-400 font-medium">{idx + 1}</td>
                                                <td className="px-3 py-2 font-bold border border-slate-200 text-slate-800 whitespace-nowrap">{kb.kebun}</td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-bold text-rose-600 tabular-nums">{kb.resign}</td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-bold text-amber-700 bg-amber-50/40 tabular-nums">{kb.pct_share}%</td>
                                            </tr>
                                        ))}
                                        <tr className="bg-[#bfdbfe] font-extrabold text-[#1e3a8a] sticky bottom-0">
                                            <td colSpan="2" className="px-3 py-2 text-center border border-slate-300">Total Resign</td>
                                            <td className="px-3 py-2 text-center border border-slate-300 tabular-nums">{totalResign}</td>
                                            <td className="px-3 py-2 text-center border border-slate-300 tabular-nums">100%</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* 3. Grafik Batang Tanggal Resign Bulanan (1 - 12) + Dropdown Single-Select Tahun */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-5">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                            <div className="flex items-start gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                                    <Calendar className="w-4 h-4" />
                                </div>
                                <div>
                                    <h2 className="text-base font-extrabold text-slate-800 tracking-wide uppercase">
                                        3. GRAFIK TANGGAL RESIGN BULANAN (BULAN 1 - 12)
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Distribusi bulanan dari kolom <code className="px-1 py-0.5 bg-slate-100 rounded text-[11px]">tanggal_resign</code> (DD/MM/YYYY) • Terbaca {parsedDateCount} data
                                        {unparsedDateCount > 0 ? ` (${unparsedDateCount} belum terisi/tidak sesuai format)` : ''}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                {selectedResignYear && (
                                    <span className="px-3 py-1 rounded-full text-xs font-bold border border-rose-200 text-rose-700 bg-rose-50/70">
                                        Total {selectedResignYear}: {activeYearTotal} mandor
                                    </span>
                                )}
                                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                                    <Filter className="w-3.5 h-3.5 text-rose-600" />
                                    <label htmlFor="resign-year-select" className="text-xs font-bold text-slate-600 whitespace-nowrap">
                                        Tahun Resign:
                                    </label>
                                    <select
                                        id="resign-year-select"
                                        value={selectedResignYear}
                                        onChange={(e) => setSelectedResignYear(e.target.value)}
                                        disabled={availableResignYears.length === 0}
                                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 disabled:opacity-50"
                                    >
                                        {availableResignYears.length === 0 ? (
                                            <option value="">Belum ada tanggal</option>
                                        ) : (
                                            availableResignYears.map((yr) => (
                                                <option key={yr} value={yr}>
                                                    {yr} ({yearTotals[yr] ?? 0} resign)
                                                </option>
                                            ))
                                        )}
                                    </select>
                                </div>
                            </div>
                        </div>

                        {availableResignYears.length === 0 ? (
                            <div className="py-12 text-center text-slate-400 text-xs">
                                Belum ada data <code className="px-1 py-0.5 bg-slate-100 rounded">tanggal_resign</code> dengan format <code className="px-1 py-0.5 bg-slate-100 rounded">DD/MM/YYYY</code> pada filter aktif.
                            </div>
                        ) : (
                            <div className="h-[340px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={activeMonthlySeries}
                                        margin={{ top: 24, right: 20, left: 0, bottom: 10 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                        <XAxis
                                            dataKey="month"
                                            stroke="#475569"
                                            fontSize={11}
                                            fontWeight={600}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            allowDecimals={false}
                                            stroke="#94a3b8"
                                            fontSize={11}
                                            label={{ value: 'Jumlah Resign', angle: -90, position: 'insideLeft', style: { fill: '#64748b', fontSize: 11 } }}
                                        />
                                        <Tooltip
                                            content={({ active, payload }) => {
                                                if (!active || !payload || !payload.length) return null;
                                                const item = payload[0].payload;
                                                return (
                                                    <div className="bg-slate-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-[200px]">
                                                        <div className="font-bold text-slate-100 border-b border-slate-700 pb-1">
                                                            Bulan {item.month_num} ({item.full_name} {selectedResignYear})
                                                        </div>
                                                        <div className="flex justify-between gap-4 text-slate-300">
                                                            <span>Jumlah Resign:</span>
                                                            <span className="font-bold text-rose-400">{item.count} mandor</span>
                                                        </div>
                                                        <div className="flex justify-between gap-4 text-slate-300">
                                                            <span>Porsi Tahun {selectedResignYear}:</span>
                                                            <span className="font-bold text-amber-300">{item.pct}%</span>
                                                        </div>
                                                    </div>
                                                );
                                            }}
                                        />
                                        <Bar
                                            dataKey="count"
                                            name={`Mandor Resign (${selectedResignYear})`}
                                            fill="#e11d48"
                                            radius={[8, 8, 0, 0]}
                                            maxBarSize={44}
                                        >
                                            <LabelList
                                                dataKey="count"
                                                position="top"
                                                formatter={(val) => (val > 0 ? val : '')}
                                                style={{ fill: '#be123c', fontSize: 11, fontWeight: 700 }}
                                            />
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>

                    {/* 4. Resign Berdasarkan Jabatan (kolom jabatan) */}
                    <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-xs space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                            <div className="flex items-start gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                                    <Briefcase className="w-4 h-4" />
                                </div>
                                <div>
                                    <h2 className="text-base font-extrabold text-slate-800 tracking-wide uppercase">
                                        4. RESIGN BERDASARKAN JABATAN
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Distribusi mandor resign berdasarkan kolom <code className="px-1 py-0.5 bg-slate-100 rounded text-[11px]">jabatan</code> ({totalResign} mandor resign)
                                    </p>
                                </div>
                            </div>
                            <span className="px-3 py-1 rounded-full text-xs font-bold border border-slate-200 text-slate-700 bg-slate-50 self-start sm:self-center">
                                {jabatanDistribution.length} Kategori Jabatan
                            </span>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                            <div className="lg:col-span-7 overflow-y-auto max-h-[380px] pr-2">
                                <div style={{ height: Math.max(240, jabatanDistribution.length * 42) }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart
                                            layout="vertical"
                                            data={jabatanDistribution}
                                            margin={{ top: 5, right: 75, left: 10, bottom: 5 }}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f1f5f9" />
                                            <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                                            <YAxis
                                                type="category"
                                                dataKey="name"
                                                width={185}
                                                stroke="#334155"
                                                fontSize={11}
                                                fontWeight={600}
                                                tickLine={false}
                                                axisLine={false}
                                            />
                                            <Tooltip
                                                content={({ active, payload }) => {
                                                    if (!active || !payload || !payload.length) return null;
                                                    const item = payload[0].payload;
                                                    return (
                                                        <div className="bg-slate-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1.5 min-w-[190px]">
                                                            <div className="font-bold text-slate-100 border-b border-slate-700 pb-1">{item.name}</div>
                                                            <div className="flex justify-between gap-4 text-slate-300">
                                                                <span>Jumlah Resign:</span>
                                                                <span className="font-bold text-rose-400">{item.resign} mandor</span>
                                                            </div>
                                                            <div className="flex justify-between gap-4 text-slate-300">
                                                                <span>Persentase:</span>
                                                                <span className="font-bold text-amber-300">{item.pct_share}%</span>
                                                            </div>
                                                        </div>
                                                    );
                                                }}
                                            />
                                            <Bar
                                                dataKey="resign"
                                                name="Mandor Resign"
                                                fill="#be123c"
                                                radius={[0, 8, 8, 0]}
                                                barSize={20}
                                            >
                                                <LabelList
                                                    dataKey="resign"
                                                    position="right"
                                                    formatter={(val) => `${val}`}
                                                    style={{ fill: '#334155', fontSize: 11, fontWeight: 700 }}
                                                />
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            <div className="lg:col-span-5 overflow-x-auto max-h-[380px] overflow-y-auto">
                                <table className="w-full text-xs text-slate-700 border-collapse">
                                    <thead className="sticky top-0 z-10">
                                        <tr className="bg-rose-800 text-white font-bold">
                                            <th className="px-3 py-2 text-center border border-rose-900 w-10">No</th>
                                            <th className="px-3 py-2 text-left border border-rose-900">Jabatan</th>
                                            <th className="px-3 py-2 text-center border border-rose-900">Resign</th>
                                            <th className="px-3 py-2 text-center border border-rose-900">%</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {jabatanDistribution.map((jb, idx) => (
                                            <tr key={jb.name} className="hover:bg-slate-50 transition-colors">
                                                <td className="px-3 py-2 text-center border border-slate-200 text-slate-400 font-medium">{idx + 1}</td>
                                                <td className="px-3 py-2 font-bold border border-slate-200 text-slate-800">{jb.name}</td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-bold text-rose-600 tabular-nums">{jb.resign}</td>
                                                <td className="px-3 py-2 text-center border border-slate-200 font-bold text-slate-700 tabular-nums">{jb.pct_share}%</td>
                                            </tr>
                                        ))}
                                        <tr className="bg-[#bfdbfe] font-extrabold text-[#1e3a8a] sticky bottom-0">
                                            <td colSpan="2" className="px-3 py-2 text-center border border-slate-300">Total</td>
                                            <td className="px-3 py-2 text-center border border-slate-300 tabular-nums">{totalResign}</td>
                                            <td className="px-3 py-2 text-center border border-slate-300 tabular-nums">100%</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
