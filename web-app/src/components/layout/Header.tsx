import { useLocation } from 'react-router-dom';
import { Menu, Bell } from 'lucide-react';
import LlmStatusBadge from '@/components/common/LlmStatusBadge';

const pageTitles: Record<string, string> = {
    '/': 'Dashboard',
    '/specs': 'API Specifications',
    '/environments': 'Environments',
    '/execute': 'Test Execution',
    '/chaining': 'API Chaining',
    '/reports': 'Reports & Analytics',
};

export default function Header() {
    const location = useLocation();
    const title = pageTitles[location.pathname] || 'Swagger AI Agent';

    return (
        <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors">
            <div className="flex h-16 items-center justify-between px-4 sm:px-6">
                {/* Mobile menu button */}
                <button
                    type="button"
                    className="lg:hidden -m-2.5 p-2.5 text-slate-700 dark:text-slate-300"
                >
                    <Menu className="h-6 w-6" />
                </button>

                {/* Page title */}
                <div className="flex-1 lg:flex-none">
                    <h1 className="text-xl font-semibold text-slate-900 dark:text-white transition-colors">{title}</h1>
                </div>

                {/* Right side actions */}
                <div className="flex items-center gap-4">
                    {/* LLM Status Badge */}
                    <LlmStatusBadge />

                    <button
                        type="button"
                        className="relative p-2 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                        <Bell className="h-5 w-5" />
                        <span className="absolute top-1 right-1 h-2 w-2 bg-blue-500 rounded-full" />
                    </button>

                    <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-medium">
                        SA
                    </div>
                </div>
            </div>
        </header>
    );
}
