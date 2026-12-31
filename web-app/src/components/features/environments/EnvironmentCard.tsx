import { Settings2, Trash2, Edit2, Globe } from 'lucide-react';
import type { EnvironmentConfig, AuthType } from '@/types/environment.types';

interface EnvironmentCardProps {
    environment: EnvironmentConfig;
    onEdit: (env: EnvironmentConfig) => void;
    onDelete: (envId: string) => void;
}

const authTypeBadges: Record<AuthType, { label: string; color: string }> = {
    none: { label: 'No Auth', color: 'bg-slate-100 text-slate-600' },
    basic: { label: 'Basic', color: 'bg-blue-100 text-blue-700' },
    bearer: { label: 'Bearer', color: 'bg-green-100 text-green-700' },
    apiKey: { label: 'API Key', color: 'bg-purple-100 text-purple-700' },
    oauth2: { label: 'OAuth2', color: 'bg-amber-100 text-amber-700' },
};

export default function EnvironmentCard({ environment, onEdit, onDelete }: EnvironmentCardProps) {
    const authType = environment.authConfig?.type || 'none';
    const badge = authTypeBadges[authType];

    return (
        <div className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-100 rounded-lg">
                        <Settings2 className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-slate-900">{environment.name}</h3>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${badge.color}`}>
                            {badge.label}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-1">
                    <button
                        onClick={() => onEdit(environment)}
                        className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit"
                    >
                        <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                        onClick={() => onDelete(environment.id)}
                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            </div>

            <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
                <Globe className="h-4 w-4" />
                <span className="font-mono text-xs truncate">{environment.baseUrl}</span>
            </div>

            {environment.description && (
                <p className="mt-2 text-sm text-slate-500 line-clamp-2">{environment.description}</p>
            )}
        </div>
    );
}
