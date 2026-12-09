<?php

namespace App\Services;

use App\Models\Monitoring\MonitoringTalent;
use App\Models\Talent\ProfilTalent;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

class TalentSyncService
{
    /**
     * Bidirectional field mapping: monitoring_talents column => profil_talents column.
     */
    public const FIELD_MAP = [
        'employee_id' => 'employee_id',
        'employee_name' => 'nama',
        'posisi_asal' => 'jabatan',
        'talent_to' => 'talent_to',
        'region' => 'region',
        'mentor_lapangan' => 'mentor',
        'mentor_frlc' => 'mentor_frlc',
        'status' => 'status_ojt',
        'keterangan' => 'lokasi_ojt',
        'periode_penugasan_baru' => 'periode_penugasan',
        'lokasi_penugasan_baru' => 'alasan',
    ];

    /**
     * Sync create/update from MonitoringTalent to ProfilTalent.
     */
    public static function syncFromMonitoring(MonitoringTalent $monitoring): void
    {
        self::syncRecord($monitoring, ProfilTalent::class, true);
    }

    /**
     * Sync create/update from ProfilTalent to MonitoringTalent.
     */
    public static function syncFromProfil(ProfilTalent $profil): void
    {
        self::syncRecord($profil, MonitoringTalent::class, false);
    }

    /**
     * Sync delete from MonitoringTalent to ProfilTalent.
     */
    public static function deletePartnerForMonitoring(MonitoringTalent $monitoring): void
    {
        self::deletePartner($monitoring, ProfilTalent::class);
    }

    /**
     * Sync delete from ProfilTalent to MonitoringTalent.
     */
    public static function deletePartnerForProfil(ProfilTalent $profil): void
    {
        self::deletePartner($profil, MonitoringTalent::class);
    }

    /**
     * Delete all records from both MonitoringTalent and ProfilTalent without duplicate partner logs.
     *
     * @return array{monitoring_count: int, profil_count: int}
     */
    public static function deleteAll(): array
    {
        $mtCount = MonitoringTalent::count();
        $ptCount = ProfilTalent::count();

        ProfilTalent::whereNotNull('foto_profil')
            ->where('foto_profil', 'like', 'storage/profil-talents/%')
            ->pluck('foto_profil')
            ->each(function ($path) {
                Storage::disk('public')->delete(str_replace('storage/', '', $path));
            });

        MonitoringTalent::withoutActivityLogging(function () {
            MonitoringTalent::query()->delete();
        });

        ProfilTalent::withoutActivityLogging(function () {
            ProfilTalent::query()->delete();
        });

        self::clearMonitoringDashboardCache();

        return [
            'monitoring_count' => $mtCount,
            'profil_count' => $ptCount,
        ];
    }

    /**
     * Invalidate Monitoring Talent dashboard KPI caches.
     */
    public static function clearMonitoringDashboardCache(): void
    {
        Cache::put('dreal_cache_version', time());
        Cache::put('dashboard_cache_version', time());
    }

    /**
     * Shared two-way create/update synchronization keyed by employee_id.
     *
     * @param  class-string<MonitoringTalent|ProfilTalent>  $targetClass
     */
    protected static function syncRecord(Model $source, string $targetClass, bool $fromMonitoring): void
    {
        $newNik = trim((string) $source->employee_id);
        if (! self::isValidNik($newNik)) {
            return;
        }

        $oldNik = $source->wasChanged('employee_id')
            ? trim((string) $source->getOriginal('employee_id'))
            : '';

        $payload = [];
        foreach (self::FIELD_MAP as $monitoringCol => $profilCol) {
            if ($fromMonitoring) {
                $payload[$profilCol] = $monitoringCol === 'employee_id'
                    ? $newNik
                    : $source->{$monitoringCol};
            } else {
                $payload[$monitoringCol] = $profilCol === 'employee_id'
                    ? $newNik
                    : $source->{$profilCol};
            }
        }

        $targetClass::$isSyncUpdating = true;

        try {
            $targetClass::withoutActivityLogging(function () use ($source, $targetClass, $fromMonitoring, $newNik, $oldNik, $payload) {
                $targets = collect();
                if (self::isValidNik($oldNik) && $oldNik !== $newNik) {
                    $targets = $targetClass::where('employee_id', $oldNik)->get();
                }

                if ($targets->isEmpty()) {
                    $targets = $targetClass::where('employee_id', $newNik)->get();
                }

                if ($targets->isNotEmpty()) {
                    // Option B: Do not overwrite kategori/talent or no on existing partner records.
                    foreach ($targets as $target) {
                        $target->update($payload);
                    }
                } else {
                    $createPayload = $payload;
                    $createPayload['no'] = ((int) $targetClass::max('no')) + 1;

                    // Option B: Copy kategori <-> talent directly only when creating a new partner record.
                    if ($fromMonitoring) {
                        $createPayload['talent'] = $source->kategori;
                    } else {
                        $createPayload['kategori'] = $source->talent;
                    }

                    $targetClass::create($createPayload);
                }
            });

            if ($targetClass === MonitoringTalent::class) {
                self::clearMonitoringDashboardCache();
            }
        } finally {
            $targetClass::$isSyncUpdating = false;
        }
    }

    /**
     * Shared two-way deletion synchronization keyed by employee_id.
     *
     * @param  class-string<MonitoringTalent|ProfilTalent>  $targetClass
     */
    protected static function deletePartner(Model $source, string $targetClass): void
    {
        $nik = trim((string) $source->employee_id);
        if (! self::isValidNik($nik)) {
            return;
        }

        $targetClass::$isSyncDeleting = true;

        try {
            $targetClass::withoutActivityLogging(function () use ($targetClass, $nik) {
                $targetClass::where('employee_id', $nik)->get()->each(function ($partner) {
                    $partner->delete();
                });
            });

            if ($targetClass === MonitoringTalent::class) {
                self::clearMonitoringDashboardCache();
            }
        } finally {
            $targetClass::$isSyncDeleting = false;
        }
    }

    protected static function isValidNik(string $nik): bool
    {
        return $nik !== '' && strcasecmp($nik, 'Employee ID') !== 0;
    }
}
