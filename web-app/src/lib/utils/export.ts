/**
 * Export utilities for JSON and CSV downloads
 */

export function exportToJSON(data: any, filename: string): void {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    downloadBlob(blob, filename.endsWith('.json') ? filename : `${filename}.json`);
}

export function exportToCSV(data: Record<string, any>[], filename: string): void {
    if (!data || data.length === 0) {
        console.warn('No data to export');
        return;
    }

    const headers = Object.keys(data[0]);
    const csvRows = [
        headers.join(','),
        ...data.map(row =>
            headers.map(h => {
                const value = row[h];
                // Handle strings with commas or quotes
                if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
                    return `"${value.replace(/"/g, '""')}"`;
                }
                return value ?? '';
            }).join(',')
        ),
    ];

    const csv = csvRows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

function downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

/**
 * Format run results for CSV export
 */
export function formatRunResultsForCSV(results: any[]): Record<string, any>[] {
    return results.map(r => ({
        testId: r.testId || '',
        operationId: r.operationId || '',
        method: r.request?.method || r.method || '',
        path: r.request?.url || r.path || '',
        status: r.passed ? 'passed' : (r.error ? 'error' : 'failed'),
        statusCode: r.statusCode || r.response?.status || '',
        duration: r.durationMs || r.duration || 0,
        error: r.error || '',
    }));
}

/**
 * Format run summary for export
 */
export function formatRunSummaryForExport(run: any): Record<string, any> {
    return {
        runId: run.runId,
        specId: run.specId,
        specTitle: run.specTitle || '',
        environment: run.envName,
        status: run.status || 'completed',
        total: run.total,
        passed: run.passed,
        failed: run.failed,
        errors: run.errors,
        successRate: run.total > 0 ? ((run.passed / run.total) * 100).toFixed(2) + '%' : '0%',
        startedAt: run.startedAt,
        finishedAt: run.finishedAt || '',
        duration: run.duration || 0,
    };
}
