<?php

namespace App\Models\Monitoring;

use App\Traits\LogsActivity;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Mandor extends Model
{
    use HasFactory, LogsActivity;

    protected static $logModuleName = 'Database Mandor';

    protected $table = 'mandor';

    protected $fillable = [
        'no',
        'nama_lengkap',
        'ttl',
        'usia',
        'asal_rekrut',
        'wilayah',
        'region',
        'wilayah_kerja',
        'penempatan',
        'kebun_saat_ini',
        'jabatan',
        'jabatan_saat_ini',
        'upah_kerja',
        'hke',
        'teknis',
        'non_teknis',
        'pendidikan',
        'angkatan',
        'tahun_angkatan',
        'status',
        'tanggal_resign',
        'alasan_resign',
        'determinate',
        'asal_kampus',
        'keterangan',
    ];

    protected $casts = [
        'no' => 'integer',
        'usia' => 'integer',
        'upah_kerja' => 'float',
        'hke' => 'integer',
        'teknis' => 'float',
        'non_teknis' => 'float',
        'tahun_angkatan' => 'integer',
    ];

    /**
     * Provide label for Activity Log
     */
    public static function getActivityModelLabel(Model $model): string
    {
        return $model->nama_lengkap ?? "#{$model->id}";
    }
}
