<?php

namespace App\Http\Controllers\Monitoring;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Monitoring\Mandor;
use App\Services\ExcelExporter;
use App\Services\SpreadsheetReader;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MandorController extends Controller
{
    /**
     * Display the Database Mandor page.
     */
    public function index()
    {
        return view('Administrasi.Pages.Monitoring.mandor');
    }

    /**
     * Apply search and dropdown filters shared across listing and export.
     */
    private function applyFilters($query, Request $request): void
    {
        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('nama_lengkap', 'like', "%{$search}%")
                    ->orWhere('penempatan', 'like', "%{$search}%")
                    ->orWhere('kebun_saat_ini', 'like', "%{$search}%")
                    ->orWhere('asal_rekrut', 'like', "%{$search}%")
                    ->orWhere('wilayah', 'like', "%{$search}%")
                    ->orWhere('region', 'like', "%{$search}%")
                    ->orWhere('wilayah_kerja', 'like', "%{$search}%")
                    ->orWhere('jabatan', 'like', "%{$search}%")
                    ->orWhere('jabatan_saat_ini', 'like', "%{$search}%")
                    ->orWhere('angkatan', 'like', "%{$search}%")
                    ->orWhere('asal_kampus', 'like', "%{$search}%")
                    ->orWhere('determinate', 'like', "%{$search}%")
                    ->orWhere('alasan_resign', 'like', "%{$search}%");
            });
        }

        foreach (['tahun_angkatan', 'angkatan', 'penempatan', 'status', 'asal_rekrut', 'wilayah', 'region', 'wilayah_kerja', 'jabatan'] as $field) {
            if ($request->filled($field) && $request->input($field) !== 'all') {
                $query->where($field, $request->input($field));
            }
        }
    }

    /**
     * Get paginated data with filters, summary KPIs, and filter dropdown lists.
     */
    public function getData(Request $request)
    {
        $query = Mandor::query();
        $this->applyFilters($query, $request);

        // KPI Summary (calculated before pagination)
        $summary = [
            'total' => (clone $query)->count(),
            'aktif' => (clone $query)->whereRaw('LOWER(status) = ?', ['aktif'])->count(),
            'resign' => (clone $query)->whereRaw('LOWER(status) = ?', ['resign'])->count(),
            'total_angkatan' => (clone $query)->whereNotNull('angkatan')->where('angkatan', '!=', '')->distinct('angkatan')->count('angkatan'),
        ];

        // Sorting
        $sortBy = $request->input('sort_by', 'id');
        $sortDirection = $request->input('sort_direction', 'asc');
        $allowedSort = ['id', 'no', 'nama_lengkap', 'usia', 'asal_rekrut', 'wilayah', 'region', 'wilayah_kerja', 'penempatan', 'kebun_saat_ini', 'jabatan', 'jabatan_saat_ini', 'upah_kerja', 'hke', 'teknis', 'non_teknis', 'pendidikan', 'angkatan', 'tahun_angkatan', 'status', 'tanggal_resign', 'alasan_resign', 'determinate', 'asal_kampus', 'created_at'];

        if (! in_array($sortBy, $allowedSort)) {
            $sortBy = 'id';
        }
        $query->orderBy($sortBy, strtolower($sortDirection) === 'desc' ? 'desc' : 'asc');

        // Pagination
        $perPage = (int) $request->input('per_page', 15);
        if ($perPage <= 0 || $perPage > 200) {
            $perPage = 15;
        }

        $paginated = $query->paginate($perPage);

        // Filter options for dropdowns
        $filterOptions = [
            'tahun_angkatan' => Mandor::whereNotNull('tahun_angkatan')->distinct()->orderBy('tahun_angkatan', 'desc')->pluck('tahun_angkatan')->values(),
            'angkatan' => Mandor::whereNotNull('angkatan')->where('angkatan', '!=', '')->distinct()->orderBy('angkatan')->pluck('angkatan')->values(),
            'penempatan' => Mandor::whereNotNull('penempatan')->where('penempatan', '!=', '')->distinct()->orderBy('penempatan')->pluck('penempatan')->values(),
            'status' => Mandor::whereNotNull('status')->where('status', '!=', '')->distinct()->orderBy('status')->pluck('status')->values(),
            'asal_rekrut' => Mandor::whereNotNull('asal_rekrut')->where('asal_rekrut', '!=', '')->distinct()->orderBy('asal_rekrut')->pluck('asal_rekrut')->values(),
            'wilayah' => Mandor::whereNotNull('wilayah')->where('wilayah', '!=', '')->distinct()->orderBy('wilayah')->pluck('wilayah')->values(),
            'region' => Mandor::whereNotNull('region')->where('region', '!=', '')->distinct()->orderBy('region')->pluck('region')->values(),
            'wilayah_kerja' => Mandor::whereNotNull('wilayah_kerja')->where('wilayah_kerja', '!=', '')->distinct()->orderBy('wilayah_kerja')->pluck('wilayah_kerja')->values(),
            'jabatan' => Mandor::whereNotNull('jabatan')->where('jabatan', '!=', '')->distinct()->orderBy('jabatan')->pluck('jabatan')->values(),
        ];

        return response()->json([
            'status' => 'success',
            'data' => $paginated->items(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'from' => $paginated->firstItem(),
                'to' => $paginated->lastItem(),
            ],
            'summary' => $summary,
            'filters' => $filterOptions,
        ]);
    }

    /**
     * Show single record.
     */
    public function show($id)
    {
        $mandor = Mandor::findOrFail($id);

        return response()->json([
            'status' => 'success',
            'data' => $mandor,
        ]);
    }

    /**
     * Shared validation rules for creating and updating Mandor records.
     */
    private function validationRules(): array
    {
        return [
            'nama_lengkap' => 'required|string|max:255',
            'ttl' => 'nullable|string|max:255',
            'usia' => 'nullable|integer|min:15|max:100',
            'asal_rekrut' => 'nullable|string|max:255',
            'wilayah' => 'nullable|string|max:100',
            'region' => 'nullable|string|max:100',
            'wilayah_kerja' => 'nullable|string|max:100',
            'penempatan' => 'nullable|string|max:255',
            'kebun_saat_ini' => 'nullable|string|max:255',
            'jabatan' => 'nullable|string|max:255',
            'jabatan_saat_ini' => 'nullable|string|max:255',
            'upah_kerja' => 'nullable|numeric|min:0',
            'hke' => 'nullable|integer|min:0',
            'teknis' => 'nullable|numeric|min:0',
            'non_teknis' => 'nullable|numeric|min:0',
            'pendidikan' => 'nullable|string|max:255',
            'angkatan' => 'nullable|string|max:255',
            'tahun_angkatan' => 'nullable|integer|min:1990|max:2100',
            'status' => 'nullable|string|max:100',
            'tanggal_resign' => 'nullable|string|max:100',
            'alasan_resign' => 'nullable|string',
            'determinate' => 'nullable|string|max:255',
            'asal_kampus' => 'nullable|string|max:255',
            'keterangan' => 'nullable|string',
        ];
    }

    /**
     * Normalize numeric decimal and integer inputs in store/update payloads.
     */
    private function normalizeNumericPayload(array $payload): array
    {
        foreach (['upah_kerja', 'teknis', 'non_teknis'] as $field) {
            if (array_key_exists($field, $payload)) {
                $payload[$field] = $this->parseCurrency($payload[$field]);
            }
        }
        if (array_key_exists('hke', $payload)) {
            $payload['hke'] = $this->parseInteger($payload['hke']);
        }

        return $payload;
    }

    /**
     * Store new Mandor record.
     */
    public function store(Request $request)
    {
        $payload = $this->normalizeNumericPayload($request->all());

        $validator = Validator::make($payload, $this->validationRules());

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Validasi gagal',
                'errors' => $validator->errors(),
            ], 422);
        }

        $validated = $validator->validated();
        if (empty($validated['status'])) {
            $validated['status'] = 'Aktif';
        }

        // Set 'no' automatically if not provided
        $maxNo = Mandor::max('no') ?? 0;
        $validated['no'] = $maxNo + 1;

        $mandor = Mandor::create($validated);

        return response()->json([
            'status' => 'success',
            'message' => 'Data Mandor berhasil ditambahkan',
            'data' => $mandor,
        ], 201);
    }

    /**
     * Update Mandor record.
     */
    public function update(Request $request, $id)
    {
        $mandor = Mandor::findOrFail($id);

        $payload = $this->normalizeNumericPayload($request->all());

        $validator = Validator::make($payload, $this->validationRules());

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Validasi gagal',
                'errors' => $validator->errors(),
            ], 422);
        }

        $mandor->update($validator->validated());

        return response()->json([
            'status' => 'success',
            'message' => 'Data Mandor berhasil diperbarui',
            'data' => $mandor,
        ]);
    }

    /**
     * Delete single record.
     */
    public function destroy($id)
    {
        $mandor = Mandor::findOrFail($id);
        $mandor->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Data Mandor berhasil dihapus',
        ]);
    }

    /**
     * Reset / Destroy all Mandor records.
     */
    public function destroyAll()
    {
        $count = Mandor::count();
        Mandor::truncate();

        ActivityLog::log(
            action: 'Hapus Semua',
            module: 'Database Mandor',
            description: "Menghapus seluruh {$count} data Database Mandor",
            properties: ['total_deleted' => $count]
        );

        return response()->json([
            'status' => 'success',
            'message' => "Berhasil menghapus {$count} data Mandor.",
        ]);
    }

    /**
     * Shared column headers for Excel template and export.
     */
    private function mandorHeaders(): array
    {
        return [
            'NO',
            'NAMA LENGKAP',
            'TTL',
            'USIA',
            'ASAL REKRUT',
            'WILAYAH',
            'REGION',
            'WILAYAH KERJA',
            'PENEMPATAN',
            'KEBUN SAAT INI',
            'JABATAN',
            'JABATAN SAAT INI',
            'UPAH KERJA',
            'HKE',
            'TEKNIS',
            'NON TEKNIS',
            'PENDIDIKAN',
            'ANGKATAN',
            'TAHUN ANGKATAN',
            'STATUS',
            'TANGGAL RESIGN',
            'ALASAN RESIGN',
            'DETERMINATE',
            'ASAL KAMPUS',
            'KETERANGAN',
        ];
    }

    /**
     * Download Excel Template.
     */
    public function downloadTemplate(): StreamedResponse
    {
        $headers = $this->mandorHeaders();

        $sampleRows = [
            [
                1,
                'Budi Santoso',
                'Medan, 15-04-1996',
                28,
                'Medan',
                'SUMATERA',
                'Riau',
                'Wilayah I',
                'Kebun Sei Rampah',
                'Kebun Sei Rampah',
                'Mandor Panen',
                'Mandor Panen',
                5000000,
                25,
                85.5,
                82.0,
                'SMA',
                'Batch 1',
                2024,
                'Aktif',
                '',
                '',
                'PKWT',
                'SMA Negeri 1 Medan',
                'Contoh template',
            ],
            [
                2,
                'Joko Susilo',
                'Pekanbaru, 20-08-1995',
                29,
                'Pekanbaru',
                'SUMATERA',
                'Riau',
                'Wilayah II',
                'Kebun Tapung',
                'Kebun Sei Galuh',
                'Mandor Rawat',
                'Asisten Lapangan',
                6500000,
                24,
                78.5,
                80.0,
                'SMK',
                'Batch 2',
                2024,
                'Resign',
                '2024-10-01',
                'Mengundurkan diri / Pindah domisili',
                'PKWTT',
                'SMK Pertanian Riau',
                'Contoh template resign',
            ],
        ];

        return ExcelExporter::download('Template_Database_Mandor.xlsx', $headers, $sampleRows, 'Template Mandor');
    }

    /**
     * Export data to Excel matching current filters.
     */
    public function exportCsv(Request $request): StreamedResponse
    {
        $query = Mandor::query();
        $this->applyFilters($query, $request);

        $records = $query->orderBy('no')->orderBy('id')->get();

        $headers = $this->mandorHeaders();

        $dataRows = [];
        $no = 1;
        foreach ($records as $item) {
            $dataRows[] = [
                $item->no ?? $no,
                $item->nama_lengkap ?? '',
                $item->ttl ?? '',
                $item->usia ?? '',
                $item->asal_rekrut ?? '',
                $item->wilayah ?? '',
                $item->region ?? '',
                $item->wilayah_kerja ?? '',
                $item->penempatan ?? '',
                $item->kebun_saat_ini ?? '',
                $item->jabatan ?? '',
                $item->jabatan_saat_ini ?? '',
                $item->upah_kerja !== null ? (float) $item->upah_kerja : '',
                $item->hke !== null ? (int) $item->hke : '',
                $item->teknis !== null ? (float) $item->teknis : '',
                $item->non_teknis !== null ? (float) $item->non_teknis : '',
                $item->pendidikan ?? '',
                $item->angkatan ?? '',
                $item->tahun_angkatan ?? '',
                $item->status ?? '',
                $item->tanggal_resign ?? '',
                $item->alasan_resign ?? '',
                $item->determinate ?? '',
                $item->asal_kampus ?? '',
                $item->keterangan ?? '',
            ];
            $no++;
        }

        $filename = 'Database_Mandor_' . date('Ymd_His') . '.xlsx';

        return ExcelExporter::download($filename, $headers, $dataRows, 'Database Mandor');
    }

    /**
     * Import Mandor from CSV or Excel file.
     * Features:
     * - Smart header cleaning (strips linebreaks, special symbols, whitespace)
     * - Support for duplicate/alternate headers like ASAL REKRUT (2) and USIA (2) with intelligent fallback
     * - Append and Replace modes
     */
    public function importCsv(Request $request)
    {
        $request->validate([
            'file' => 'required|file|max:30720',
            'mode' => 'nullable|in:append,replace',
        ]);

        $file = $request->file('file');
        $ext = strtolower($file->getClientOriginalExtension());
        $path = $file->getRealPath();

        try {
            $allRows = SpreadsheetReader::read($path, $ext);
        } catch (\Throwable $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Gagal membaca file: ' . $e->getMessage(),
            ], 400);
        }

        if (empty($allRows)) {
            return response()->json([
                'status' => 'error',
                'message' => 'File kosong atau tidak dapat dibaca.',
            ], 400);
        }

        // Find header row (first non-empty row)
        $header = null;
        while (! empty($allRows)) {
            $rowCandidate = array_shift($allRows);
            if (! empty(array_filter($rowCandidate, fn ($v) => trim((string) $v) !== ''))) {
                $header = $rowCandidate;
                break;
            }
        }

        if (! $header) {
            return response()->json([
                'status' => 'error',
                'message' => 'Header file kosong atau tidak valid.',
            ], 400);
        }

        // Clean & normalize headers
        $cleanHeaders = array_map(function ($h) {
            $str = trim((string) $h);
            $str = preg_replace('/[\x00-\x1F\x80-\xFF]/', '', $str);
            $str = strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $str));

            return $str;
        }, $header);

        // Header mapping dictionary
        $headerMap = [
            'no' => ['no', 'nomor', 'nourut'],
            'nama_lengkap' => ['namalengkap', 'nama', 'namamandor', 'namakaryawan', 'namapeserta', 'name'],
            'ttl' => ['ttl', 'tempattanggallahir', 'tempatlahirtanggallahir', 'tempatdantanggallahir', 'tempatdanlahirtgl', 'tmplahir'],
            'usia' => ['usia', 'umur', 'age'],
            'usia_2' => ['usia2', 'usia2nd', 'usiaalt', 'umur2'],
            'asal_rekrut' => ['asalrekrut', 'asalrekrutmen', 'lokasirekrut', 'rekrutmen', 'asal'],
            'asal_rekrut_2' => ['asalrekrut2', 'asalrekrutmen2', 'asalrekrut2nd'],
            'wilayah' => ['wilayah', 'daerah', 'asaldaerah', 'wilayahrekrut', 'wilayahrekrutmen'],
            'region' => ['region', 'regional', 'regionpenempatan', 'regionsaatini'],
            'wilayah_kerja' => ['wilayahkerja', 'areakerja', 'workarea'],
            'penempatan' => ['penempatan', 'lokasipenempatan', 'kebunpenempatan', 'unitpenempatan', 'kebun', 'unitkerja', 'ptpenempatan', 'pt'],
            'kebun_saat_ini' => ['kebunsaatini', 'kebunsekarang', 'penempatansaatini', 'lokasisaatini', 'unitkerjasaatini', 'currentkebun'],
            'jabatan' => ['jabatan', 'posisi', 'role', 'leveljabatan'],
            'jabatan_saat_ini' => ['jabatansaatini', 'jabatansekarang', 'posisisaatini', 'posisisekarang', 'currentjabatan', 'currentposition'],
            'upah_kerja' => ['upahkerja', 'upah', 'gaji', 'gajipokok', 'nominalupah', 'salary', 'wage'],
            'hke' => ['hke', 'harikerjaefektif', 'harikerja', 'jumlahhke', 'avghke'],
            'teknis' => ['teknis', 'nilaiteknis', 'skorteknis', 'technical', 'kompetensiteknis'],
            'non_teknis' => ['nonteknis', 'nilainonteknis', 'skornonteknis', 'nontechnical', 'kompetensinonteknis'],
            'pendidikan' => ['pendidikan', 'jenjangpendidikan', 'tingkatpendidikan', 'pendidikanterakhir'],
            'angkatan' => ['angkatan', 'batch', 'gelombang', 'pmt'],
            'tahun_angkatan' => ['tahunangkatan', 'tahun', 'thnangkatan', 'thn'],
            'status' => ['status', 'statuskaryawan', 'statusmandor', 'keaktifan'],
            'tanggal_resign' => ['tanggalresign', 'tglresign', 'tanggalresigned', 'tglkeluar', 'tanggalkeluar', 'resigndate'],
            'alasan_resign' => ['alasanresign', 'alasan', 'alasankeluar', 'reason', 'resignreason', 'penyebabresign', 'sebabresign'],
            'determinate' => ['determinate', 'statusdeterminate', 'determinated', 'pkwt', 'statusikatan'],
            'asal_kampus' => ['asalkampus', 'kampus', 'universitas', 'sekolah', 'asalsekolah', 'univ', 'institusi', 'pendidikanasal'],
            'keterangan' => ['keterangan', 'ket', 'notes', 'catatan', 'remark', 'remarks'],
        ];

        // Map column indices
        $columnIndices = [];
        foreach ($cleanHeaders as $colIdx => $colName) {
            foreach ($headerMap as $field => $aliases) {
                if (in_array($colName, $aliases)) {
                    if (! isset($columnIndices[$field])) {
                        $columnIndices[$field] = $colIdx;
                    }
                }
            }
        }

        // If nama_lengkap is missing, fallback to column index 1 (or 0 if no column NO)
        if (! isset($columnIndices['nama_lengkap'])) {
            $columnIndices['nama_lengkap'] = isset($columnIndices['no']) ? 1 : 0;
        }

        $rowsToInsert = [];
        $errors = [];
        $rowNumber = 1;

        $maxExistingNo = ($request->input('mode') === 'replace') ? 0 : (Mandor::max('no') ?? 0);

        foreach ($allRows as $row) {
            $rowNumber++;
            if (empty(array_filter($row, fn ($v) => trim((string) $v) !== ''))) {
                continue;
            }

            // Extract Nama Lengkap
            $namaLengkap = trim((string) ($row[$columnIndices['nama_lengkap'] ?? -1] ?? ''));
            if (empty($namaLengkap)) {
                $errors[] = ['row' => $rowNumber, 'reason' => 'Kolom Nama Lengkap kosong'];
                continue;
            }

            // Usia with fallback to usia_2
            $rawUsia = $row[$columnIndices['usia'] ?? -1] ?? null;
            if (empty(trim((string) $rawUsia)) && isset($columnIndices['usia_2'])) {
                $rawUsia = $row[$columnIndices['usia_2']] ?? null;
            }
            $usia = $this->parseInteger($rawUsia);

            // Asal rekrut with fallback to asal_rekrut_2
            $asalRekrut = trim((string) ($row[$columnIndices['asal_rekrut'] ?? -1] ?? ''));
            if (empty($asalRekrut) && isset($columnIndices['asal_rekrut_2'])) {
                $asalRekrut = trim((string) ($row[$columnIndices['asal_rekrut_2']] ?? ''));
            }

            // Wilayah (Membaca kolom wilayah atau diturunkan otomatis dari asal_rekrut)
            $wilayah = trim((string) ($row[$columnIndices['wilayah'] ?? -1] ?? ''));
            if (empty($wilayah)) {
                $upperAsal = strtoupper($asalRekrut);
                if (
                    str_contains($upperAsal, 'KALIMANTAN BARAT') || str_contains($upperAsal, 'KALBAR') ||
                    str_contains($upperAsal, 'PONTIANAK') || str_contains($upperAsal, 'KETAPANG') ||
                    str_contains($upperAsal, 'SINTANG') || str_contains($upperAsal, 'SAMBAS')
                ) {
                    $wilayah = 'KALBAR';
                } elseif (
                    str_contains($upperAsal, 'SUMATERA') || str_contains($upperAsal, 'MEDAN') ||
                    str_contains($upperAsal, 'RIAU') || str_contains($upperAsal, 'LAMPUNG') ||
                    str_contains($upperAsal, 'PALEMBANG') || str_contains($upperAsal, 'JAMBI') ||
                    str_contains($upperAsal, 'PADANG') || str_contains($upperAsal, 'ACEH') ||
                    str_contains($upperAsal, 'BENGKULU') || str_contains($upperAsal, 'BANGKA')
                ) {
                    $wilayah = 'SUMATERA';
                } else {
                    $wilayah = 'NON SUMATERA';
                }
            } else {
                $wilayah = strtoupper($wilayah);
            }

            $noVal = $this->parseInteger($row[$columnIndices['no'] ?? -1] ?? null);
            if ($noVal === null) {
                $maxExistingNo++;
                $noVal = $maxExistingNo;
            } else {
                if ($noVal > $maxExistingNo) {
                    $maxExistingNo = $noVal;
                }
            }

            $ttl = trim((string) ($row[$columnIndices['ttl'] ?? -1] ?? ''));
            $region = trim((string) ($row[$columnIndices['region'] ?? -1] ?? ''));
            $wilayahKerja = trim((string) ($row[$columnIndices['wilayah_kerja'] ?? -1] ?? ''));
            $penempatan = trim((string) ($row[$columnIndices['penempatan'] ?? -1] ?? ''));

            // Lewati data mandor dengan penempatan PALM atau KANDIR sesuai request
            if (
                strtoupper($penempatan) === 'PALM' || stripos($penempatan, 'PALM') !== false ||
                strtoupper($penempatan) === 'KANDIR' || stripos($penempatan, 'KANDIR') !== false
            ) {
                continue;
            }

            // Normalisasi penulisan MKSK (menghilangkan spasi pada MKS K)
            if (preg_replace('/\s+/', '', strtoupper($penempatan)) === 'MKSK') {
                $penempatan = 'MKSK';
            }

            $jabatan = trim((string) ($row[$columnIndices['jabatan'] ?? -1] ?? ''));
            $kebunSaatIni = trim((string) ($row[$columnIndices['kebun_saat_ini'] ?? -1] ?? ''));
            $jabatanSaatIni = trim((string) ($row[$columnIndices['jabatan_saat_ini'] ?? -1] ?? ''));
            $upahKerja = $this->parseCurrency($row[$columnIndices['upah_kerja'] ?? -1] ?? null);
            $hke = $this->parseInteger($row[$columnIndices['hke'] ?? -1] ?? null);
            $teknis = $this->parseCurrency($row[$columnIndices['teknis'] ?? -1] ?? null);
            $nonTeknis = $this->parseCurrency($row[$columnIndices['non_teknis'] ?? -1] ?? null);
            $pendidikan = trim((string) ($row[$columnIndices['pendidikan'] ?? -1] ?? ''));
            $angkatan = trim((string) ($row[$columnIndices['angkatan'] ?? -1] ?? ''));
            $tahunAngkatan = $this->parseInteger($row[$columnIndices['tahun_angkatan'] ?? -1] ?? null);

            $status = trim((string) ($row[$columnIndices['status'] ?? -1] ?? 'Aktif'));
            if (empty($status)) {
                $status = 'Aktif';
            }

            $tanggalResign = trim((string) ($row[$columnIndices['tanggal_resign'] ?? -1] ?? ''));
            $alasanResign = trim((string) ($row[$columnIndices['alasan_resign'] ?? -1] ?? ''));
            $determinate = trim((string) ($row[$columnIndices['determinate'] ?? -1] ?? ''));
            $asalKampus = trim((string) ($row[$columnIndices['asal_kampus'] ?? -1] ?? ''));
            $keterangan = trim((string) ($row[$columnIndices['keterangan'] ?? -1] ?? ''));

            $rowsToInsert[] = [
                'no' => $noVal,
                'nama_lengkap' => $namaLengkap,
                'ttl' => $ttl ?: null,
                'usia' => $usia,
                'asal_rekrut' => $asalRekrut ?: null,
                'wilayah' => $wilayah ?: null,
                'region' => $region ?: null,
                'wilayah_kerja' => $wilayahKerja ?: null,
                'penempatan' => $penempatan ?: null,
                'kebun_saat_ini' => $kebunSaatIni ?: null,
                'jabatan' => $jabatan ?: null,
                'jabatan_saat_ini' => $jabatanSaatIni ?: null,
                'upah_kerja' => $upahKerja,
                'hke' => $hke,
                'teknis' => $teknis,
                'non_teknis' => $nonTeknis,
                'pendidikan' => $pendidikan ?: null,
                'angkatan' => $angkatan ?: null,
                'tahun_angkatan' => $tahunAngkatan,
                'status' => $status,
                'tanggal_resign' => $tanggalResign ?: null,
                'alasan_resign' => $alasanResign ?: null,
                'determinate' => $determinate ?: null,
                'asal_kampus' => $asalKampus ?: null,
                'keterangan' => $keterangan ?: null,
                'created_at' => now(),
                'updated_at' => now(),
            ];
        }

        if (empty($rowsToInsert)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tidak ada data valid yang dapat diimpor.',
                'errors' => $errors,
            ], 422);
        }

        DB::beginTransaction();
        try {
            if ($request->input('mode') === 'replace') {
                Mandor::query()->delete();
            }

            // Insert in chunks of 200 for high performance
            foreach (array_chunk($rowsToInsert, 200) as $chunk) {
                Mandor::insert($chunk);
            }

            DB::commit();

            ActivityLog::log(
                action: 'Import',
                module: 'Database Mandor',
                description: 'Mengimpor ' . count($rowsToInsert) . ' data Mandor via file ' . $file->getClientOriginalName() . ($request->input('mode') === 'replace' ? ' (mode: replace)' : ' (mode: append)'),
                properties: [
                    'imported_count' => count($rowsToInsert),
                    'mode' => $request->input('mode', 'append'),
                    'file' => $file->getClientOriginalName(),
                ]
            );

            return response()->json([
                'status' => 'success',
                'message' => 'Berhasil mengimpor ' . count($rowsToInsert) . ' data Mandor.',
                'data' => [
                    'total_imported' => count($rowsToInsert),
                    'errors_count' => count($errors),
                    'errors' => array_slice($errors, 0, 10),
                ],
            ]);
        } catch (\Throwable $e) {
            if (DB::transactionLevel() > 0) {
                DB::rollBack();
            }

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal menyimpan data ke database: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Helper to safely parse integer values.
     */
    private function parseInteger($value): ?int
    {
        if (empty($value) && $value !== '0' && $value !== 0) {
            return null;
        }
        $v = trim((string) $value);
        if ($v === '' || $v === '-' || strtolower($v) === 'null') {
            return null;
        }

        return is_numeric($v) ? (int) $v : null;
    }

    /**
     * Parse numeric currency/wage values from numbers or formatted strings (e.g. "Rp 5.000.000").
     */
    private function parseCurrency($value): ?float
    {
        if (empty($value) && $value !== '0' && $value !== 0) {
            return null;
        }
        if (is_int($value) || is_float($value)) {
            return $value >= 0 ? (float) $value : null;
        }

        $v = trim((string) $value);
        if ($v === '' || $v === '-' || strtolower($v) === 'null') {
            return null;
        }

        // Remove currency prefix and whitespace
        $v = preg_replace('/[^\d.,-]/', '', $v);
        if ($v === '' || $v === '-') {
            return null;
        }

        // Handle thousand/decimal separators cleanly
        if (preg_match('/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/', $v)) {
            // Indonesian format: 5.000.000 or 5.000.000,50
            $v = str_replace('.', '', $v);
            $v = str_replace(',', '.', $v);
        } elseif (preg_match('/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/', $v)) {
            // International format: 5,000,000 or 5,000,000.50
            $v = str_replace(',', '', $v);
        } elseif (str_contains($v, ',') && ! str_contains($v, '.')) {
            // Single comma decimal or raw digits with comma
            $parts = explode(',', $v);
            $v = (count($parts) === 2 && strlen($parts[1]) <= 2)
                ? str_replace(',', '.', $v)
                : str_replace(',', '', $v);
        }

        if (! is_numeric($v)) {
            return null;
        }

        $num = (float) $v;

        return $num >= 0 ? $num : null;
    }
}
