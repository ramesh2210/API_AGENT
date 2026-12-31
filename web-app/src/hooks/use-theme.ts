import { useThemeStore } from '@/lib/stores/theme.store';
import type { Theme, DateFormat } from '@/lib/stores/theme.store';

export function useTheme() {
    const store = useThemeStore();

    return {
        theme: store.theme,
        resolvedTheme: store.resolvedTheme,
        setTheme: store.setTheme,
        isDark: store.resolvedTheme === 'dark',
    };
}

export function usePreferences() {
    const store = useThemeStore();

    return {
        dateFormat: store.dateFormat,
        defaultTimeout: store.defaultTimeout,
        setDateFormat: store.setDateFormat,
        setDefaultTimeout: store.setDefaultTimeout,
    };
}
