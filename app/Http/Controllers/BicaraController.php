<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class BicaraController extends Controller
{
    /**
     * Main app shell — serves the React SPA.
     */
    public function index()
    {
        $meta = [
            'flask_api_url' => env('FLASK_API_URL', 'http://localhost:5000'),
            'app_version'   => '1.0.0',
        ];

        return view('app', compact('meta'));
    }

    /**
     * Proxy BigQuery metrics for the Impact Dashboard.
     * Server-side only — BQ credentials never exposed to frontend.
     */
    public function metrics(Request $request)
    {
        try {
            $cacheKey = 'bicaralink_metrics_' . date('Y-m-d-H');
            $metrics  = Cache::remember($cacheKey, 300, function () {
                return $this->fetchBigQueryMetrics();
            });

            return response()->json([
                'success' => true,
                'data'    => $metrics,
            ]);
        } catch (\Exception $e) {
            Log::error('BicaraController::metrics error: ' . $e->getMessage());

            // Return demo data so UI still renders during dev / BQ unavailable
            return response()->json([
                'success' => true,
                'data'    => $this->demoMetrics(),
                'demo'    => true,
            ]);
        }
    }

    /**
     * Recent activity feed (last 20 translation events).
     */
    public function activity(Request $request)
    {
        try {
            $activity = $this->fetchRecentActivity();
            return response()->json(['success' => true, 'data' => $activity]);
        } catch (\Exception $e) {
            Log::error('BicaraController::activity error: ' . $e->getMessage());
            return response()->json(['success' => true, 'data' => $this->demoActivity(), 'demo' => true]);
        }
    }

    /**
     * Chart data — words translated per day for the last N days.
     */
    public function chartData(Request $request)
    {
        $days = min((int) $request->get('days', 7), 30);

        try {
            $data = $this->fetchChartData($days);
            return response()->json(['success' => true, 'data' => $data]);
        } catch (\Exception $e) {
            Log::error('BicaraController::chartData error: ' . $e->getMessage());
            return response()->json(['success' => true, 'data' => $this->demoChartData($days), 'demo' => true]);
        }
    }

    /**
     * Health check endpoint (required by Cloud Run).
     */
    public function health()
    {
        return response()->json([
            'status'    => 'ok',
            'app'       => 'BicaraLink',
            'version'   => '1.0.0',
            'timestamp' => now()->toISOString(),
        ]);
    }

    // ─── Private: BigQuery helpers ──────────────────────────────────────────

    private function fetchBigQueryMetrics(): array
    {
        $projectId  = env('GCP_PROJECT_ID', 'bicaralink-prod');
        $dataset    = 'bicaralink_impact';
        $table      = 'translation_logs';
        $token      = $this->getGcpAccessToken();

        $query = "
            SELECT
                SUM(word_count)                       AS total_words,
                COUNT(DISTINCT session_id)             AS total_sessions,
                COUNTIF(DATE(timestamp) = CURRENT_DATE()) AS sessions_today,
                AVG(confidence_score)                 AS avg_confidence,
                ARRAY_AGG(
                    STRUCT(gesture_type, COUNT(*) AS cnt)
                    ORDER BY cnt DESC LIMIT 5
                )                                     AS top_gestures
            FROM `{$projectId}.{$dataset}.{$table}`
        ";

        $response = Http::withToken($token)
            ->post("https://bigquery.googleapis.com/bigquery/v2/projects/{$projectId}/queries", [
                'query'        => $query,
                'useLegacySql' => false,
                'timeoutMs'    => 10000,
            ]);

        if ($response->failed()) {
            throw new \RuntimeException('BigQuery query failed: ' . $response->body());
        }

        $rows = $response->json('rows', []);
        if (empty($rows)) {
            return $this->demoMetrics();
        }

        $row = $rows[0]['f'];

        return [
            'total_words'    => (int)   ($row[0]['v'] ?? 0),
            'total_sessions' => (int)   ($row[1]['v'] ?? 0),
            'sessions_today' => (int)   ($row[2]['v'] ?? 0),
            'avg_confidence' => (float) ($row[3]['v'] ?? 0),
            'top_gestures'   => array_map(function ($g) {
                $v = $g['v'];
                return [
                    'gesture' => $v['f'][0]['v'] ?? 'Unknown',
                    'count'   => (int) ($v['f'][1]['v'] ?? 0),
                ];
            }, $row[4]['v'] ?? []),
        ];
    }

    private function fetchRecentActivity(): array
    {
        $projectId = env('GCP_PROJECT_ID', 'bicaralink-prod');
        $token     = $this->getGcpAccessToken();

        $query = "
            SELECT session_id, timestamp, gesture_type, confidence_score, word_count
            FROM `{$projectId}.bicaralink_impact.translation_logs`
            ORDER BY timestamp DESC
            LIMIT 20
        ";

        $response = Http::withToken($token)
            ->post("https://bigquery.googleapis.com/bigquery/v2/projects/{$projectId}/queries", [
                'query'        => $query,
                'useLegacySql' => false,
                'timeoutMs'    => 10000,
            ]);

        if ($response->failed()) {
            throw new \RuntimeException('BigQuery activity query failed');
        }

        return array_map(function ($row) {
            $f = $row['f'];
            return [
                'session_id'       => $f[0]['v'] ?? '',
                'timestamp'        => $f[1]['v'] ?? '',
                'gesture_type'     => $f[2]['v'] ?? '',
                'confidence_score' => (float) ($f[3]['v'] ?? 0),
                'word_count'       => (int)   ($f[4]['v'] ?? 0),
            ];
        }, $response->json('rows', []));
    }

    private function fetchChartData(int $days): array
    {
        $projectId = env('GCP_PROJECT_ID', 'bicaralink-prod');
        $token     = $this->getGcpAccessToken();

        $query = "
            SELECT
                DATE(timestamp) AS day,
                SUM(word_count) AS words
            FROM `{$projectId}.bicaralink_impact.translation_logs`
            WHERE timestamp >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL {$days} DAY)
            GROUP BY day
            ORDER BY day ASC
        ";

        $response = Http::withToken($token)
            ->post("https://bigquery.googleapis.com/bigquery/v2/projects/{$projectId}/queries", [
                'query'        => $query,
                'useLegacySql' => false,
                'timeoutMs'    => 10000,
            ]);

        if ($response->failed()) {
            throw new \RuntimeException('BigQuery chart query failed');
        }

        return array_map(function ($row) {
            return [
                'day'   => $row['f'][0]['v'] ?? '',
                'words' => (int) ($row['f'][1]['v'] ?? 0),
            ];
        }, $response->json('rows', []));
    }

    private function getGcpAccessToken(): string
    {
        // In Cloud Run the metadata server provides the token automatically.
        // Locally, GOOGLE_APPLICATION_CREDENTIALS env var is used.
        $cached = Cache::get('gcp_access_token');
        if ($cached) {
            return $cached;
        }

        $response = Http::get('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', [
            'Metadata-Flavor' => 'Google',
        ]);

        if ($response->successful()) {
            $token = $response->json('access_token');
            $ttl   = $response->json('expires_in', 3600) - 60;
            Cache::put('gcp_access_token', $token, $ttl);
            return $token;
        }

        // Fallback: use gcloud CLI token for local development
        $output = shell_exec('gcloud auth print-access-token 2>/dev/null');
        return trim($output ?? '');
    }

    // ─── Demo data (used when BQ is unavailable) ────────────────────────────

    private function demoMetrics(): array
    {
        return [
            'total_words'    => 124592,
            'total_sessions' => 8430,
            'sessions_today' => 843,
            'avg_confidence' => 0.982,
            'top_gestures'   => [
                ['gesture' => 'Terima Kasih', 'count' => 4210],
                ['gesture' => 'Halo',         'count' => 3890],
                ['gesture' => 'Tolong Bantu', 'count' => 2340],
                ['gesture' => 'Air',          'count' => 1870],
                ['gesture' => 'Makan',        'count' => 1540],
            ],
        ];
    }

    private function demoActivity(): array
    {
        $now = now();
        return [
            ['gesture_type' => 'Halo',         'confidence_score' => 0.99, 'word_count' => 1, 'timestamp' => $now->toISOString()],
            ['gesture_type' => 'Tolong Bantu', 'confidence_score' => 0.95, 'word_count' => 2, 'timestamp' => $now->subMinutes(2)->toISOString()],
            ['gesture_type' => 'Air',          'confidence_score' => 0.78, 'word_count' => 1, 'timestamp' => $now->subMinutes(5)->toISOString()],
            ['gesture_type' => 'Terima Kasih', 'confidence_score' => 0.98, 'word_count' => 2, 'timestamp' => $now->subMinutes(12)->toISOString()],
        ];
    }

    private function demoChartData(int $days): array
    {
        $data   = [];
        $base   = [4200, 6100, 5800, 12000, 9400, 13200, 11800, 8900, 7600, 10200,
                   11500, 13400, 9800, 8700, 12100, 14500, 11200, 9300, 10800, 12700,
                   13900, 11600, 10100, 12800, 14200, 13600, 11900, 12300, 15000, 14800];
        for ($i = $days - 1; $i >= 0; $i--) {
            $date   = now()->subDays($i)->format('Y-m-d');
            $label  = now()->subDays($i)->format('D');
            $data[] = ['day' => $date, 'label' => $label, 'words' => $base[$i % count($base)]];
        }
        return $data;
    }
}
