<?php

namespace App\Services;

use ZipArchive;

class SpreadsheetReader
{
    /**
     * Read CSV or XLSX file and return array of rows.
     */
    public static function read(string $path, string $extension = ''): array
    {
        if (empty($extension)) {
            $extension = pathinfo($path, PATHINFO_EXTENSION);
        }
        $ext = strtolower($extension);
        if ($ext === 'xlsx') {
            return self::readXlsx($path);
        }

        if ($ext === 'xls' || $ext === 'xml') {
            // Check if it's a Microsoft XML Spreadsheet 2003 (SpreadsheetML)
            $peek = @file_get_contents($path, false, null, 0, 512);
            if ($peek && (str_contains($peek, 'urn:schemas-microsoft-com:office:spreadsheet') || str_contains($peek, '<Workbook'))) {
                return self::readXlsXml($path);
            }
        }

        return self::readCsv($path);
    }

    /**
     * Read CSV with automatic delimiter detection and UTF-8 BOM removal.
     */
    public static function readCsv(string $path): array
    {
        $handle = fopen($path, 'rb');
        if (! $handle) {
            throw new \RuntimeException('File CSV tidak dapat dibuka.');
        }

        $firstLine = fgets($handle);
        if ($firstLine === false) {
            fclose($handle);

            return [];
        }

        // Strip UTF-8 / UTF-16 BOM
        $firstLine = preg_replace('/^(?:\xEF\xBB\xBF|\xFE\xFF|\xFF\xFE)/', '', $firstLine);

        // Detect delimiter
        $delimiters = [',', ';', "\t", '|'];
        $bestDelim = ',';
        $maxCols = 0;
        foreach ($delimiters as $d) {
            $cnt = count(str_getcsv($firstLine, $d, '"', '\\'));
            if ($cnt > $maxCols) {
                $maxCols = $cnt;
                $bestDelim = $d;
            }
        }

        $rows = [];
        $firstRow = array_map([self::class, 'normalizeCsvCell'], str_getcsv($firstLine, $bestDelim, '"', '\\'));
        if (! empty(array_filter($firstRow, fn ($v) => trim((string) $v) !== ''))) {
            $rows[] = $firstRow;
        }

        while (($data = fgetcsv($handle, 0, $bestDelim, '"', '\\')) !== false) {
            if ($data === [null]) {
                continue;
            }
            $normalized = array_map([self::class, 'normalizeCsvCell'], $data);
            if (empty(array_filter($normalized, fn ($v) => trim((string) $v) !== ''))) {
                continue;
            }
            $rows[] = $normalized;
        }

        fclose($handle);

        return $rows;
    }

    /**
     * Ensure CSV cell text is valid UTF-8 (convert Windows-1252/Latin-1 exports from Excel)
     * and normalize non-breaking spaces to regular spaces.
     */
    protected static function normalizeCsvCell(?string $value): string
    {
        if ($value === null || $value === '') {
            return '';
        }

        if (! mb_check_encoding($value, 'UTF-8')) {
            $value = mb_convert_encoding($value, 'UTF-8', 'Windows-1252');
        }

        return str_replace("\xC2\xA0", ' ', $value);
    }

    /**
     * Read XLSX directly via ZipArchive, or fallback to pure-PHP / system unzip
     * if ext-zip (ZipArchive) is not installed in the PHP environment.
     */
    public static function readXlsx(string $path): array
    {
        $zip = null;
        if (class_exists(\ZipArchive::class)) {
            $zipInstance = new \ZipArchive;
            if ($zipInstance->open($path) === true) {
                $zip = $zipInstance;
            }
        }

        $getEntry = function (string $entryName) use ($zip, $path): ?string {
            if ($zip !== null) {
                $content = $zip->getFromName($entryName);
                if ($content !== false) {
                    return $content;
                }
            }

            return self::extractZipEntryFallback($path, $entryName);
        };

        $shared = [];
        if (($xml = $getEntry('xl/sharedStrings.xml')) !== null) {
            $doc = simplexml_load_string($xml);
            if ($doc && isset($doc->si)) {
                foreach ($doc->si as $item) {
                    $shared[] = (string) ($item->t ?? implode('', array_map('strval', $item->r->t ?? [])));
                }
            }
        }

        $sheetXml = null;
        for ($i = 1; $i <= 10; $i++) {
            $sheetXml = $getEntry("xl/worksheets/sheet{$i}.xml");
            if ($sheetXml !== null) {
                break;
            }
        }

        if ($sheetXml === null) {
            if ($zip !== null) {
                $zip->close();
            }
            throw new \RuntimeException('Worksheet Excel tidak ditemukan.');
        }

        $sheet = simplexml_load_string($sheetXml);
        $rows = [];
        $headerWidth = 0;

        if ($sheet && isset($sheet->sheetData->row)) {
            foreach ($sheet->sheetData->row as $xmlRow) {
                $cells = [];
                $maxIdx = -1;
                foreach ($xmlRow->c as $cell) {
                    $ref = (string) $cell['r'];
                    preg_match('/([A-Z]+)/', $ref, $match);
                    $colLetters = $match[1] ?? 'A';
                    $column = 0;
                    foreach (str_split($colLetters) as $letter) {
                        $column = $column * 26 + ord($letter) - 64;
                    }
                    $idx = $column - 1;
                    if ($idx > $maxIdx) {
                        $maxIdx = $idx;
                    }

                    $value = (string) ($cell->v ?? '');
                    if ((string) $cell['t'] === 's') {
                        $value = $shared[(int) $value] ?? $value;
                    } elseif ((string) $cell['t'] === 'inlineStr' && isset($cell->is->t)) {
                        $value = (string) $cell->is->t;
                    }
                    $cells[$idx] = $value;
                }

                if ($maxIdx >= 0) {
                    if ($headerWidth === 0) {
                        $headerWidth = $maxIdx + 1;
                    }
                    $rowWidth = max($headerWidth, $maxIdx + 1);
                    $fullRow = [];
                    for ($c = 0; $c < $rowWidth; $c++) {
                        $fullRow[$c] = $cells[$c] ?? '';
                    }
                    if (! empty(array_filter($fullRow, fn ($v) => trim((string) $v) !== ''))) {
                        $rows[] = $fullRow;
                    }
                }
            }
        }

        if ($zip !== null) {
            $zip->close();
        }

        return $rows;
    }

    /**
     * Fallback extractor for XLSX entries when ZipArchive is unavailable in PHP.
     * Tries system `unzip` first, then pure-PHP Central Directory parser.
     */
    public static function extractZipEntryFallback(string $zipPath, string $targetEntry): ?string
    {
        // Fallback 1: System unzip command
        if (function_exists('shell_exec')) {
            $cmd = 'unzip -p ' . escapeshellarg($zipPath) . ' ' . escapeshellarg($targetEntry) . ' 2>/dev/null';
            $output = @shell_exec($cmd);
            if ($output !== null && $output !== false && strlen($output) > 0) {
                return $output;
            }
        }

        // Fallback 2: Pure PHP Central Directory ZIP parser with gzinflate
        return self::extractZipEntryPurePhp($zipPath, $targetEntry);
    }

    /**
     * Pure-PHP parser that extracts an entry from a standard ZIP file without external extensions.
     */
    public static function extractZipEntryPurePhp(string $zipPath, string $targetEntry): ?string
    {
        $handle = @fopen($zipPath, 'rb');
        if (! $handle) {
            return null;
        }

        $targetEntry = strtolower(trim(str_replace('\\', '/', $targetEntry), '/'));

        // Find EOCD (End of Central Directory) in trailing 64KB
        fseek($handle, 0, SEEK_END);
        $fileSize = ftell($handle);
        $readLen = min($fileSize, 65557);
        fseek($handle, -$readLen, SEEK_END);
        $tail = fread($handle, $readLen);

        $eocdPos = strrpos($tail, "\x50\x4b\x05\x06");
        if ($eocdPos === false) {
            fclose($handle);

            return null;
        }

        $eocdData = unpack('vdisk/vcdDisk/vtotalEntriesDisk/vtotalEntries/VcdSize/VcdOffset', substr($tail, $eocdPos + 4, 18));
        $cdOffset = $eocdData['cdOffset'];
        $totalEntries = $eocdData['totalEntries'];

        fseek($handle, $cdOffset, SEEK_SET);

        for ($i = 0; $i < $totalEntries; $i++) {
            $sig = fread($handle, 4);
            if ($sig !== "\x50\x4b\x01\x02") {
                break;
            }

            $header = fread($handle, 42);
            if (strlen($header) < 42) {
                break;
            }

            $entry = unpack('vverMade/vverNeed/vflag/vmethod/vmodtime/vmoddate/Vcrc/VcompSize/VuncompSize/vnameLen/vextraLen/vcommLen/vdisk/vintAttr/VextAttr/Voffset', $header);
            $fileName = fread($handle, $entry['nameLen']);

            if ($entry['extraLen'] > 0) {
                fseek($handle, $entry['extraLen'], SEEK_CUR);
            }
            if ($entry['commLen'] > 0) {
                fseek($handle, $entry['commLen'], SEEK_CUR);
            }

            $normName = strtolower(trim(str_replace('\\', '/', $fileName), '/'));
            if ($normName === $targetEntry) {
                fseek($handle, $entry['offset'], SEEK_SET);
                $localSig = fread($handle, 4);
                if ($localSig !== "\x50\x4b\x03\x04") {
                    fclose($handle);

                    return null;
                }

                fseek($handle, 22, SEEK_CUR);
                $localLens = unpack('vnameLen/vextraLen', fread($handle, 4));
                fseek($handle, $localLens['nameLen'] + $localLens['extraLen'], SEEK_CUR);

                $data = fread($handle, $entry['compSize']);
                fclose($handle);

                if ($entry['method'] === 0) {
                    return $data;
                }
                if ($entry['method'] === 8) {
                    $uncomp = @gzinflate($data);

                    return $uncomp !== false ? $uncomp : null;
                }

                return null;
            }
        }

        fclose($handle);

        return null;
    }

    /**
     * Parse date string or Excel numeric timestamp into Y-m-d format.
     */
    public static function parseDate($value): ?string
    {
        if ($value === null || trim((string) $value) === '') {
            return null;
        }

        $val = trim((string) $value);

        // Remove invisible unicode characters
        $val = preg_replace('/[\x{200B}-\x{200D}\x{FEFF}\x{2060}\x{00A0}]/u', '', $val);
        $val = trim($val);

        if ($val === '' || strtolower($val) === 'null' || strtolower($val) === 'tbd' || $val === '-') {
            return null;
        }

        // Excel numeric timestamp (e.g. 45000)
        if (is_numeric($val) && (float) $val > 10000 && (float) $val < 70000) {
            return gmdate('Y-m-d', ((int) $val - 25569) * 86400);
        }

        // Discard standalone 4-digit year (e.g. 2026) so strtotime doesn't treat it as 20:26 time
        if (preg_match('/^\d{4}$/', $val)) {
            return null;
        }

        // ISO format: YYYY-MM-DD (optionally followed by time)
        if (preg_match('/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/', $val, $m)) {
            $year = (int) $m[1];
            $month = (int) $m[2];
            $day = (int) $m[3];
            if (checkdate($month, $day, $year)) {
                return sprintf('%04d-%02d-%02d', $year, $month, $day);
            }
        }

        // Indonesian / European format: DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
        if (preg_match('/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/', $val, $m)) {
            $p1 = (int) $m[1];
            $p2 = (int) $m[2];
            $year = (int) $m[3];

            // Prefer DD/MM/YYYY (standard in Indonesia)
            if (checkdate($p2, $p1, $year)) {
                return sprintf('%04d-%02d-%02d', $year, $p2, $p1);
            }
            // Fallback to MM/DD/YYYY if p2 > 12 and p1 <= 12
            if (checkdate($p1, $p2, $year)) {
                return sprintf('%04d-%02d-%02d', $year, $p1, $p2);
            }
        }

        // 2-digit year format: DD/MM/YY
        if (preg_match('/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2})$/', $val, $m)) {
            $day = (int) $m[1];
            $month = (int) $m[2];
            $year = (int) $m[3] + 2000;
            if (checkdate($month, $day, $year)) {
                return sprintf('%04d-%02d-%02d', $year, $month, $day);
            }
        }

        // Indonesian & English month text mapping (e.g. "27 Februari 2026", "27-Feb-2026", "1 Jan 2026")
        $monthMap = [
            'jan' => 1, 'januari' => 1, 'january' => 1,
            'feb' => 2, 'februari' => 2, 'february' => 2,
            'mar' => 3, 'maret' => 3, 'march' => 3,
            'apr' => 4, 'april' => 4,
            'mei' => 5, 'may' => 5,
            'jun' => 6, 'juni' => 6, 'june' => 6,
            'jul' => 7, 'juli' => 7, 'july' => 7,
            'agu' => 8, 'ags' => 8, 'agst' => 8, 'agustus' => 8, 'aug' => 8, 'august' => 8,
            'sep' => 9, 'sept' => 9, 'september' => 9,
            'okt' => 10, 'oktober' => 10, 'oct' => 10, 'october' => 10,
            'nov' => 11, 'nop' => 11, 'november' => 11,
            'des' => 12, 'desember' => 12, 'dec' => 12, 'december' => 12,
        ];

        if (preg_match('/^(\d{1,2})\s*[-\/\s]\s*([a-zA-Z]+)\s*[-\/\s]\s*(\d{4})$/', $val, $m)) {
            $day = (int) $m[1];
            $monStr = strtolower($m[2]);
            $year = (int) $m[3];
            if (isset($monthMap[$monStr])) {
                $month = $monthMap[$monStr];
                if (checkdate($month, $day, $year)) {
                    return sprintf('%04d-%02d-%02d', $year, $month, $day);
                }
            }
        }

        // Text format starting with month name: "Februari 27, 2026" or "Feb 27 2026"
        if (preg_match('/^([a-zA-Z]+)\s*(\d{1,2}),?\s*(\d{4})$/', $val, $m)) {
            $monStr = strtolower($m[1]);
            $day = (int) $m[2];
            $year = (int) $m[3];
            if (isset($monthMap[$monStr])) {
                $month = $monthMap[$monStr];
                if (checkdate($month, $day, $year)) {
                    return sprintf('%04d-%02d-%02d', $year, $month, $day);
                }
            }
        }

        $time = strtotime($val);
        if ($time && date('Y', $time) > 1970 && date('Y', $time) < 2100) {
            return date('Y-m-d', $time);
        }

        return null;
    }

    /**
     * Clean header/text string from invisible unicode characters and normalize whitespace.
     */
    public static function cleanString($str): string
    {
        return strtolower(trim(preg_replace('/[\x{200B}-\x{200D}\x{FEFF}\x{2060}\x{00A0}]/u', '', (string) $str)));
    }

    /**
     * Read Microsoft XML Spreadsheet 2003 (.xls) without any external PHP extensions.
     * Fully compatible with PHP 7.2.
     */
    public static function readXlsXml(string $path): array
    {
        $content = @file_get_contents($path);
        if (! $content) {
            return [];
        }

        // Clean control characters that may invalidate XML
        $cleanContent = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $content);
        $xml = @simplexml_load_string($cleanContent);
        if (! $xml) {
            return [];
        }

        $xml->registerXPathNamespace('ss', 'urn:schemas-microsoft-com:office:spreadsheet');
        $worksheets = $xml->xpath('//ss:Worksheet');
        if (empty($worksheets)) {
            return [];
        }

        $sheet = $worksheets[0];
        $sheet->registerXPathNamespace('ss', 'urn:schemas-microsoft-com:office:spreadsheet');
        $rowsXml = $sheet->xpath('.//ss:Row');

        $rows = [];
        $headerWidth = 0;
        foreach ($rowsXml as $row) {
            $row->registerXPathNamespace('ss', 'urn:schemas-microsoft-com:office:spreadsheet');
            $cells = $row->xpath('.//ss:Cell');
            $rowValues = [];
            $colIdx = 0;
            foreach ($cells as $cell) {
                $attrs = $cell->attributes('urn:schemas-microsoft-com:office:spreadsheet');
                if (isset($attrs['Index'])) {
                    $colIdx = (int) $attrs['Index'] - 1;
                }
                $data = $cell->xpath('.//ss:Data');
                $val = ! empty($data) ? (string) $data[0] : '';
                $rowValues[$colIdx] = $val;
                $colIdx++;
            }

            if (! empty(array_filter($rowValues, fn ($v) => trim((string) $v) !== ''))) {
                $maxKey = max(array_keys($rowValues));
                if ($headerWidth === 0) {
                    $headerWidth = $maxKey + 1;
                }
                $rowWidth = max($headerWidth, $maxKey + 1);
                $fullRow = [];
                for ($i = 0; $i < $rowWidth; $i++) {
                    $fullRow[$i] = $rowValues[$i] ?? '';
                }
                $rows[] = $fullRow;
            }
        }

        return $rows;
    }
}
