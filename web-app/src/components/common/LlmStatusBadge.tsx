import { useEffect, useState } from 'react';
import { Bot, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { llmApi, LlmStatusResponse } from '@/lib/api/llm.api';

export default function LlmStatusBadge() {
    const [status, setStatus] = useState<LlmStatusResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const data = await llmApi.getStatus();
                setStatus(data);
                setError(false);
            } catch (err) {
                console.error('Failed to fetch LLM status:', err);
                setError(true);
            } finally {
                setLoading(false);
            }
        };

        fetchStatus();

        // Refresh status every 30 seconds
        const interval = setInterval(fetchStatus, 30000);
        return () => clearInterval(interval);
    }, []);

    if (loading) {
        return (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg">
                <Loader2 className="h-4 w-4 text-slate-400 animate-spin" />
                <span className="text-xs text-slate-600">Checking AI...</span>
            </div>
        );
    }

    if (error || !status) {
        return (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg">
                <XCircle className="h-4 w-4 text-red-500" />
                <span className="text-xs font-medium text-red-700">AI Unavailable</span>
            </div>
        );
    }

    if (!status.available || !status.provider) {
        return (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-lg">
                <XCircle className="h-4 w-4 text-amber-500" />
                <span className="text-xs font-medium text-amber-700">AI Not Configured</span>
            </div>
        );
    }

    // Format provider name
    const providerName = status.provider.type.charAt(0).toUpperCase() + status.provider.type.slice(1);

    return (
        <div 
            className="flex items-center gap-2 px-3 py-1.5 bg-green-50 border border-green-200 rounded-lg hover:bg-green-100 transition-colors cursor-default"
            title={`LLM Provider: ${providerName}\nModel: ${status.provider.model}\nStatus: Available`}
        >
            <Bot className="h-4 w-4 text-green-600" />
            <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-green-900">{providerName}</span>
                <span className="text-xs text-green-600">•</span>
                <span className="text-xs text-green-700">{status.provider.model}</span>
                <CheckCircle2 className="h-3 w-3 text-green-500 ml-1" />
            </div>
        </div>
    );
}
