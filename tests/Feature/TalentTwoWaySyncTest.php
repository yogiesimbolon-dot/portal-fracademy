<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Monitoring\MonitoringTalent;
use App\Models\Talent\ProfilTalent;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class TalentTwoWaySyncTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        $this->authenticateUser();
    }

    public function test_monitoring_talent_store_and_update_syncs_to_profil_talent_without_overwriting_special_fields(): void
    {
        ActivityLog::query()->delete();

        // 1. Store new MonitoringTalent -> auto-creates ProfilTalent
        $this->post('/administrasi/monitoring-talent/store', [
            'employee_id' => 'SYNC-001',
            'employee_name' => 'BUDI SANTOSO',
            'posisi_asal' => 'Asisten Kebun',
            'talent_to' => 'Askep',
            'unit' => 'ATS2',
            'region' => 'Riau',
            'mentor_lapangan' => 'Jhon Setiawan',
            'mentor_frlc' => 'Henri Hutajulu',
            'status' => 'Sudah Penugasan',
            'keterangan' => 'Plt. Askep di ATS 2',
            'periode_penugasan_lama' => '1 Jan - 31 Mar 2026',
            'alasan' => 'Alasan Internal Monitoring',
            'periode_penugasan_baru' => '1 Agu - 30 Nov 2026',
            'lokasi_penugasan_baru' => 'Tetap',
            'catatan_tambahan' => 'Catatan Monitoring',
            'kategori' => 'TALENT ESTATE TAHUN 2026',
        ])->assertSessionHasNoErrors();

        $this->assertDatabaseHas('profil_talents', [
            'employee_id' => 'SYNC-001',
            'nama' => 'BUDI SANTOSO',
            'jabatan' => 'Asisten Kebun',
            'talent_to' => 'Askep',
            'region' => 'Riau',
            'mentor' => 'Jhon Setiawan',
            'mentor_frlc' => 'Henri Hutajulu',
            'status_ojt' => 'Sudah Penugasan',
            'lokasi_ojt' => 'Plt. Askep di ATS 2',
            'periode_penugasan' => '1 Agu - 30 Nov 2026',
            'alasan' => 'Tetap',
            'talent' => 'TALENT ESTATE TAHUN 2026',
        ]);

        // Ensure no Profil Talent log was created from auto-sync
        $this->assertSame(0, ActivityLog::where('module', 'Profil Talent')->count());
        $this->assertSame(1, ActivityLog::where('module', 'Monitoring Talent')->where('action', 'Tambah')->count());

        // Set special fields + distinct talent label on ProfilTalent (Opsi B)
        $pt = ProfilTalent::where('employee_id', 'SYNC-001')->firstOrFail();
        ProfilTalent::withoutActivityLogging(function () use ($pt) {
            $pt->update([
                'talent' => 'Estate',
                'umur' => '28 Tahun',
                'nilai_ojt' => 85,
                'nilai_evaluasi_panelis' => 90,
            ]);
        });

        // 2. Update MonitoringTalent -> updates mapped fields on ProfilTalent, preserves talent & special fields
        $mt = MonitoringTalent::where('employee_id', 'SYNC-001')->firstOrFail();
        $this->put("/administrasi/monitoring-talent/{$mt->id}", [
            'employee_id' => 'SYNC-001',
            'employee_name' => 'BUDI SANTOSO REVISED',
            'posisi_asal' => 'Asisten Kepala',
            'talent_to' => 'Estate Manager',
            'unit' => 'PSA',
            'region' => 'Kalbar',
            'mentor_lapangan' => 'Mentor Baru',
            'mentor_frlc' => 'FRLC Baru',
            'status' => 'Project Khusus',
            'keterangan' => 'Plt. Askep di SAGM',
            'periode_penugasan_lama' => '1 Jan - 31 Mar 2026',
            'alasan' => 'Alasan Monitoring',
            'periode_penugasan_baru' => '1 Des 2026 - 31 Mar 2027',
            'lokasi_penugasan_baru' => 'Plt. Askep di ANJ Binanga',
            'kategori' => 'TALENT MILL TAHUN 2026',
        ])->assertSessionHasNoErrors();

        $pt->refresh();
        $this->assertSame('BUDI SANTOSO REVISED', $pt->nama);
        $this->assertSame('Asisten Kepala', $pt->jabatan);
        $this->assertSame('Estate Manager', $pt->talent_to);
        $this->assertSame('Kalbar', $pt->region);
        $this->assertSame('Mentor Baru', $pt->mentor);
        $this->assertSame('FRLC Baru', $pt->mentor_frlc);
        $this->assertSame('Project Khusus', $pt->status_ojt);
        $this->assertSame('Plt. Askep di SAGM', $pt->lokasi_ojt);
        $this->assertSame('1 Des 2026 - 31 Mar 2027', $pt->periode_penugasan);
        $this->assertSame('Plt. Askep di ANJ Binanga', $pt->alasan);
        // Opsi B & special columns preserved:
        $this->assertSame('Estate', $pt->talent);
        $this->assertSame('28 Tahun', $pt->umur);
        $this->assertSame(85.0, (float) $pt->nilai_ojt);
        $this->assertSame(0, ActivityLog::where('module', 'Profil Talent')->count());
    }

    public function test_profil_talent_store_and_update_syncs_to_monitoring_talent_without_overwriting_special_fields(): void
    {
        ActivityLog::query()->delete();

        // 1. Store new ProfilTalent -> auto-creates MonitoringTalent
        $this->post('/administrasi/profil-talent/store', [
            'employee_id' => 'SYNC-002',
            'nama' => 'SITI RAHMA',
            'jabatan' => 'Asisten Mill',
            'talent_to' => 'KTU / Mill Manager',
            'talent' => 'Mill',
            'status_ojt' => 'Belum Penugasan',
            'lokasi_ojt' => 'OJT Mill Riau',
            'region' => 'Riau',
            'mentor' => 'Pak Andi',
            'mentor_frlc' => 'Pak Budi',
            'periode_penugasan' => '1 Sep - 30 Nov 2026',
            'alasan' => 'Rotasi Penugasan',
        ])->assertSessionHasNoErrors();

        $this->assertDatabaseHas('monitoring_talents', [
            'employee_id' => 'SYNC-002',
            'employee_name' => 'SITI RAHMA',
            'posisi_asal' => 'Asisten Mill',
            'talent_to' => 'KTU / Mill Manager',
            'region' => 'Riau',
            'mentor_lapangan' => 'Pak Andi',
            'mentor_frlc' => 'Pak Budi',
            'status' => 'Belum Penugasan',
            'keterangan' => 'OJT Mill Riau',
            'periode_penugasan_baru' => '1 Sep - 30 Nov 2026',
            'lokasi_penugasan_baru' => 'Rotasi Penugasan',
            'kategori' => 'Mill',
        ]);
        $this->assertSame(0, ActivityLog::where('module', 'Monitoring Talent')->count());

        // Set special MonitoringTalent fields + distinct kategori (Opsi B)
        $mt = MonitoringTalent::where('employee_id', 'SYNC-002')->firstOrFail();
        MonitoringTalent::withoutActivityLogging(function () use ($mt) {
            $mt->update([
                'unit' => 'PKS-1',
                'periode_penugasan_lama' => '1 Mei - 31 Agu 2026',
                'alasan' => 'Alasan Khusus Monitoring',
                'catatan_tambahan' => 'Siap ditempatkan',
                'kategori' => 'TALENT MILL TAHUN 2026',
            ]);
        });

        // 2. Update ProfilTalent -> updates MonitoringTalent, preserves kategori & special Monitoring fields
        $pt = ProfilTalent::where('employee_id', 'SYNC-002')->firstOrFail();
        $this->put("/administrasi/profil-talent/{$pt->id}", [
            'employee_id' => 'SYNC-002',
            'nama' => 'SITI RAHMA UPDATED',
            'jabatan' => 'KTU Mill',
            'talent_to' => 'Mill Manager',
            'talent' => 'Estate',
            'status_ojt' => 'Sudah Penugasan',
            'lokasi_ojt' => 'Plt. Mill Manager PKS-2',
            'region' => 'Kaltim',
            'mentor' => 'Pak Candra',
            'mentor_frlc' => 'Pak Dedi',
            'periode_penugasan' => '1 Jan - 31 Mar 2027',
            'alasan' => 'Promosi',
        ])->assertSessionHasNoErrors();

        $mt->refresh();
        $this->assertSame('SITI RAHMA UPDATED', $mt->employee_name);
        $this->assertSame('KTU Mill', $mt->posisi_asal);
        $this->assertSame('Mill Manager', $mt->talent_to);
        $this->assertSame('Kaltim', $mt->region);
        $this->assertSame('Pak Candra', $mt->mentor_lapangan);
        $this->assertSame('Pak Dedi', $mt->mentor_frlc);
        $this->assertSame('Sudah Penugasan', $mt->status);
        $this->assertSame('Plt. Mill Manager PKS-2', $mt->keterangan);
        $this->assertSame('1 Jan - 31 Mar 2027', $mt->periode_penugasan_baru);
        $this->assertSame('Promosi', $mt->lokasi_penugasan_baru);
        // Opsi B & special columns preserved:
        $this->assertSame('TALENT MILL TAHUN 2026', $mt->kategori);
        $this->assertSame('PKS-1', $mt->unit);
        $this->assertSame('1 Mei - 31 Agu 2026', $mt->periode_penugasan_lama);
        $this->assertSame('Alasan Khusus Monitoring', $mt->alasan);
        $this->assertSame('Siap ditempatkan', $mt->catatan_tambahan);
        $this->assertSame(0, ActivityLog::where('module', 'Monitoring Talent')->count());
    }

    public function test_import_monitoring_talent_syncs_new_and_updated_rows_to_profil_talent(): void
    {
        // Pre-existing ProfilTalent with special fields & distinct talent category
        ProfilTalent::withoutActivityLogging(function () {
            ProfilTalent::create([
                'no' => 99,
                'employee_id' => 'IMP-101',
                'nama' => 'NAMA LAMA',
                'talent' => 'Estate',
                'umur' => '30 Tahun',
                'region' => 'Riau',
            ]);
        });
        MonitoringTalent::withoutActivityLogging(function () {
            MonitoringTalent::create([
                'no' => 99,
                'employee_id' => 'IMP-101',
                'employee_name' => 'NAMA LAMA',
                'region' => 'Riau',
                'kategori' => 'TALENT ESTATE TAHUN 2026',
            ]);
        });

        ActivityLog::query()->delete();

        $csv = implode("\n", [
            'No,Employee ID,Employee Name,Posisi Asal,Talent To,Unit,Region,Mentor Lapangan,Mentor FRLC,Status,Keterangan,Periode Penugasan Lama,Alasan,Periode Penugasan Baru,Lokasi Penugasan Baru,Catatan Tambahan,Kategori',
            '1,Employee ID,Employee Name,POSISI ASAL,,,,,Status,KETERANGAN,PERIODE PENUGASAN LAMA,ALASAN,Periode Penugasan Baru,Lokasi Penugasan Baru,,TALENT ESTATE TAHUN 2026',
            '1,IMP-101,NAMA BARU,Asisten Kebun,Askep,ATS1,Riau,Mentor A,FRLC A,Sudah Penugasan,Plt. Askep ATS1,Periode Lama,,1 Agu - 30 Nov 2026,Tetap,,TALENT ESTATE TAHUN 2026',
            '2,IMP-102,TALENT BARU,Asisten Mill,PC,PKS1,Kalbar,Mentor B,FRLC B,Belum Penugasan,OJT PKS1,,,1 Sep - 31 Des 2026,Pindah ke PKS2,,TALENT MILL TAHUN 2026',
            '3,,TANPA NIK,Asisten Kebun,Askep,ATS2,Riau,,,Belum Penugasan,,,,,,TALENT ESTATE TAHUN 2026',
        ]);

        $file = UploadedFile::fake()->createWithContent('monitoring_import.csv', $csv);

        $this->post('/administrasi/monitoring-talent/import', ['file' => $file])
            ->assertSessionHasNoErrors();

        // Header duplicate skipped
        $this->assertDatabaseMissing('monitoring_talents', ['employee_id' => 'Employee ID']);

        // Existing IMP-101 updated on both sides, special ProfilTalent fields preserved
        $pt101 = ProfilTalent::where('employee_id', 'IMP-101')->firstOrFail();
        $this->assertSame('NAMA BARU', $pt101->nama);
        $this->assertSame('Plt. Askep ATS1', $pt101->lokasi_ojt);
        $this->assertSame('1 Agu - 30 Nov 2026', $pt101->periode_penugasan);
        $this->assertSame('Tetap', $pt101->alasan);
        $this->assertSame('Estate', $pt101->talent);
        $this->assertSame('30 Tahun', $pt101->umur);
        $this->assertSame(99, $pt101->no);

        // New IMP-102 inserted on both sides with kategori copied to talent
        $this->assertDatabaseHas('profil_talents', [
            'employee_id' => 'IMP-102',
            'nama' => 'TALENT BARU',
            'lokasi_ojt' => 'OJT PKS1',
            'periode_penugasan' => '1 Sep - 31 Des 2026',
            'alasan' => 'Pindah ke PKS2',
            'talent' => 'TALENT MILL TAHUN 2026',
        ]);

        // Empty employee_id stays only in monitoring_talents
        $this->assertDatabaseHas('monitoring_talents', ['employee_name' => 'TANPA NIK']);
        $this->assertDatabaseMissing('profil_talents', ['nama' => 'TANPA NIK']);

        // ActivityLog: only 1 Import log for Monitoring Talent, 0 for Profil Talent
        $this->assertSame(1, ActivityLog::where('module', 'Monitoring Talent')->where('action', 'Import')->count());
        $this->assertSame(0, ActivityLog::where('module', 'Monitoring Talent')->whereIn('action', ['Tambah', 'Edit'])->count());
        $this->assertSame(0, ActivityLog::where('module', 'Profil Talent')->count());
    }

    public function test_import_profil_talent_syncs_new_and_updated_rows_to_monitoring_talent(): void
    {
        MonitoringTalent::withoutActivityLogging(function () {
            MonitoringTalent::create([
                'no' => 77,
                'employee_id' => 'IMP-201',
                'employee_name' => 'OLD PROFIL',
                'unit' => 'SAM2',
                'periode_penugasan_lama' => '1 Jan - 31 Mar 2026',
                'alasan' => 'Alasan Internal',
                'kategori' => 'TALENT ESTATE TAHUN 2026',
            ]);
        });
        ProfilTalent::withoutActivityLogging(function () {
            ProfilTalent::create([
                'no' => 77,
                'employee_id' => 'IMP-201',
                'nama' => 'OLD PROFIL',
                'talent' => 'Estate',
            ]);
        });

        ActivityLog::query()->delete();

        $csv = implode("\n", [
            'No,Employee ID,Nama,Talent,Jabatan,Talent to,Status OJT,Lokasi OJT,Region,Mentor,Mentor FRLC,Periode Penugasan,Alasan',
            '1,IMP-201,UPDATED PROFIL,Redevelop 2025,Asisten Kebun,Askep,Sudah Penugasan,Plt. Askep SAM2,Riau,Mentor X,FRLC X,1 Agu - 30 Nov 2026,Tetap',
            '2,IMP-202,NEW FROM PROFIL,Traksi,Asisten Traksi,Askep Traksi,Belum Penugasan,OJT Traksi,Kalbar,Mentor Y,FRLC Y,1 Sep - 30 Nov 2026,Penempatan Baru',
        ]);

        $file = UploadedFile::fake()->createWithContent('profil_import.csv', $csv);

        $this->post('/administrasi/profil-talent/import', ['file' => $file])
            ->assertSessionHasNoErrors();

        // Existing IMP-201 updated on MonitoringTalent without overwriting kategori/unit/no/alasan
        $mt201 = MonitoringTalent::where('employee_id', 'IMP-201')->firstOrFail();
        $this->assertSame('UPDATED PROFIL', $mt201->employee_name);
        $this->assertSame('Plt. Askep SAM2', $mt201->keterangan);
        $this->assertSame('1 Agu - 30 Nov 2026', $mt201->periode_penugasan_baru);
        $this->assertSame('Tetap', $mt201->lokasi_penugasan_baru);
        $this->assertSame('TALENT ESTATE TAHUN 2026', $mt201->kategori);
        $this->assertSame('SAM2', $mt201->unit);
        $this->assertSame('Alasan Internal', $mt201->alasan);
        $this->assertSame(77, $mt201->no);

        // New IMP-202 created on MonitoringTalent with kategori copied from talent
        $this->assertDatabaseHas('monitoring_talents', [
            'employee_id' => 'IMP-202',
            'employee_name' => 'NEW FROM PROFIL',
            'posisi_asal' => 'Asisten Traksi',
            'talent_to' => 'Askep Traksi',
            'status' => 'Belum Penugasan',
            'keterangan' => 'OJT Traksi',
            'region' => 'Kalbar',
            'periode_penugasan_baru' => '1 Sep - 30 Nov 2026',
            'lokasi_penugasan_baru' => 'Penempatan Baru',
            'kategori' => 'Traksi',
        ]);

        // ActivityLog: only 1 Import log for Profil Talent, 0 for Monitoring Talent
        $this->assertSame(1, ActivityLog::where('module', 'Profil Talent')->where('action', 'Import')->count());
        $this->assertSame(0, ActivityLog::where('module', 'Profil Talent')->whereIn('action', ['Tambah', 'Edit'])->count());
        $this->assertSame(0, ActivityLog::where('module', 'Monitoring Talent')->count());
    }

    public function test_deleting_either_talent_deletes_partner_without_partner_activity_log(): void
    {
        $mt = MonitoringTalent::withoutActivityLogging(function () {
            return MonitoringTalent::create([
                'no' => 1,
                'employee_id' => 'DEL-001',
                'employee_name' => 'DELETE TEST',
                'kategori' => 'TALENT ESTATE TAHUN 2026',
            ]);
        });

        $this->assertDatabaseHas('profil_talents', ['employee_id' => 'DEL-001']);

        ActivityLog::query()->delete();

        $this->delete("/administrasi/monitoring-talent/{$mt->id}")->assertSessionHasNoErrors();

        $this->assertDatabaseMissing('monitoring_talents', ['employee_id' => 'DEL-001']);
        $this->assertDatabaseMissing('profil_talents', ['employee_id' => 'DEL-001']);
        $this->assertSame(1, ActivityLog::where('module', 'Monitoring Talent')->where('action', 'Hapus')->count());
        $this->assertSame(0, ActivityLog::where('module', 'Profil Talent')->count());
    }

    public function test_destroy_all_from_monitoring_talent_clears_both_tables(): void
    {
        MonitoringTalent::withoutActivityLogging(function () {
            MonitoringTalent::create([
                'no' => 1,
                'employee_id' => 'ALL-001',
                'employee_name' => 'BULK DELETE 1',
                'kategori' => 'TALENT ESTATE TAHUN 2026',
            ]);
        });

        $this->assertGreaterThan(0, MonitoringTalent::count());
        $this->assertGreaterThan(0, ProfilTalent::count());

        ActivityLog::query()->delete();

        $this->delete('/administrasi/monitoring-talent/destroy-all')->assertSessionHasNoErrors();

        $this->assertSame(0, MonitoringTalent::count());
        $this->assertSame(0, ProfilTalent::count());
        $this->assertSame(1, ActivityLog::where('module', 'Monitoring Talent')->where('action', 'Hapus')->count());
        $this->assertSame(0, ActivityLog::where('module', 'Profil Talent')->count());
    }

    public function test_destroy_all_from_profil_talent_clears_both_tables(): void
    {
        ProfilTalent::withoutActivityLogging(function () {
            ProfilTalent::create([
                'no' => 1,
                'employee_id' => 'ALL-002',
                'nama' => 'BULK DELETE 2',
                'talent' => 'Estate',
            ]);
        });

        $this->assertGreaterThan(0, MonitoringTalent::count());
        $this->assertGreaterThan(0, ProfilTalent::count());

        ActivityLog::query()->delete();

        $this->delete('/administrasi/profil-talent/destroy-all')->assertSessionHasNoErrors();

        $this->assertSame(0, MonitoringTalent::count());
        $this->assertSame(0, ProfilTalent::count());
        $this->assertSame(1, ActivityLog::where('module', 'Profil Talent')->where('action', 'Hapus Semua')->count());
        $this->assertSame(0, ActivityLog::where('module', 'Monitoring Talent')->count());
    }
}
