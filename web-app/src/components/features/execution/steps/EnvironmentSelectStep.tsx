import { Settings2, Globe, Lock, Key, KeyRound, User } from 'lucide-react';
import { useEnvironments } from '@/hooks/use-environments';
import { useWizard } from '@/hooks/use-execution';

const authIcons: Record<string, any> = {
    none: Lock,
    basic: User,
    bearer: Key,
    apiKey: KeyRound,
};

export default function EnvironmentSelectStep() {
    const { specId, envName, setEnvName } = useWizard();
    const { environments, loading } = useEnvironments(specId);

    if (loading) {
        return <div className="text-center py-8">Loading environments...</div>;
    }

    if (environments.length === 0) {
        return (
            <div className="text-center py-8">
                <p className="text-slate-500">No environments configured for this spec.</p>
                <p className="text-sm text-slate-400 mt-2">Please create an environment first.</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">Choose Environment</h3>
            <p className="text-sm text-slate-500">Select the target environment for testing</p>

            <div className="grid gap-3 mt-6">
                {environments.map((env) => {
                    const AuthIcon = authIcons[env.authConfig?.type || 'none'] || Lock;
                    const isSelected = envName === env.name;

                    return (
                        <button
                            key={env.id}
                            onClick={() => setEnvName(env.name)}
                            className={`flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all ${isSelected
                                    ? 'border-green-500 bg-green-50'
                                    : 'border-slate-200 hover:border-slate-300'
                                }`}
                        >
                            <div className={`p-2 rounded-lg ${isSelected ? 'bg-green-100' : 'bg-slate-100'}`}>
                                <Settings2 className={`h-5 w-5 ${isSelected ? 'text-green-600' : 'text-slate-500'}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="font-medium text-slate-900">{env.name}</h4>
                                <div className="flex items-center gap-2 mt-1">
                                    <Globe className="h-3 w-3 text-slate-400" />
                                    <span className="text-xs font-mono text-slate-500 truncate">{env.baseUrl}</span>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${env.authConfig?.type === 'none'
                                        ? 'bg-slate-100 text-slate-600'
                                        : 'bg-blue-100 text-blue-700'
                                    }`}>
                                    <AuthIcon className="h-3 w-3" />
                                    {env.authConfig?.type || 'none'}
                                </span>
                            </div>
                            {isSelected && (
                                <div className="w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                                    <span className="text-white text-xs">✓</span>
                                </div>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
