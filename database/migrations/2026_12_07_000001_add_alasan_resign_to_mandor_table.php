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
            if (! Schema::hasColumn('mandor', 'tanggal_resign')) {
                $table->string('tanggal_resign')->nullable()->after('status');
            }
            if (! Schema::hasColumn('mandor', 'alasan_resign')) {
                $table->text('alasan_resign')->nullable()->after('tanggal_resign');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('mandor', function (Blueprint $table) {
            if (Schema::hasColumn('mandor', 'alasan_resign')) {
                $table->dropColumn('alasan_resign');
            }
        });
    }
};
