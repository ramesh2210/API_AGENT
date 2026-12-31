import { NavLink } from 'react-router-dom';
import { Home, FileText, Play, Code2, BarChart3, Settings, Link2 } from 'lucide-react';

const navigation = [
    { name: 'Home', href: '/', icon: Home },
    { name: 'Specs', href: '/specs', icon: FileText },
    { name: 'Execute', href: '/execute', icon: Play },
    { name: 'Chain', href: '/chaining', icon: Link2 },
    { name: 'Test Gen', href: '/test-generation', icon: Code2 },
    { name: 'Reports', href: '/reports', icon: BarChart3 },
];

export default function MobileNav() {
    return (
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 z-50 safe-area-bottom">
            <div className="flex items-center justify-around h-16">
                {navigation.map((item) => (
                    <NavLink
                        key={item.name}
                        to={item.href}
                        className={({ isActive }) =>
                            `flex flex-col items-center justify-center gap-1 px-3 py-2 min-w-[64px] transition-colors ${isActive
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                            }`
                        }
                    >
                        {({ isActive }) => (
                            <>
                                <item.icon className={`h-5 w-5 ${isActive ? 'fill-current' : ''}`} />
                                <span className="text-xs font-medium">{item.name}</span>
                            </>
                        )}
                    </NavLink>
                ))}
            </div>
        </nav>
    );
}
