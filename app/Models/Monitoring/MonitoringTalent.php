<?php

namespace App\Models\Monitoring;

use App\Services\RegionHelper;
use App\Services\TalentSyncService;
use App\Traits\LogsActivity;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class MonitoringTalent extends Model
{
    use HasFactory, LogsActivity;

    protected static $logModuleName = 'Monitoring Talent';

    protected $table = 'monitoring_talents';

    public static bool $isSyncDeleting = false;
    public static bool $isSyncUpdating = false;

    protected $fillable = [
        'no',
        'employee_id',
        'employee_name',
        'posisi_asal',
        'talent_to',
        'unit',
        'region',
        'mentor_lapangan',
        'mentor_frlc',
        'status',
        'keterangan',
        'periode_penugasan_lama',
        'alasan',
        'periode_penugasan_baru',
        'lokasi_penugasan_baru',
        'catatan_tambahan',
        'kategori',
    ];

    public function getActivityLabel(): string
    {
        return $this->employee_name ?: "ID: {$this->getKey()}";
    }

    protected static function booted()
    {
        // Two-way sync: Sync create/update to Profil Talent by employee_id (NIK)
        static::created(function ($talent) {
            TalentSyncService::clearMonitoringDashboardCache();

            if (static::$isSyncUpdating) {
                return;
            }

            TalentSyncService::syncFromMonitoring($talent);
        });

        static::updated(function ($talent) {
            TalentSyncService::clearMonitoringDashboardCache();

            if (static::$isSyncUpdating) {
                return;
            }

            TalentSyncService::syncFromMonitoring($talent);
        });

        // Two-way sync: Delete corresponding record in Profil Talent by employee_id (NIK)
        static::deleted(function ($talent) {
            TalentSyncService::clearMonitoringDashboardCache();

            if (static::$isSyncDeleting) {
                return;
            }

            TalentSyncService::deletePartnerForMonitoring($talent);
        });
    }

    /**
     * Scope filter by category.
     */
    public function scopeCategory($query, $category)
    {
        if (! empty($category) && $category !== 'all') {
            return $query->where('kategori', $category);
        }

        return $query;
    }

    /**
     * Scope filter by region keyword.
     */
    public function scopeRegion($query, $region)
    {
        return RegionHelper::applyQueryFilter($query, 'region', $region);
    }

    /**
     * Scope filter by status.
     */
    public function scopeStatus($query, $status)
    {
        if (! empty($status) && $status !== 'all') {
            return $query->where('status', 'like', "%{$status}%");
        }

        return $query;
    }
}
