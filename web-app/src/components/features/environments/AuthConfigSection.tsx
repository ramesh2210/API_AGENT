import { UseFormRegister, UseFormWatch, UseFormSetValue } from 'react-hook-form';
import { Key, Lock, User, KeyRound } from 'lucide-react';
import type { AuthType } from '@/types/environment.types';

interface AuthConfigSectionProps {
    register: UseFormRegister<any>;
    watch: UseFormWatch<any>;
    setValue: UseFormSetValue<any>;
    errors: any;
}

const authTypes: { value: AuthType; label: string; icon: any }[] = [
    { value: 'none', label: 'No Authentication', icon: Lock },
    { value: 'basic', label: 'Basic Auth', icon: User },
    { value: 'bearer', label: 'Bearer Token', icon: Key },
    { value: 'apiKey', label: 'API Key', icon: KeyRound },
];

export default function AuthConfigSection({
    register,
    watch,
    setValue,
    errors
}: AuthConfigSectionProps) {
    const authType = watch('authConfig.type') || 'none';

    return (
        <div className="space-y-4">
            <h3 className="text-sm font-medium text-slate-900">Authentication</h3>

            {/* Auth Type Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {authTypes.map((type) => (
                    <button
                        key={type.value}
                        type="button"
                        onClick={() => setValue('authConfig.type', type.value)}
                        className={`flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-colors ${authType === type.value
                                ? 'border-blue-500 bg-blue-50 text-blue-700'
                                : 'border-slate-200 hover:border-slate-300 text-slate-600'
                            }`}
                    >
                        <type.icon className="h-5 w-5" />
                        <span className="text-xs font-medium">{type.label}</span>
                    </button>
                ))}
            </div>

            {/* Basic Auth Fields */}
            {authType === 'basic' && (
                <div className="space-y-3 p-4 bg-slate-50 rounded-lg">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Username</label>
                        <input
                            type="text"
                            {...register('authConfig.credentials.username')}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter username"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                        <input
                            type="password"
                            {...register('authConfig.credentials.password')}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter password"
                        />
                    </div>
                </div>
            )}

            {/* Bearer Token Field */}
            {authType === 'bearer' && (
                <div className="p-4 bg-slate-50 rounded-lg">
                    <label className="block text-sm font-medium text-slate-700 mb-1">Bearer Token</label>
                    <input
                        type="password"
                        {...register('authConfig.credentials.token')}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Enter bearer token"
                    />
                </div>
            )}

            {/* API Key Fields */}
            {authType === 'apiKey' && (
                <div className="space-y-3 p-4 bg-slate-50 rounded-lg">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Header Name</label>
                        <input
                            type="text"
                            {...register('authConfig.credentials.headerName')}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="e.g. X-API-Key"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">API Key Value</label>
                        <input
                            type="password"
                            {...register('authConfig.credentials.headerValue')}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            placeholder="Enter API key"
                        />
                    </div>
                </div>
            )}

            {errors?.authConfig && (
                <p className="text-sm text-red-600">{errors.authConfig.message}</p>
            )}
        </div>
    );
}
