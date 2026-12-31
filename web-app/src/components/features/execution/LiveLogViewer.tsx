import { useEffect, useRef } from 'react';
import { CheckCircle, XCircle, AlertCircle, Clock, Copy } from 'lucide-react';
import type { LogEntry } from '@/types/execution.types';

interface LiveLogViewerProps {
    logs: LogEntry[];
    isRunning: boolean;
}

const levelIcons: Record<string, { icon: any; color: string }> = {
    info: { icon: Clock, color: 'text-blue-500' },
    success: { icon: CheckCircle, color: 'text-green-500' },
    error: { icon: XCircle, color: 'text-red-500' },
    warning: { icon: AlertCircle, color: 'text-amber-500' },
};

export default function LiveLogViewer({ logs, isRunning }: LiveLogViewerProps) {
    const containerRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom
    useEffect(() => {
        if (containerRef.current) {
            containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
    }, [logs]);

    const copyLogs = () => {
        const text = logs.map(l => `[${l.timestamp}] ${l.message}`).join('\n');
        navigator.clipboard.writeText(text);
    };

    if (logs.length === 0 && !isRunning) {
        return (
            <div className="bg-slate-900 rounded-lg p-4 text-center">
                <p className="text-slate-400 text-sm">No logs yet. Start a test run to see logs.</p>
            </div>
        );
    }

    return (
        <div className="bg-slate-900 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 bg-slate-800">
                <span className="text-xs font-medium text-slate-400">
                    {isRunning && (
                        <span className="inline-flex items-center gap-1">
                            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                            Live
                        </span>
                    )}
                </span>
                <button
                    onClick={copyLogs}
                    className="p-1 text-slate-400 hover:text-white transition-colors"
                    title="Copy logs"
                >
                    <Copy className="h-4 w-4" />
                </button>
            </div>

            <div
                ref={containerRef}
                className="p-4 max-h-64 overflow-y-auto font-mono text-xs space-y-1"
            >
                {logs.map((log, index) => {
                    const { icon: Icon, color } = levelIcons[log.level] || levelIcons.info;
                    return (
                        <div key={index} className="flex items-start gap-2">
                            <span className="text-slate-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                            <Icon className={`h-4 w-4 flex-shrink-0 ${color}`} />
                            <span className={`${log.level === 'error' ? 'text-red-400' :
                                    log.level === 'success' ? 'text-green-400' :
                                        log.level === 'warning' ? 'text-amber-400' :
                                            'text-slate-300'
                                }`}>
                                {log.message}
                            </span>
                        </div>
                    );
                })}
                {isRunning && (
                    <div className="flex items-center gap-2 text-slate-400">
                        <span className="animate-pulse">▊</span>
                    </div>
                )}
            </div>
        </div>
    );
}
