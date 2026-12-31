import type { HttpMethod } from '@/types/spec.types';

const methodColors: Record<HttpMethod, { bg: string; text: string }> = {
    get: { bg: 'bg-green-100', text: 'text-green-700' },
    post: { bg: 'bg-blue-100', text: 'text-blue-700' },
    put: { bg: 'bg-amber-100', text: 'text-amber-700' },
    delete: { bg: 'bg-red-100', text: 'text-red-700' },
    patch: { bg: 'bg-purple-100', text: 'text-purple-700' },
    options: { bg: 'bg-slate-100', text: 'text-slate-700' },
    head: { bg: 'bg-slate-100', text: 'text-slate-700' },
};

interface MethodBadgeProps {
    method: HttpMethod | string | undefined | null;
    className?: string;
}

export default function MethodBadge({ method, className = '' }: MethodBadgeProps) {
    const safeMethod = method || 'get';
    const normalizedMethod = safeMethod.toLowerCase() as HttpMethod;
    const colors = methodColors[normalizedMethod] || { bg: 'bg-slate-100', text: 'text-slate-700' };

    return (
        <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold uppercase ${colors.bg} ${colors.text} ${className}`}
        >
            {safeMethod.toUpperCase()}
        </span>
    );
}

