<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('mandor', function (Blueprint $table) {
            if (! Schema::hasColumn('mandor', 'wilayah_kerja')) {
                $table->string('wilayah_kerja')->nullable()->after('region');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('mandor', function (Blueprint $table) {
            if (Schema::hasColumn('mandor', 'wilayah_kerja')) {
                $table->dropColumn('wilayah_kerja');
            }
        });
    }
};
