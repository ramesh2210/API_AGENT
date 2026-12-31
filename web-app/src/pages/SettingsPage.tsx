import { Sun, Moon, Monitor, Clock, Calendar, Info, Palette } from 'lucide-react';
import { useTheme, usePreferences } from '@/hooks/use-theme';
import type { Theme, DateFormat } from '@/lib/stores/theme.store';

export default function SettingsPage() {
    const { theme, setTheme, isDark } = useTheme();
    const { dateFormat, defaultTimeout, setDateFormat, setDefaultTimeout } = usePreferences();

    const themeOptions: { value: Theme; label: string; icon: typeof Sun }[] = [
        { value: 'light', label: 'Light', icon: Sun },
        { value: 'dark', label: 'Dark', icon: Moon },
        { value: 'system', label: 'System', icon: Monitor },
    ];

    const dateFormatOptions: { value: DateFormat; label: string; example: string }[] = [
        { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY', example: '12/14/2024' },
        { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY', example: '14/12/2024' },
        { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD', example: '2024-12-14' },
    ];

    return (
        <div className="space-y-6 max-w-2xl">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
                <p className="text-slate-500 dark:text-slate-400 mt-1">
                    Customize your experience
                </p>
            </div>

            {/* Theme Section */}
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
                        <Palette className="h-5 w-5 text-white" />
                    </div>
                    <div>
                        <h2 className="font-semibold text-slate-900 dark:text-white">Appearance</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Choose your theme preference</p>
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                    {themeOptions.map((option) => {
                        const Icon = option.icon;
                        const isSelected = theme === option.value;
                        return (
                            <button
                                key={option.value}
                                onClick={() => setTheme(option.value)}
                                className={`flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-all ${isSelected
                                        ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/20'
                                        : 'border-slate-200 dark:border-slate-600 hover:border-slate-300 dark:hover:border-slate-500'
                                    }`}
                            >
                                <Icon className={`h-6 w-6 ${isSelected ? 'text-violet-600 dark:text-violet-400' : 'text-slate-500 dark:text-slate-400'}`} />
                                <span className={`text-sm font-medium ${isSelected ? 'text-violet-600 dark:text-violet-400' : 'text-slate-700 dark:text-slate-300'}`}>
                                    {option.label}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Date Format Section */}
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center">
                        <Calendar className="h-5 w-5 text-white" />
                    </div>
                    <div>
                        <h2 className="font-semibold text-slate-900 dark:text-white">Date Format</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">How dates are displayed</p>
                    </div>
                </div>

                <div className="space-y-2">
                    {dateFormatOptions.map((option) => (
                        <label
                            key={option.value}
                            className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all ${dateFormat === option.value
                                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                    : 'border-slate-200 dark:border-slate-600 hover:border-slate-300 dark:hover:border-slate-500'
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <input
                                    type="radio"
                                    name="dateFormat"
                                    value={option.value}
                                    checked={dateFormat === option.value}
                                    onChange={() => setDateFormat(option.value)}
                                    className="w-4 h-4 text-blue-600"
                                />
                                <span className="font-medium text-slate-700 dark:text-slate-300">{option.label}</span>
                            </div>
                            <span className="text-sm text-slate-500 dark:text-slate-400">{option.example}</span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Default Timeout Section */}
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
                        <Clock className="h-5 w-5 text-white" />
                    </div>
                    <div>
                        <h2 className="font-semibold text-slate-900 dark:text-white">Default Timeout</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Default API request timeout in seconds</p>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <input
                        type="range"
                        min="5"
                        max="120"
                        step="5"
                        value={defaultTimeout}
                        onChange={(e) => setDefaultTimeout(Number(e.target.value))}
                        className="flex-1 h-2 bg-slate-200 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer"
                    />
                    <div className="w-20 px-3 py-2 bg-slate-100 dark:bg-slate-700 rounded-lg text-center">
                        <span className="font-mono font-medium text-slate-900 dark:text-white">{defaultTimeout}s</span>
                    </div>
                </div>
            </div>

            {/* About Section */}
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-slate-500 to-slate-600 flex items-center justify-center">
                        <Info className="h-5 w-5 text-white" />
                    </div>
                    <div>
                        <h2 className="font-semibold text-slate-900 dark:text-white">About</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Application information</p>
                    </div>
                </div>

                <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Version</span>
                        <span className="font-medium text-slate-900 dark:text-white">0.1.0</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Build</span>
                        <span className="font-medium text-slate-900 dark:text-white">Phase 7</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Framework</span>
                        <span className="font-medium text-slate-900 dark:text-white">React + Vite</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
