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
            if (! Schema::hasColumn('mandor', 'teknis')) {
                $table->decimal('teknis', 15, 2)->nullable()->after('hke');
            }
            if (! Schema::hasColumn('mandor', 'non_teknis')) {
                $table->decimal('non_teknis', 15, 2)->nullable()->after('teknis');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('mandor', function (Blueprint $table) {
            $dropCols = [];
            if (Schema::hasColumn('mandor', 'teknis')) {
                $dropCols[] = 'teknis';
            }
            if (Schema::hasColumn('mandor', 'non_teknis')) {
                $dropCols[] = 'non_teknis';
            }
            if (! empty($dropCols)) {
                $table->dropColumn($dropCols);
            }
        });
    }
};
