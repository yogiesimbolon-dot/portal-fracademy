<?php

namespace App\Http\Controllers\Monitoring;

use App\Http\Controllers\Controller;
use App\Models\Monitoring\Mandor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class MonitoringMandorController extends Controller
{
    public function index()
    {
        return view('Administrasi.Pages.Monitoring.monitoring-mandor');
    }

    /**
     * Base query skipping PALM and KANDIR placement as requested across all monitoring tabs
     * (Pendidikan, Angkatan, per PT, Asal Daerah, Demografi Usia, dan KPI Stats).
     */
    private function baseMandorQuery()
    {
        return Mandor::whereNotNull('penempatan')
            ->where('penempatan', '!=', '')
            ->whereRaw("COALESCE(REPLACE(REPLACE(UPPER(TRIM(penempatan)), '\r', ''), '\n', ''), '') NOT LIKE '%PALM%'")
            ->whereRaw("COALESCE(REPLACE(REPLACE(UPPER(TRIM(penempatan)), '\r', ''), '\n', ''), '') NOT LIKE '%KANDIR%'");
    }

    /**
     * Base query optionally constrained by selected Region and Year values.
     */
    private function filteredMandorQuery(array $regions = [], array $years = [])
    {
        $query = $this->baseMandorQuery();

        if (! empty($regions)) {
            $query->whereIn(DB::raw('TRIM(region)'), $regions);
        }

        if (! empty($years)) {
            $query->whereIn('tahun_angkatan', $years);
        }

        return $query;
    }

    /**
     * API Data endpoint providing all 5 tabs and KPI stats dynamically.
     */
    public function getMonitoringData(Request $request)
    {
        // 1. Available Years in Database
        $rawAvailableYears = $this->baseMandorQuery()
            ->whereNotNull('tahun_angkatan')
            ->where('tahun_angkatan', '!=', '')
            ->distinct()
            ->orderBy('tahun_angkatan', 'asc')
            ->pluck('tahun_angkatan')
            ->map(fn($y) => (string)$y)
            ->filter(fn($y) => is_numeric($y) && (int)$y > 1990 && (int)$y < 2100)
            ->values()
            ->all();

        $hasRealYears = ! empty($rawAvailableYears);
        if ($hasRealYears) {
            $availableYears = $rawAvailableYears;
        } else {
            // Default fallback if no data yet
            $currentYear = (int)date('Y');
            $availableYears = [(string)($currentYear - 2), (string)($currentYear - 1), (string)$currentYear];
        }

        // Active selected years for multi-year view
        $selectedYearsParam = $request->input('years');
        if ($selectedYearsParam) {
            $selectedYears = is_array($selectedYearsParam) ? $selectedYearsParam : explode(',', $selectedYearsParam);
            $selectedYears = array_values(array_filter($selectedYears, fn($y) => in_array((string)$y, $availableYears)));
        } else {
            // Default latest 3 years
            $selectedYears = array_slice($availableYears, -3);
            if (empty($selectedYears)) {
                $selectedYears = $availableYears;
            }
        }

        // Available Regions in Database
        $hasRegionColumn = Schema::hasColumn('mandor', 'region');
        $availableRegions = $hasRegionColumn
            ? $this->baseMandorQuery()
                ->whereNotNull('region')
                ->whereRaw("TRIM(region) != ''")
                ->selectRaw('DISTINCT TRIM(region) as region_name')
                ->orderBy('region_name', 'asc')
                ->pluck('region_name')
                ->values()
                ->all()
            : [];

        // Active selected regions (empty activeRegionFilter means include all rows, including null/empty region)
        $selectedRegionsParam = $request->input('regions', $request->input('region'));
        $activeRegionFilter = [];
        if ($hasRegionColumn && $selectedRegionsParam && $selectedRegionsParam !== 'all') {
            $rawRegions = is_array($selectedRegionsParam)
                ? $selectedRegionsParam
                : explode(',', (string) $selectedRegionsParam);
            $rawRegions = array_values(array_filter(array_map('trim', $rawRegions), fn ($r) => $r !== '' && $r !== 'all'));
            $matchedRegions = array_values(array_intersect($rawRegions, $availableRegions));
            if (! empty($matchedRegions) && count($matchedRegions) < count($availableRegions)) {
                $activeRegionFilter = $matchedRegions;
            }
        }

        // Chart selected year (always aggregates across all selected years)
        $chartYear = 'all';

        // KPI summary constrained by active Region and Year filters
        $kpiYearsFilter = $hasRealYears ? $selectedYears : [];
        $kpiQuery = $this->filteredMandorQuery($activeRegionFilter, $kpiYearsFilter);
        $kpiSummary = (clone $kpiQuery)
            ->selectRaw("COUNT(*) as total_mandor, SUM({$this->isExistSql()}) as total_exist, SUM({$this->isResignSql()}) as total_resign")
            ->first();
        $totalMandor = (int) ($kpiSummary->total_mandor ?? 0);
        $totalExist = (int) ($kpiSummary->total_exist ?? 0);
        $totalResign = (int) ($kpiSummary->total_resign ?? 0);
        $retentionRate = $totalMandor > 0 ? round(($totalExist / $totalMandor) * 100, 1) : 0;
        $totalKebun = (clone $kpiQuery)
            ->whereNotNull('penempatan')
            ->where('penempatan', '!=', '')
            ->distinct()
            ->count('penempatan');

        // -------------------------------------------------------------
        // TAB 1: Exist vs Resign per PT / Kebun
        // -------------------------------------------------------------
        $tab1 = $this->aggregatePerPt($selectedYears, $chartYear, $activeRegionFilter);

        // -------------------------------------------------------------
        // TAB 2: Exist vs Resign per Angkatan
        // -------------------------------------------------------------
        $tab2 = $this->aggregatePerAngkatan($selectedYears, $chartYear, $activeRegionFilter);

        // -------------------------------------------------------------
        // TAB 3: Exist vs Resign per Pendidikan
        // -------------------------------------------------------------
        $tab3 = $this->aggregatePerPendidikan($selectedYears, $chartYear, $activeRegionFilter);

        // -------------------------------------------------------------
        // TAB 4: Exist vs Resign per Asal Daerah
        // -------------------------------------------------------------
        $tab4 = $this->aggregatePerAsalDaerah($selectedYears, $chartYear, $activeRegionFilter);

        // -------------------------------------------------------------
        // TAB 5: Demografi Usia
        // -------------------------------------------------------------
        $tab5 = $this->aggregateDemografiUsia($selectedYears, $activeRegionFilter);

        // -------------------------------------------------------------
        // TAB 6: Exist vs Resign per Jabatan & Persebaran Jabatan Saat Ini
        // -------------------------------------------------------------
        $tab6 = $this->aggregatePerJabatan($selectedYears, $activeRegionFilter);

        // -------------------------------------------------------------
        // TAB 7: Pendapatan Mandor (Rata-rata Upah Kerja Exist per Jabatan & per Kebun)
        // -------------------------------------------------------------
        $tab7 = $this->aggregatePendapatanMandor($selectedYears, $activeRegionFilter);

        // -------------------------------------------------------------
        // TAB 8: Competency Mapping (Scatter Plot Teknis vs Non Teknis Mandor Aktif)
        // -------------------------------------------------------------
        $tab8 = $this->aggregateCompetencyMapping($selectedYears, $activeRegionFilter);

        // -------------------------------------------------------------
        // TAB 9: Mandor Resign (Cluster Alasan, Kebun, Tanggal Resign Bulanan, Jabatan)
        // -------------------------------------------------------------
        $tab9 = $this->aggregateMandorResign($selectedYears, $activeRegionFilter);

        return response()->json([
            'success' => true,
            'meta' => [
                'available_years' => $availableYears,
                'selected_years' => $selectedYears,
                'available_regions' => $availableRegions,
                'selected_regions' => empty($activeRegionFilter) ? $availableRegions : $activeRegionFilter,
                'chart_year' => $chartYear,
            ],
            'kpi' => [
                'total_mandor' => $totalMandor,
                'total_exist' => $totalExist,
                'total_resign' => $totalResign,
                'retention_rate' => $retentionRate,
                'total_kebun' => $totalKebun,
            ],
            'tab1' => $tab1,
            'tab2' => $tab2,
            'tab3' => $tab3,
            'tab4' => $tab4,
            'tab5' => $tab5,
            'tab6' => $tab6,
            'tab7' => $tab7,
            'tab8' => $tab8,
            'tab9' => $tab9,
        ]);
    }

    /**
     * Helper to classify status into exist or resign
     */
    private function isExistSql()
    {
        return "CASE WHEN LOWER(TRIM(status)) IN ('aktif', 'eksis', 'exist', 'bekerja') THEN 1 ELSE 0 END";
    }

    private function isResignSql()
    {
        return "CASE WHEN LOWER(TRIM(status)) IN ('resign', 'keluar', 'determinate', 'phk') THEN 1 ELSE 0 END";
    }

    private function avgUpahSql(): string
    {
        return 'AVG(CASE WHEN upah_kerja IS NOT NULL AND upah_kerja > 0 THEN upah_kerja END)';
    }

    private function avgHkeSql(): string
    {
        return 'AVG(CASE WHEN hke IS NOT NULL AND hke > 0 THEN hke END)';
    }

    /**
     * Tab 1: Exist vs Resign per PT
     */
    private function aggregatePerPt(array $years, string $chartYear, array $regions = [])
    {
        $kebunList = $this->filteredMandorQuery($regions)
            ->whereNotNull('penempatan')
            ->where('penempatan', '!=', '')
            ->distinct()
            ->orderBy('penempatan', 'asc')
            ->pluck('penempatan')
            ->all();

        // Get counts grouped by penempatan, tahun_angkatan
        $records = $this->filteredMandorQuery($regions)
            ->select(
                'penempatan',
                'tahun_angkatan',
                DB::raw("SUM({$this->isExistSql()}) as exist_count"),
                DB::raw("SUM({$this->isResignSql()}) as resign_count"),
                DB::raw("COUNT(*) as total_count")
            )
            ->whereIn('tahun_angkatan', $years)
            ->whereNotNull('penempatan')
            ->where('penempatan', '!=', '')
            ->groupBy('penempatan', 'tahun_angkatan')
            ->get();

        // Average wage & HKE grouped by penempatan across selected years
        $kebunAverages = $this->filteredMandorQuery($regions)
            ->select(
                'penempatan',
                DB::raw("{$this->avgUpahSql()} as avg_upah"),
                DB::raw("{$this->avgHkeSql()} as avg_hke")
            )
            ->whereIn('tahun_angkatan', $years)
            ->whereNotNull('penempatan')
            ->where('penempatan', '!=', '')
            ->groupBy('penempatan')
            ->get()
            ->keyBy('penempatan');

        $overallAvg = $this->filteredMandorQuery($regions)
            ->whereIn('tahun_angkatan', $years)
            ->select(
                DB::raw("{$this->avgUpahSql()} as avg_upah"),
                DB::raw("{$this->avgHkeSql()} as avg_hke")
            )
            ->first();

        $matrix = [];
        $totalsPerYear = [];
        foreach ($years as $y) {
            $totalsPerYear[$y] = ['exist' => 0, 'resign' => 0, 'total' => 0];
        }
        $grandTotal = [
            'exist' => 0,
            'resign' => 0,
            'total' => 0,
            'avg_upah' => $overallAvg && $overallAvg->avg_upah !== null ? round((float)$overallAvg->avg_upah) : null,
            'avg_hke' => $overallAvg && $overallAvg->avg_hke !== null ? round((float)$overallAvg->avg_hke, 1) : null,
        ];

        // Indexed lookup: [kebun][year] = data
        $lookup = [];
        foreach ($records as $r) {
            $lookup[$r->penempatan][$r->tahun_angkatan] = [
                'exist' => (int)$r->exist_count,
                'resign' => (int)$r->resign_count,
                'total' => (int)$r->total_count,
            ];
        }

        foreach ($kebunList as $kebun) {
            $avgObj = $kebunAverages->get($kebun);
            $row = [
                'kebun' => $kebun,
                'years' => [],
                'total_exist' => 0,
                'total_resign' => 0,
                'total' => 0,
                'pct_exist' => 0,
                'pct_resign' => 0,
                'avg_upah' => $avgObj && $avgObj->avg_upah !== null ? round((float)$avgObj->avg_upah) : null,
                'avg_hke' => $avgObj && $avgObj->avg_hke !== null ? round((float)$avgObj->avg_hke, 1) : null,
            ];

            foreach ($years as $y) {
                $e = $lookup[$kebun][$y]['exist'] ?? 0;
                $r = $lookup[$kebun][$y]['resign'] ?? 0;
                $t = $lookup[$kebun][$y]['total'] ?? ($e + $r);

                $pctE = $t > 0 ? round(($e / $t) * 100) : 0;
                $pctR = $t > 0 ? round(($r / $t) * 100) : 0;

                $row['years'][$y] = [
                    'exist' => $e,
                    'resign' => $r,
                    'total' => $t,
                    'pct_exist' => $pctE,
                    'pct_resign' => $pctR,
                ];

                $row['total_exist'] += $e;
                $row['total_resign'] += $r;
                $row['total'] += $t;

                $totalsPerYear[$y]['exist'] += $e;
                $totalsPerYear[$y]['resign'] += $r;
                $totalsPerYear[$y]['total'] += $t;
            }

            $row['pct_exist'] = $row['total'] > 0 ? round(($row['total_exist'] / $row['total']) * 100) : 0;
            $row['pct_resign'] = $row['total'] > 0 ? round(($row['total_resign'] / $row['total']) * 100) : 0;

            $grandTotal['exist'] += $row['total_exist'];
            $grandTotal['resign'] += $row['total_resign'];
            $grandTotal['total'] += $row['total'];

            $matrix[] = $row;
        }

        // Final total row percentages
        foreach ($years as $y) {
            $t = $totalsPerYear[$y]['total'];
            $totalsPerYear[$y]['pct_exist'] = $t > 0 ? round(($totalsPerYear[$y]['exist'] / $t) * 100) : 0;
            $totalsPerYear[$y]['pct_resign'] = $t > 0 ? round(($totalsPerYear[$y]['resign'] / $t) * 100) : 0;
        }
        $grandTotal['pct_exist'] = $grandTotal['total'] > 0 ? round(($grandTotal['exist'] / $grandTotal['total']) * 100) : 0;
        $grandTotal['pct_resign'] = $grandTotal['total'] > 0 ? round(($grandTotal['resign'] / $grandTotal['total']) * 100) : 0;

        // Chart data across all selected years
        $chartData = [];
        foreach ($matrix as $row) {
            $chartData[] = [
                'name' => $row['kebun'],
                'exist' => $row['total_exist'],
                'resign' => $row['total_resign'],
                'pct_exist' => $row['pct_exist'],
                'pct_resign' => $row['pct_resign'],
            ];
        }

        return [
            'matrix' => $matrix,
            'totals_per_year' => $totalsPerYear,
            'grand_total' => $grandTotal,
            'chart_data' => $chartData,
        ];
    }

    /**
     * Tab 2: Exist vs Resign per Angkatan
     */
    private function aggregatePerAngkatan(array $years, string $chartYear, array $regions = [])
    {
        $kebunList = $this->filteredMandorQuery($regions)
            ->whereNotNull('penempatan')
            ->where('penempatan', '!=', '')
            ->distinct()
            ->orderBy('penempatan', 'asc')
            ->pluck('penempatan')
            ->all();

        $records = $this->filteredMandorQuery($regions)
            ->select(
                'tahun_angkatan',
                'angkatan',
                'penempatan',
                DB::raw("SUM({$this->isExistSql()}) as exist_count"),
                DB::raw("SUM({$this->isResignSql()}) as resign_count")
            )
            ->whereIn('tahun_angkatan', $years)
            ->whereNotNull('angkatan')
            ->where('angkatan', '!=', '')
            ->groupBy('tahun_angkatan', 'angkatan', 'penempatan')
            ->get();

        // Structure: $groupedByYear[$year][$angkatan][$kebun] = ['exist' => x, 'resign' => y]
        $tree = [];
        foreach ($records as $r) {
            $tree[$r->tahun_angkatan][$r->angkatan][$r->penempatan] = [
                'exist' => (int)$r->exist_count,
                'resign' => (int)$r->resign_count,
            ];
        }

        $resultYears = [];
        foreach ($years as $y) {
            $angkatanGroups = $tree[$y] ?? [];
            uksort($angkatanGroups, function($a, $b) {
                return strnatcasecmp($a, $b);
            });

            $yearRows = [];
            $yearTotals = ['kebun' => []];
            foreach ($kebunList as $k) {
                $yearTotals['kebun'][$k] = ['exist' => 0, 'resign' => 0];
            }
            $yearTotals['grand_exist'] = 0;
            $yearTotals['grand_resign'] = 0;

            foreach ($angkatanGroups as $angkatanName => $kebuns) {
                $rowKebun = [];
                $rowExist = 0;
                $rowResign = 0;

                foreach ($kebunList as $k) {
                    $e = $kebuns[$k]['exist'] ?? 0;
                    $r = $kebuns[$k]['resign'] ?? 0;
                    $rowKebun[$k] = ['exist' => $e, 'resign' => $r];

                    $rowExist += $e;
                    $rowResign += $r;

                    $yearTotals['kebun'][$k]['exist'] += $e;
                    $yearTotals['kebun'][$k]['resign'] += $r;
                }

                $yearTotals['grand_exist'] += $rowExist;
                $yearTotals['grand_resign'] += $rowResign;

                $yearRows[] = [
                    'angkatan' => $angkatanName,
                    'kebun' => $rowKebun,
                    'total_exist' => $rowExist,
                    'total_resign' => $rowResign,
                ];
            }

            $resultYears[] = [
                'year' => $y,
                'rows' => $yearRows,
                'totals' => $yearTotals,
            ];
        }

        // Chart per angkatan across all selected $years
        $chartData = [];
        $angkatanAgg = [];
        foreach ($resultYears as $yData) {
            foreach ($yData['rows'] as $r) {
                $name = count($years) > 1 ? ($yData['year'] . ' - ' . $r['angkatan']) : $r['angkatan'];
                if (!isset($angkatanAgg[$name])) {
                    $angkatanAgg[$name] = ['exist' => 0, 'resign' => 0];
                }
                $angkatanAgg[$name]['exist'] += $r['total_exist'];
                $angkatanAgg[$name]['resign'] += $r['total_resign'];
            }
        }
        foreach ($angkatanAgg as $name => $d) {
            $tot = $d['exist'] + $d['resign'];
            $pctE = $tot > 0 ? round(($d['exist'] / $tot) * 100) : 0;
            $pctR = $tot > 0 ? round(($d['resign'] / $tot) * 100) : 0;
            $chartData[] = [
                'name' => $name,
                'exist' => $d['exist'],
                'resign' => $d['resign'],
                'pct_exist' => $pctE,
                'pct_resign' => $pctR,
            ];
        }

        return [
            'kebun_list' => $kebunList,
            'years_data' => $resultYears,
            'chart_data' => $chartData,
            'chart_year' => 'all',
        ];
    }

    /**
     * Tab 3: Exist vs Resign per Pendidikan
     */
    private function aggregatePerPendidikan(array $years, string $chartYear, array $regions = [])
    {
        $kebunList = $this->filteredMandorQuery($regions)
            ->whereNotNull('penempatan')
            ->where('penempatan', '!=', '')
            ->distinct()
            ->orderBy('penempatan', 'asc')
            ->pluck('penempatan')
            ->all();

        // Standardize education: SMA/SMK -> SMA, D1/D2/D3/D4 -> D1/D4, S1/S2 -> S1
        $eduCaseSql = "CASE 
            WHEN UPPER(TRIM(pendidikan)) LIKE '%SMA%' OR UPPER(TRIM(pendidikan)) LIKE '%SMK%' OR UPPER(TRIM(pendidikan)) LIKE '%SLTA%' THEN 'SMA'
            WHEN UPPER(TRIM(pendidikan)) LIKE '%D1%' OR UPPER(TRIM(pendidikan)) LIKE '%D2%' OR UPPER(TRIM(pendidikan)) LIKE '%D3%' OR UPPER(TRIM(pendidikan)) LIKE '%D4%' OR UPPER(TRIM(pendidikan)) LIKE '%DIPLOMA%' THEN 'D1/D4'
            WHEN UPPER(TRIM(pendidikan)) LIKE '%S1%' OR UPPER(TRIM(pendidikan)) LIKE '%SARJANA%' OR UPPER(TRIM(pendidikan)) LIKE '%S2%' THEN 'S1'
            ELSE 'SMA'
        END";

        $displayYear = count($years) === 1 ? $years[0] : (count($years) > 0 ? implode(', ', $years) : (string)date('Y'));

        $records = $this->filteredMandorQuery($regions)
            ->select(
                'penempatan',
                DB::raw("{$eduCaseSql} as edu_level"),
                DB::raw("SUM({$this->isExistSql()}) as exist_count"),
                DB::raw("SUM({$this->isResignSql()}) as resign_count")
            )
            ->whereIn('tahun_angkatan', $years)
            ->whereNotNull('penempatan')
            ->where('penempatan', '!=', '')
            ->groupBy('penempatan', DB::raw("{$eduCaseSql}"))
            ->get();

        $lookup = [];
        foreach ($records as $r) {
            $lookup[$r->penempatan][$r->edu_level] = [
                'exist' => (int)$r->exist_count,
                'resign' => (int)$r->resign_count,
            ];
        }

        $levels = ['SMA', 'D1/D4', 'S1'];
        $rows = [];
        $totals = [
            'exist' => ['SMA' => 0, 'D1/D4' => 0, 'S1' => 0, 'total' => 0],
            'resign' => ['SMA' => 0, 'D1/D4' => 0, 'S1' => 0, 'total' => 0],
            'pct_exist' => ['SMA' => 0, 'D1/D4' => 0, 'S1' => 0],
            'pct_resign' => ['SMA' => 0, 'D1/D4' => 0, 'S1' => 0],
        ];

        foreach ($kebunList as $k) {
            $rExist = [];
            $rResign = [];
            $sumExist = 0;
            $sumResign = 0;

            foreach ($levels as $lvl) {
                $e = $lookup[$k][$lvl]['exist'] ?? 0;
                $r = $lookup[$k][$lvl]['resign'] ?? 0;
                $rExist[$lvl] = $e;
                $rResign[$lvl] = $r;
                $sumExist += $e;
                $sumResign += $r;

                $totals['exist'][$lvl] += $e;
                $totals['resign'][$lvl] += $r;
            }

            $rPctExist = [];
            $rPctResign = [];
            foreach ($levels as $lvl) {
                $lvlTot = $rExist[$lvl] + $rResign[$lvl];
                $rPctExist[$lvl] = $lvlTot > 0 ? round(($rExist[$lvl] / $lvlTot) * 100) : 0;
                $rPctResign[$lvl] = $lvlTot > 0 ? round(($rResign[$lvl] / $lvlTot) * 100) : 0;
            }

            $rows[] = [
                'kebun' => $k,
                'exist' => array_merge($rExist, ['total' => $sumExist]),
                'resign' => array_merge($rResign, ['total' => $sumResign]),
                'pct_exist' => $rPctExist,
                'pct_resign' => $rPctResign,
            ];

            $totals['exist']['total'] += $sumExist;
            $totals['resign']['total'] += $sumResign;
        }

        foreach ($levels as $lvl) {
            $lvlTot = $totals['exist'][$lvl] + $totals['resign'][$lvl];
            $totals['pct_exist'][$lvl] = $lvlTot > 0 ? round(($totals['exist'][$lvl] / $lvlTot) * 100) : 0;
            $totals['pct_resign'][$lvl] = $lvlTot > 0 ? round(($totals['resign'][$lvl] / $lvlTot) * 100) : 0;
        }

        // Chart data for D1-D4 across Kebun
        $chartDataD1D4 = [];
        foreach ($rows as $r) {
            $e = $r['exist']['D1/D4'];
            $res = $r['resign']['D1/D4'];
            $pctE = $r['pct_exist']['D1/D4'];
            $pctR = $r['pct_resign']['D1/D4'];
            $chartDataD1D4[] = [
                'name' => $r['kebun'],
                'exist' => $e,
                'resign' => $res,
                'pct_exist' => $pctE,
                'pct_resign' => $pctR,
            ];
        }

        // Campus / School breakdown per education level (S1, D1/D4, SMA)
        $campusRecords = $this->filteredMandorQuery($regions)
            ->whereNotNull('asal_kampus')
            ->where('asal_kampus', '!=', '')
            ->whereIn('tahun_angkatan', $years)
            ->select(
                DB::raw("{$eduCaseSql} as edu_level"),
                'asal_kampus',
                DB::raw("COUNT(*) as total"),
                DB::raw("SUM({$this->isExistSql()}) as exist_count"),
                DB::raw("SUM({$this->isResignSql()}) as resign_count")
            )
            ->groupBy(DB::raw("{$eduCaseSql}"), 'asal_kampus')
            ->orderByDesc('total')
            ->orderBy('asal_kampus', 'asc')
            ->get();

        $campusData = [
            'SMA' => [],
            'D1/D4' => [],
            'S1' => [],
        ];

        foreach ($campusRecords as $cr) {
            $lvl = $cr->edu_level ?: 'SMA';
            if (!isset($campusData[$lvl])) {
                $campusData[$lvl] = [];
            }
            $campusData[$lvl][] = [
                'name' => trim($cr->asal_kampus),
                'total' => (int)$cr->total,
                'exist' => (int)$cr->exist_count,
                'resign' => (int)$cr->resign_count,
            ];
        }

        return [
            'year' => $displayYear,
            'rows' => $rows,
            'totals' => $totals,
            'chart_data' => $chartDataD1D4,
            'chart_level' => 'D1/D4',
            'campus_data' => $campusData,
        ];
    }

    /**
     * Tab 4: Exist vs Resign per Asal Daerah (Membaca dari kolom Wilayah)
     * Aturan:
     * - SUMATERA: Wilayah/Asal bernilai Sumatera
     * - KALBAR: Wilayah/Asal bernilai Kalbar / Kalimantan Barat
     * - NON SUMATERA: Wilayah != Sumatera dengan exception KALBAR tidak dihitung ke Non Sumatera (Jawa, Sulawesi, Papua, dll.)
     */
    private function aggregatePerAsalDaerah(array $years, string $chartYear, array $regions = [])
    {
        $regionCaseSql = "CASE 
            WHEN UPPER(TRIM(COALESCE(wilayah, ''))) LIKE '%SUMATERA%' 
                 OR (
                    (wilayah IS NULL OR TRIM(wilayah) = '') AND (
                        UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%SUMATERA%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%MEDAN%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%RIAU%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%LAMPUNG%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%PALEMBANG%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%JAMBI%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%PADANG%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%ACEH%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%BENGKULU%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%BANGKA%'
                    )
                 ) THEN 'SUMATERA'

            WHEN UPPER(TRIM(COALESCE(wilayah, ''))) = 'KALBAR' 
                 OR UPPER(TRIM(COALESCE(wilayah, ''))) LIKE '%KALBAR%' 
                 OR UPPER(TRIM(COALESCE(wilayah, ''))) LIKE '%KALIMANTAN BARAT%' 
                 OR (
                    (wilayah IS NULL OR TRIM(wilayah) = '') AND (
                        UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%KALIMANTAN BARAT%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%KALBAR%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%PONTIANAK%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%KETAPANG%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%SINTANG%' 
                        OR UPPER(TRIM(COALESCE(asal_rekrut, ''))) LIKE '%SAMBAS%'
                    )
                 ) THEN 'KALBAR'

            ELSE 'NON SUMATERA'
        END";

        $records = $this->filteredMandorQuery($regions)
            ->select(
                'tahun_angkatan',
                DB::raw("{$regionCaseSql} as region"),
                DB::raw("SUM({$this->isExistSql()}) as exist_count"),
                DB::raw("SUM({$this->isResignSql()}) as resign_count"),
                DB::raw("COUNT(*) as total_count")
            )
            ->whereIn('tahun_angkatan', $years)
            ->groupBy('tahun_angkatan', DB::raw("{$regionCaseSql}"))
            ->get();

        $regions = ['SUMATERA', 'KALBAR', 'NON SUMATERA'];
        $tree = [];
        foreach ($records as $r) {
            $tree[$r->tahun_angkatan][$r->region] = [
                'exist' => (int)$r->exist_count,
                'resign' => (int)$r->resign_count,
                'total' => (int)$r->total_count,
            ];
        }

        $yearsData = [];
        foreach ($years as $y) {
            $rRows = [];
            $totE = 0;
            $totR = 0;
            $totAll = 0;

            foreach ($regions as $reg) {
                $e = $tree[$y][$reg]['exist'] ?? 0;
                $r = $tree[$y][$reg]['resign'] ?? 0;
                $t = $tree[$y][$reg]['total'] ?? ($e + $r);

                $pctE = $t > 0 ? round(($e / $t) * 100) : 0;
                $pctR = $t > 0 ? round(($r / $t) * 100) : 0;

                $rRows[] = [
                    'region' => $reg,
                    'exist' => $e,
                    'resign' => $r,
                    'total' => $t,
                    'pct_exist' => $pctE,
                    'pct_resign' => $pctR,
                ];

                $totE += $e;
                $totR += $r;
                $totAll += $t;
            }

            $pctTotalE = $totAll > 0 ? round(($totE / $totAll) * 100) : 0;
            $pctTotalR = $totAll > 0 ? round(($totR / $totAll) * 100) : 0;

            $yearsData[] = [
                'year' => $y,
                'rows' => $rRows,
                'totals' => [
                    'exist' => $totE,
                    'resign' => $totR,
                    'total' => $totAll,
                    'pct_exist' => $pctTotalE,
                    'pct_resign' => $pctTotalR,
                ],
            ];
        }

        // Chart for selected $years (aggregate across all selected years)
        $chartData = [];
        $regionTotals = [
            'SUMATERA' => ['exist' => 0, 'resign' => 0, 'total' => 0],
            'KALBAR' => ['exist' => 0, 'resign' => 0, 'total' => 0],
            'NON SUMATERA' => ['exist' => 0, 'resign' => 0, 'total' => 0],
        ];
        foreach ($yearsData as $yData) {
            foreach ($yData['rows'] as $r) {
                $reg = $r['region'];
                if (isset($regionTotals[$reg])) {
                    $regionTotals[$reg]['exist'] += $r['exist'];
                    $regionTotals[$reg]['resign'] += $r['resign'];
                    $regionTotals[$reg]['total'] += $r['total'];
                }
            }
        }
        foreach ($regionTotals as $reg => $d) {
            $tot = $d['total'];
            $pctE = $tot > 0 ? round(($d['exist'] / $tot) * 100) : 0;
            $pctR = $tot > 0 ? round(($d['resign'] / $tot) * 100) : 0;
            $chartData[] = [
                'name' => $reg,
                'exist' => $d['exist'],
                'resign' => $d['resign'],
                'pct_exist' => $pctE,
                'pct_resign' => $pctR,
            ];
        }

        return [
            'years_data' => $yearsData,
            'chart_data' => $chartData,
            'chart_year' => 'all',
        ];
    }

    /**
     * Tab 5: Demografi Usia (Eksklusi PALM dan KANDIR secara ketat)
     */
    private function aggregateDemografiUsia(array $years, array $regions = [])
    {
        $ageCaseSql = "CASE 
            WHEN CAST(usia AS UNSIGNED) >= 18 AND CAST(usia AS UNSIGNED) <= 20 THEN '18-20'
            WHEN CAST(usia AS UNSIGNED) >= 21 AND CAST(usia AS UNSIGNED) <= 23 THEN '21-23'
            WHEN CAST(usia AS UNSIGNED) >= 24 AND CAST(usia AS UNSIGNED) <= 26 THEN '24-26'
            WHEN CAST(usia AS UNSIGNED) >= 27 AND CAST(usia AS UNSIGNED) <= 29 THEN '27-29'
            WHEN CAST(usia AS UNSIGNED) >= 30 AND CAST(usia AS UNSIGNED) <= 32 THEN '30-32'
            WHEN CAST(usia AS UNSIGNED) >= 33 AND CAST(usia AS UNSIGNED) <= 36 THEN '33-36'
            WHEN CAST(usia AS UNSIGNED) > 36 THEN '>36'
            ELSE 'Lainnya'
        END";

        $records = $this->filteredMandorQuery($regions)
            ->select(
                DB::raw("{$ageCaseSql} as age_group"),
                DB::raw("SUM({$this->isExistSql()}) as exist_count"),
                DB::raw("SUM({$this->isResignSql()}) as resign_count"),
                DB::raw("COUNT(*) as total_count")
            )
            ->whereNotNull('usia')
            ->where('usia', '!=', '')
            ->whereRaw("CAST(usia AS UNSIGNED) > 0")
            ->groupBy(DB::raw("{$ageCaseSql}"))
            ->get();

        $brackets = [
            '18 - 20 Tahun' => '18-20',
            '21 - 23 Tahun' => '21-23',
            '24 - 26 Tahun' => '24-26',
            '27 - 29 Tahun' => '27-29',
            '30 - 32 Tahun' => '30-32',
            '33 - 36 Tahun' => '33-36',
        ];

        $lookup = [];
        $totalAll = 0;
        $totalExistAll = 0;
        $totalResignAll = 0;

        foreach ($records as $r) {
            $lookup[$r->age_group] = [
                'exist' => (int)$r->exist_count,
                'resign' => (int)$r->resign_count,
                'total' => (int)$r->total_count,
            ];
            $totalAll += (int)$r->total_count;
            $totalExistAll += (int)$r->exist_count;
            $totalResignAll += (int)$r->resign_count;
        }

        if (($lookup['>36']['total'] ?? 0) > 0) {
            $brackets['> 36 Tahun'] = '>36';
        }

        $existRows = [];
        $resignRows = [];

        foreach ($brackets as $label => $key) {
            $e = $lookup[$key]['exist'] ?? 0;
            $r = $lookup[$key]['resign'] ?? 0;
            $t = $lookup[$key]['total'] ?? ($e + $r);

            $pctExistOfCategory = $totalExistAll > 0 ? round(($e / $totalExistAll) * 100, 1) : 0;
            $pctResignOfCategory = $totalResignAll > 0 ? round(($r / $totalResignAll) * 100, 1) : 0;

            $existRows[] = [
                'umur' => $label,
                'total' => $e,
                'persentase' => $pctExistOfCategory,
            ];

            $resignRows[] = [
                'umur' => $label,
                'total' => $r,
                'persentase' => $pctResignOfCategory,
            ];
        }

        return [
            'exist' => [
                'rows' => $existRows,
                'total' => $totalExistAll,
                'percentage' => $totalExistAll > 0 ? 100 : 0,
            ],
            'resign' => [
                'rows' => $resignRows,
                'total' => $totalResignAll,
                'percentage' => $totalResignAll > 0 ? 100 : 0,
            ],
            'grand_total' => $totalAll,
        ];
    }

    /**
     * Tab 6: Exist vs Resign berdasarkan Jabatan Awal (kolom jabatan)
     * & Persebaran Jabatan Saat Ini khusus Mandor Exist (kolom jabatan_saat_ini).
     */
    private function aggregatePerJabatan(array $years, array $regions = [])
    {
        // 1. Perbandingan Jabatan Awal (Exist vs Resign)
        $jabatanExpr = "UPPER(TRIM(jabatan))";
        $records = $this->filteredMandorQuery($regions)
            ->whereIn('tahun_angkatan', $years)
            ->whereNotNull('jabatan')
            ->whereRaw("TRIM(jabatan) != ''")
            ->select(
                DB::raw("{$jabatanExpr} as jabatan_name"),
                DB::raw("SUM({$this->isExistSql()}) as exist_count"),
                DB::raw("SUM({$this->isResignSql()}) as resign_count"),
                DB::raw("COUNT(*) as total_count")
            )
            ->groupBy(DB::raw("{$jabatanExpr}"))
            ->orderByDesc('total_count')
            ->orderBy('jabatan_name', 'asc')
            ->get();

        $emptyJabatanCount = $this->filteredMandorQuery($regions)
            ->whereIn('tahun_angkatan', $years)
            ->where(function ($q) {
                $q->whereNull('jabatan')
                    ->orWhereRaw("TRIM(jabatan) = ''");
            })
            ->count();

        $rows = [];
        $totExist = 0;
        $totResign = 0;

        foreach ($records as $r) {
            $e = (int)$r->exist_count;
            $res = (int)$r->resign_count;
            $tot = $e + $res;
            if ($tot === 0) {
                $tot = (int)$r->total_count;
            }
            $pctE = $tot > 0 ? round(($e / $tot) * 100) : 0;
            $pctR = $tot > 0 ? round(($res / $tot) * 100) : 0;

            $rows[] = [
                'name' => $r->jabatan_name,
                'exist' => $e,
                'resign' => $res,
                'total' => $tot,
                'pct_exist' => $pctE,
                'pct_resign' => $pctR,
            ];

            $totExist += $e;
            $totResign += $res;
        }

        $grandTot = $totExist + $totResign;
        $totals = [
            'exist' => $totExist,
            'resign' => $totResign,
            'total' => $grandTot,
            'pct_exist' => $grandTot > 0 ? round(($totExist / $grandTot) * 100) : 0,
            'pct_resign' => $grandTot > 0 ? round(($totResign / $grandTot) * 100) : 0,
        ];

        // 2. Persebaran Jabatan Saat Ini (Khusus Mandor Exist)
        $jabatanSaatIniExpr = "UPPER(TRIM(jabatan_saat_ini))";
        $currentQuery = $this->filteredMandorQuery($regions)
            ->whereIn('tahun_angkatan', $years)
            ->whereRaw($this->isExistSql());

        $totalExistFiltered = (clone $currentQuery)->count();

        $currentRecords = (clone $currentQuery)
            ->whereNotNull('jabatan_saat_ini')
            ->whereRaw("TRIM(jabatan_saat_ini) != ''")
            ->select(
                DB::raw("{$jabatanSaatIniExpr} as jabatan_name"),
                DB::raw("COUNT(*) as total_count"),
                DB::raw("{$this->avgUpahSql()} as avg_upah")
            )
            ->groupBy(DB::raw("{$jabatanSaatIniExpr}"))
            ->orderByDesc('total_count')
            ->orderBy('jabatan_name', 'asc')
            ->get();

        $overallCurrentAvg = (clone $currentQuery)
            ->whereNotNull('jabatan_saat_ini')
            ->whereRaw("TRIM(jabatan_saat_ini) != ''")
            ->select(DB::raw("{$this->avgUpahSql()} as avg_upah"))
            ->first();

        $populatedCurrentTotal = 0;
        foreach ($currentRecords as $cr) {
            $populatedCurrentTotal += (int)$cr->total_count;
        }
        $emptyCurrentCount = max(0, $totalExistFiltered - $populatedCurrentTotal);

        $currentRows = [];
        foreach ($currentRecords as $cr) {
            $cnt = (int)$cr->total_count;
            $currentRows[] = [
                'name' => $cr->jabatan_name,
                'total' => $cnt,
                'persentase' => $populatedCurrentTotal > 0 ? round(($cnt / $populatedCurrentTotal) * 100, 1) : 0,
                'avg_upah' => $cr->avg_upah !== null ? round((float)$cr->avg_upah) : null,
            ];
        }

        return [
            'rows' => $rows,
            'totals' => $totals,
            'empty_jabatan_count' => $emptyJabatanCount,
            'current_exist' => [
                'rows' => $currentRows,
                'total_populated' => $populatedCurrentTotal,
                'total_exist' => $totalExistFiltered,
                'empty_count' => $emptyCurrentCount,
                'avg_upah' => $overallCurrentAvg && $overallCurrentAvg->avg_upah !== null ? round((float)$overallCurrentAvg->avg_upah) : null,
            ],
        ];
    }

    /**
     * Tab 7: Pendapatan Mandor (Mandor Exist & Resign dengan upah_kerja > 0)
     * 1. Matriks rata-rata pendapatan per jabatan_saat_ini di setiap kebun (penempatan)
     * 2. Rata-rata pendapatan per kebun (penempatan) untuk diagram batang
     * 3. Perbandingan rata-rata pendapatan per jabatan_saat_ini antar wilayah_kerja
     */
    private function aggregatePendapatanMandor(array $years, array $regions = [])
    {
        $baseQuery = $this->filteredMandorQuery($regions, $years)
            ->whereNotNull('penempatan')
            ->whereRaw("TRIM(penempatan) != ''")
            ->whereNotNull('upah_kerja')
            ->where('upah_kerja', '>', 0);

        // 1. Rata-rata pendapatan per kebun (penempatan)
        $kebunStats = (clone $baseQuery)
            ->selectRaw("TRIM(penempatan) as kebun_name, AVG(upah_kerja) as avg_upah, MIN(upah_kerja) as min_upah, MAX(upah_kerja) as max_upah, COUNT(*) as total_count")
            ->groupBy(DB::raw("TRIM(penempatan)"))
            ->orderBy('kebun_name', 'asc')
            ->get();

        $kebunList = $kebunStats->pluck('kebun_name')->values()->all();
        $kebunAvgMap = [];
        $chartData = [];

        foreach ($kebunStats as $ks) {
            $avgVal = $ks->avg_upah !== null ? round((float) $ks->avg_upah) : null;
            $kebunAvgMap[$ks->kebun_name] = [
                'avg_upah' => $avgVal,
                'count' => (int) $ks->total_count,
            ];
            $chartData[] = [
                'name' => $ks->kebun_name,
                'avg_upah' => $avgVal ?? 0,
                'min_upah' => $ks->min_upah !== null ? round((float) $ks->min_upah) : 0,
                'max_upah' => $ks->max_upah !== null ? round((float) $ks->max_upah) : 0,
                'count' => (int) $ks->total_count,
            ];
        }

        // 2. Rata-rata pendapatan per jabatan_saat_ini di setiap kebun
        $cellRecords = (clone $baseQuery)
            ->whereNotNull('jabatan_saat_ini')
            ->whereRaw("TRIM(jabatan_saat_ini) != ''")
            ->selectRaw("TRIM(penempatan) as kebun_name, UPPER(TRIM(jabatan_saat_ini)) as jabatan_name, AVG(upah_kerja) as avg_upah, COUNT(*) as total_count")
            ->groupBy(DB::raw("TRIM(penempatan)"), DB::raw("UPPER(TRIM(jabatan_saat_ini))"))
            ->get();

        $jabatanStats = (clone $baseQuery)
            ->whereNotNull('jabatan_saat_ini')
            ->whereRaw("TRIM(jabatan_saat_ini) != ''")
            ->selectRaw("UPPER(TRIM(jabatan_saat_ini)) as jabatan_name, AVG(upah_kerja) as avg_upah, COUNT(*) as total_count")
            ->groupBy(DB::raw("UPPER(TRIM(jabatan_saat_ini))"))
            ->orderByDesc('total_count')
            ->orderBy('jabatan_name', 'asc')
            ->get();

        $jabatanList = $jabatanStats->pluck('jabatan_name')->values()->all();

        $cellLookup = [];
        foreach ($cellRecords as $cr) {
            $cellLookup[$cr->kebun_name][$cr->jabatan_name] = [
                'avg_upah' => $cr->avg_upah !== null ? round((float) $cr->avg_upah) : null,
                'count' => (int) $cr->total_count,
            ];
        }

        $matrix = [];
        foreach ($kebunList as $kebun) {
            $jabatanCells = [];
            foreach ($jabatanList as $jab) {
                $jabatanCells[$jab] = $cellLookup[$kebun][$jab] ?? ['avg_upah' => null, 'count' => 0];
            }

            $matrix[] = [
                'kebun' => $kebun,
                'jabatan' => $jabatanCells,
                'avg_upah' => $kebunAvgMap[$kebun]['avg_upah'] ?? null,
                'count' => $kebunAvgMap[$kebun]['count'] ?? 0,
            ];
        }

        $jabatanTotals = [];
        foreach ($jabatanStats as $js) {
            $jabatanTotals[$js->jabatan_name] = [
                'avg_upah' => $js->avg_upah !== null ? round((float) $js->avg_upah) : null,
                'count' => (int) $js->total_count,
            ];
        }

        $overallStats = (clone $baseQuery)
            ->selectRaw("AVG(upah_kerja) as avg_upah, COUNT(*) as total_count")
            ->first();

        $emptyJabatanCount = (clone $baseQuery)
            ->where(function ($q) {
                $q->whereNull('jabatan_saat_ini')
                    ->orWhereRaw("TRIM(jabatan_saat_ini) = ''");
            })
            ->count();

        // 3. Perbandingan rata-rata pendapatan per jabatan_saat_ini antar wilayah_kerja
        $hasWilayahKerja = Schema::hasColumn('mandor', 'wilayah_kerja');
        $wilayahJabatanRecords = $hasWilayahKerja
            ? (clone $baseQuery)
                ->whereNotNull('jabatan_saat_ini')
                ->whereRaw("TRIM(jabatan_saat_ini) != ''")
                ->whereNotNull('wilayah_kerja')
                ->whereRaw("TRIM(wilayah_kerja) != ''")
                ->selectRaw("UPPER(TRIM(jabatan_saat_ini)) as jabatan_name, TRIM(wilayah_kerja) as wilayah_kerja_name, AVG(upah_kerja) as avg_upah, COUNT(*) as total_count")
                ->groupBy(DB::raw("UPPER(TRIM(jabatan_saat_ini))"), DB::raw("TRIM(wilayah_kerja)"))
                ->get()
            : collect();

        $wilayahKerjaList = $wilayahJabatanRecords
            ->pluck('wilayah_kerja_name')
            ->unique()
            ->sort(SORT_NATURAL | SORT_FLAG_CASE)
            ->values()
            ->all();

        $wilayahOverallRecords = $hasWilayahKerja
            ? (clone $baseQuery)
                ->whereNotNull('wilayah_kerja')
                ->whereRaw("TRIM(wilayah_kerja) != ''")
                ->selectRaw("TRIM(wilayah_kerja) as wilayah_kerja_name, AVG(upah_kerja) as avg_upah, COUNT(*) as total_count")
                ->groupBy(DB::raw("TRIM(wilayah_kerja)"))
                ->get()
                ->keyBy('wilayah_kerja_name')
            : collect();

        $wkLookup = [];
        foreach ($wilayahJabatanRecords as $wr) {
            $wkLookup[$wr->jabatan_name][$wr->wilayah_kerja_name] = [
                'avg_upah' => $wr->avg_upah !== null ? round((float) $wr->avg_upah) : 0,
                'count' => (int) $wr->total_count,
            ];
        }

        $wilayahKerjaMatrix = [];
        foreach ($wilayahKerjaList as $wk) {
            $jabatanCells = [];
            foreach ($jabatanList as $jab) {
                $jabatanCells[$jab] = $wkLookup[$jab][$wk] ?? ['avg_upah' => null, 'count' => 0];
            }
            $wkOverall = $wilayahOverallRecords->get($wk);
            $wilayahKerjaMatrix[] = [
                'wilayah_kerja' => $wk,
                'jabatan' => $jabatanCells,
                'avg_upah' => $wkOverall && $wkOverall->avg_upah !== null ? round((float) $wkOverall->avg_upah) : null,
                'count' => (int) ($wkOverall->total_count ?? 0),
            ];
        }

        $jabatanWilayahChartData = [];
        foreach ($jabatanList as $jab) {
            if (! isset($wkLookup[$jab])) {
                continue;
            }
            $row = [
                'jabatan' => $jab,
                'counts' => [],
            ];
            foreach ($wilayahKerjaList as $wk) {
                if (isset($wkLookup[$jab][$wk])) {
                    $row[$wk] = $wkLookup[$jab][$wk]['avg_upah'];
                    $row['counts'][$wk] = $wkLookup[$jab][$wk]['count'];
                }
            }
            $jabatanWilayahChartData[] = $row;
        }

        return [
            'kebun_list' => $kebunList,
            'jabatan_list' => $jabatanList,
            'matrix' => $matrix,
            'wilayah_kerja_matrix' => $wilayahKerjaMatrix,
            'jabatan_totals' => $jabatanTotals,
            'overall' => [
                'avg_upah' => $overallStats && $overallStats->avg_upah !== null ? round((float) $overallStats->avg_upah) : null,
                'count' => (int) ($overallStats->total_count ?? 0),
            ],
            'empty_jabatan_count' => $emptyJabatanCount,
            'chart_data' => $chartData,
            'wilayah_kerja_list' => $wilayahKerjaList,
            'jabatan_wilayah_chart_data' => $jabatanWilayahChartData,
        ];
    }

    /**
     * Tab 8: Competency Mapping (Khusus Mandor Aktif / Exist dengan skor Teknis & Non Teknis)
     */
    private function aggregateCompetencyMapping(array $years, array $regions = [])
    {
        $hasCompetencyCols = Schema::hasColumn('mandor', 'teknis') && Schema::hasColumn('mandor', 'non_teknis');
        if (! $hasCompetencyCols) {
            return [
                'points' => [],
                'total_exist' => 0,
                'empty_count' => 0,
                'threshold' => 2.5,
            ];
        }

        $existQuery = $this->filteredMandorQuery($regions, $years)
            ->whereRaw($this->isExistSql());

        $totalExist = (clone $existQuery)->count();

        $selectCols = [
            'id',
            'nama_lengkap',
            'penempatan',
            'jabatan',
            'jabatan_saat_ini',
            'teknis',
            'non_teknis',
            'angkatan',
            'tahun_angkatan',
        ];
        if (Schema::hasColumn('mandor', 'wilayah_kerja')) {
            $selectCols[] = 'wilayah_kerja';
        }

        $records = (clone $existQuery)
            ->whereNotNull('teknis')
            ->whereNotNull('non_teknis')
            ->select($selectCols)
            ->orderBy('nama_lengkap', 'asc')
            ->get();

        $points = $records->map(function ($r) {
            return [
                'id' => $r->id,
                'nama_lengkap' => $r->nama_lengkap,
                'penempatan' => $r->penempatan ?: '-',
                'jabatan' => $r->jabatan_saat_ini ?: ($r->jabatan ?: '-'),
                'wilayah_kerja' => $r->wilayah_kerja ?? '-',
                'angkatan' => $r->angkatan ?: '-',
                'tahun_angkatan' => $r->tahun_angkatan,
                'teknis' => round((float) $r->teknis, 2),
                'non_teknis' => round((float) $r->non_teknis, 2),
            ];
        })->values()->all();

        $emptyCount = max(0, $totalExist - count($points));

        return [
            'points' => $points,
            'total_exist' => $totalExist,
            'empty_count' => $emptyCount,
            'threshold' => 2.5,
        ];
    }

    /**
     * Tab 9: Analisis Mandor Resign
     * 1. Cluster penyebab resign (alasan_resign)
     * 2. Persentase kontribusi resign antar kebun (penempatan)
     * 3. Tren tanggal_resign bulanan (1-12) per tahun (format utama DD/MM/YYYY)
     * 4. Resign berdasarkan kolom jabatan awal (jabatan)
     */
    private function aggregateMandorResign(array $years, array $regions = []): array
    {
        $hasAlasanCol = Schema::hasColumn('mandor', 'alasan_resign');

        $selectCols = ['id', 'penempatan', 'jabatan', 'tanggal_resign', 'status'];
        if ($hasAlasanCol) {
            $selectCols[] = 'alasan_resign';
        }

        $resignRecords = $this->filteredMandorQuery($regions, $years)
            ->whereRaw($this->isResignSql())
            ->select($selectCols)
            ->get();

        $totalResign = $resignRecords->count();

        // 1. Daftar Lengkap Penyebab Resign (tanpa penggabungan cluster)
        $reasonBuckets = [];
        $filledReasonCount = 0;
        $emptyReasonCount = 0;
        $penempatanStats = [];

        // 2. Kontribusi Resign per Kebun (penempatan)
        $kebunCounts = [];

        // 3. Tanggal Resign (DD/MM/YYYY) per Tahun & Bulan (1-12)
        $monthlyCountsByYear = [];
        $parsedDateCount = 0;
        $unparsedDateCount = 0;

        // 4. Resign Berdasarkan Jabatan (kolom jabatan)
        $jabatanCounts = [];

        foreach ($resignRecords as $rec) {
            // --- 1. Alasan Resign (tampilkan semua alasan unik apa adanya) ---
            $rawReason = $hasAlasanCol ? trim((string) ($rec->alasan_resign ?? '')) : '';
            $cleanReason = preg_replace('/\s+/', ' ', $rawReason);
            if ($cleanReason === '' || $cleanReason === '-' || strtolower($cleanReason) === 'null') {
                $emptyReasonCount++;
                $reasonKey = '__belum_diisi__';
                $displayLabel = 'Belum Diisi';
            } else {
                $filledReasonCount++;
                $reasonKey = mb_strtolower($cleanReason);
                $displayLabel = $cleanReason;
            }

            if (! isset($reasonBuckets[$reasonKey])) {
                $reasonBuckets[$reasonKey] = [
                    'count' => 0,
                    'labels' => [],
                ];
            }
            $reasonBuckets[$reasonKey]['count']++;
            $reasonBuckets[$reasonKey]['labels'][$displayLabel] = ($reasonBuckets[$reasonKey]['labels'][$displayLabel] ?? 0) + 1;

            // --- 2. Kebun (penempatan) ---
            $kebunName = trim((string) ($rec->penempatan ?? ''));
            if ($kebunName === '') {
                $kebunName = 'Tidak Tercatat';
            }
            $kebunCounts[$kebunName] = ($kebunCounts[$kebunName] ?? 0) + 1;

            // --- 1b. Alasan Resign per Penempatan ---
            if (! isset($penempatanStats[$kebunName])) {
                $penempatanStats[$kebunName] = [
                    'total_resign' => 0,
                    'filled_reason_count' => 0,
                    'empty_reason_count' => 0,
                    'reason_buckets' => [],
                ];
            }
            $penempatanStats[$kebunName]['total_resign']++;
            if ($reasonKey === '__belum_diisi__') {
                $penempatanStats[$kebunName]['empty_reason_count']++;
            } else {
                $penempatanStats[$kebunName]['filled_reason_count']++;
            }
            if (! isset($penempatanStats[$kebunName]['reason_buckets'][$reasonKey])) {
                $penempatanStats[$kebunName]['reason_buckets'][$reasonKey] = [
                    'count' => 0,
                    'labels' => [],
                ];
            }
            $penempatanStats[$kebunName]['reason_buckets'][$reasonKey]['count']++;
            $penempatanStats[$kebunName]['reason_buckets'][$reasonKey]['labels'][$displayLabel] =
                ($penempatanStats[$kebunName]['reason_buckets'][$reasonKey]['labels'][$displayLabel] ?? 0) + 1;

            // --- 3. Tanggal Resign (DD/MM/YYYY) ---
            $parsed = $this->parseResignDate($rec->tanggal_resign ?? null);
            if ($parsed !== null) {
                $parsedDateCount++;
                $yr = $parsed['year'];
                $mo = $parsed['month'];
                if (! isset($monthlyCountsByYear[$yr])) {
                    $monthlyCountsByYear[$yr] = array_fill(1, 12, 0);
                }
                $monthlyCountsByYear[$yr][$mo]++;
            } else {
                $unparsedDateCount++;
            }

            // --- 4. Jabatan (kolom jabatan) ---
            $jabatanName = mb_strtoupper(trim((string) ($rec->jabatan ?? '')));
            if ($jabatanName === '') {
                $jabatanName = 'TIDAK TERCATAT';
            }
            $jabatanCounts[$jabatanName] = ($jabatanCounts[$jabatanName] ?? 0) + 1;
        }

        // Format 1: Semua Alasan Resign (diurutkan terbanyak -> tersedikit, Belum Diisi di akhir)
        $canonicalReasonLabels = [];
        foreach ($reasonBuckets as $reasonKey => $bucket) {
            $labels = $bucket['labels'];
            arsort($labels);
            $canonicalReasonLabels[$reasonKey] = (string) array_key_first($labels);
        }

        $reasonClusters = $this->buildReasonClusters(
            $reasonBuckets,
            $totalResign,
            $filledReasonCount,
            $canonicalReasonLabels
        );

        $reasonByPenempatan = [];
        foreach ($penempatanStats as $kebunName => $pStat) {
            $reasonByPenempatan[$kebunName] = [
                'total_resign' => $pStat['total_resign'],
                'filled_reason_count' => $pStat['filled_reason_count'],
                'empty_reason_count' => $pStat['empty_reason_count'],
                'reason_clusters' => $this->buildReasonClusters(
                    $pStat['reason_buckets'],
                    $pStat['total_resign'],
                    $pStat['filled_reason_count'],
                    $canonicalReasonLabels
                ),
            ];
        }

        // Format 2: Kebun Share (%)
        $kebunRows = [];
        foreach ($kebunCounts as $kebun => $cnt) {
            $kebunRows[] = [
                'kebun' => $kebun,
                'resign' => $cnt,
                'pct_share' => $totalResign > 0 ? round(($cnt / $totalResign) * 100, 1) : 0,
            ];
        }
        usort($kebunRows, function ($a, $b) {
            if ($b['resign'] !== $a['resign']) {
                return $b['resign'] <=> $a['resign'];
            }
            return strcmp($a['kebun'], $b['kebun']);
        });

        // Format 3: Tanggal Resign 1-12 per Tahun
        $availableResignYears = array_keys($monthlyCountsByYear);
        rsort($availableResignYears, SORT_NUMERIC);
        $availableResignYears = array_map('strval', $availableResignYears);
        $defaultResignYear = $availableResignYears[0] ?? null;

        $monthShortNames = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];
        $monthFullNames = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];

        $monthlyByYear = [];
        $yearTotals = [];
        foreach ($availableResignYears as $yr) {
            $counts = $monthlyCountsByYear[$yr] ?? array_fill(1, 12, 0);
            $yrTotal = array_sum($counts);
            $yearTotals[$yr] = $yrTotal;
            $series = [];
            for ($m = 1; $m <= 12; $m++) {
                $cnt = (int) ($counts[$m] ?? 0);
                $series[] = [
                    'month_num' => $m,
                    'month' => "{$m} ({$monthShortNames[$m]})",
                    'short_name' => $monthShortNames[$m],
                    'full_name' => $monthFullNames[$m],
                    'count' => $cnt,
                    'pct' => $yrTotal > 0 ? round(($cnt / $yrTotal) * 100, 1) : 0,
                ];
            }
            $monthlyByYear[$yr] = $series;
        }

        // Format 4: Resign per Jabatan (kolom jabatan)
        $jabatanRows = [];
        $unknownJabatanEntry = null;
        foreach ($jabatanCounts as $jab => $cnt) {
            $entry = [
                'name' => $jab,
                'resign' => $cnt,
                'pct_share' => $totalResign > 0 ? round(($cnt / $totalResign) * 100, 1) : 0,
            ];
            if ($jab === 'TIDAK TERCATAT') {
                $unknownJabatanEntry = $entry;
            } else {
                $jabatanRows[] = $entry;
            }
        }
        usort($jabatanRows, function ($a, $b) {
            if ($b['resign'] !== $a['resign']) {
                return $b['resign'] <=> $a['resign'];
            }
            return strcmp($a['name'], $b['name']);
        });
        if ($unknownJabatanEntry !== null) {
            $jabatanRows[] = $unknownJabatanEntry;
        }

        return [
            'total_resign' => $totalResign,
            'filled_reason_count' => $filledReasonCount,
            'empty_reason_count' => $emptyReasonCount,
            'reason_clusters' => $reasonClusters,
            'reason_by_penempatan' => $reasonByPenempatan,
            'kebun_distribution' => $kebunRows,
            'available_resign_years' => $availableResignYears,
            'default_resign_year' => $defaultResignYear,
            'monthly_by_year' => $monthlyByYear,
            'year_totals' => $yearTotals,
            'parsed_date_count' => $parsedDateCount,
            'unparsed_date_count' => $unparsedDateCount,
            'jabatan_distribution' => $jabatanRows,
        ];
    }

    /**
     * Format and sort reason buckets into ordered clusters (keeping "Belum Diisi" last).
     */
    private function buildReasonClusters(array $reasonBuckets, int $totalResign, int $filledReasonCount, array $canonicalLabels = []): array
    {
        $reasonClusters = [];
        $belumDiisiEntry = null;

        foreach ($reasonBuckets as $reasonKey => $bucket) {
            $primaryLabel = $canonicalLabels[$reasonKey] ?? null;
            if ($primaryLabel === null) {
                $labels = $bucket['labels'];
                arsort($labels);
                $primaryLabel = (string) array_key_first($labels);
            }

            $cnt = $bucket['count'];
            $isEmpty = ($reasonKey === '__belum_diisi__');
            $entry = [
                'key' => $reasonKey,
                'cluster' => $primaryLabel,
                'count' => $cnt,
                'pct' => $totalResign > 0 ? round(($cnt / $totalResign) * 100, 1) : 0,
                'pct_filled' => (! $isEmpty && $filledReasonCount > 0) ? round(($cnt / $filledReasonCount) * 100, 1) : null,
            ];

            if ($isEmpty) {
                $belumDiisiEntry = $entry;
            } else {
                $reasonClusters[] = $entry;
            }
        }

        usort($reasonClusters, function ($a, $b) {
            if ($b['count'] !== $a['count']) {
                return $b['count'] <=> $a['count'];
            }
            return strcmp($a['cluster'], $b['cluster']);
        });

        if ($belumDiisiEntry !== null) {
            $reasonClusters[] = $belumDiisiEntry;
        }

        return $reasonClusters;
    }

    /**
     * Parse tanggal_resign primarily in DD/MM/YYYY format (with safe fallbacks).
     */
    private function parseResignDate(?string $raw): ?array
    {
        $value = trim((string) ($raw ?? ''));
        if ($value === '' || $value === '-' || strtolower($value) === 'null') {
            return null;
        }

        // Primary format: DD/MM/YYYY or D/M/YYYY (also accept '-' separator)
        if (preg_match('/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/', $value, $m)) {
            $day = (int) $m[1];
            $month = (int) $m[2];
            $year = (int) $m[3];
            if ($year >= 1990 && $year <= 2100 && $month >= 1 && $month <= 12 && checkdate($month, $day, $year)) {
                return ['year' => (string) $year, 'month' => $month];
            }
        }

        // Fallback format: YYYY-MM-DD or YYYY/MM/DD
        if (preg_match('/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/', $value, $m)) {
            $year = (int) $m[1];
            $month = (int) $m[2];
            $day = (int) $m[3];
            if ($year >= 1990 && $year <= 2100 && $month >= 1 && $month <= 12 && checkdate($month, $day, $year)) {
                return ['year' => (string) $year, 'month' => $month];
            }
        }

        return null;
    }
}
