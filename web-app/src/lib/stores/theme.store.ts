import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Theme = 'light' | 'dark' | 'system';
export type DateFormat = 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';

interface UserPreferences {
    theme: Theme;
    dateFormat: DateFormat;
    defaultTimeout: number;
}

interface ThemeState extends UserPreferences {
    // Computed - actual theme being used
    resolvedTheme: 'light' | 'dark';

    // Actions
    setTheme: (theme: Theme) => void;
    setDateFormat: (format: DateFormat) => void;
    setDefaultTimeout: (timeout: number) => void;
}

function getSystemTheme(): 'light' | 'dark' {
    if (typeof window !== 'undefined') {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
}

function applyTheme(theme: 'light' | 'dark') {
    if (typeof document !== 'undefined') {
        const root = document.documentElement;
        root.classList.remove('light', 'dark');
        root.classList.add(theme);
        root.style.colorScheme = theme;
    }
}

export const useThemeStore = create<ThemeState>()(
    persist(
        (set, get) => ({
            theme: 'system',
            dateFormat: 'MM/DD/YYYY',
            defaultTimeout: 30,
            resolvedTheme: getSystemTheme(),

            setTheme: (theme) => {
                const resolvedTheme = theme === 'system' ? getSystemTheme() : theme;
                applyTheme(resolvedTheme);
                set({ theme, resolvedTheme });
            },

            setDateFormat: (dateFormat) => set({ dateFormat }),

            setDefaultTimeout: (defaultTimeout) => set({ defaultTimeout }),
        }),
        {
            name: 'swagger-ai-preferences',
            onRehydrateStorage: () => (state) => {
                if (state) {
                    const resolvedTheme = state.theme === 'system' ? getSystemTheme() : state.theme;
                    applyTheme(resolvedTheme);
                }
            },
        }
    )
);

// Apply the saved theme as soon as the store module loads (rehydration from
// localStorage is synchronous), so a reload never falls back to light.
{
    const { theme } = useThemeStore.getState();
    const resolved = theme === 'system' ? getSystemTheme() : theme;
    applyTheme(resolved);
    if (useThemeStore.getState().resolvedTheme !== resolved) {
        useThemeStore.setState({ resolvedTheme: resolved });
    }
}

// Listen for system theme changes
if (typeof window !== 'undefined') {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        const state = useThemeStore.getState();
        if (state.theme === 'system') {
            const resolvedTheme = e.matches ? 'dark' : 'light';
            applyTheme(resolvedTheme);
            useThemeStore.setState({ resolvedTheme });
        }
    });
}
