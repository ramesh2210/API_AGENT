import { NavLink } from 'react-router-dom';
import {
    Home,
    FileText,
    Settings2,
    Play,
    BarChart3,
    Zap,
    Code2,
    Link2,
    Settings
} from 'lucide-react';

const navigation = [
    { name: 'Dashboard', href: '/', icon: Home },
    { name: 'Specs', href: '/specs', icon: FileText },
    { name: 'Environments', href: '/environments', icon: Settings2 },
    { name: 'Execute', href: '/execute', icon: Play },
    { name: 'Chaining', href: '/chaining', icon: Link2 },
    { name: 'Test Gen', href: '/test-generation', icon: Code2 },
    { name: 'Reports', href: '/reports', icon: BarChart3 },
];

export default function Sidebar() {
    return (
        <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
            <div className="flex flex-col flex-grow bg-slate-900 pt-5 pb-4 overflow-y-auto">
                {/* Logo */}
                <div className="flex items-center flex-shrink-0 px-4">
                    <Zap className="h-8 w-8 text-blue-500" />
                    <span className="ml-2 text-xl font-bold text-white">
                        Swagger AI Agent
                    </span>
                </div>

                {/* Navigation */}
                <nav className="mt-8 flex-1 px-2 space-y-1">
                    {navigation.map((item) => (
                        <NavLink
                            key={item.name}
                            to={item.href}
                            className={({ isActive }) =>
                                `group flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${isActive
                                    ? 'bg-blue-600 text-white'
                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                                }`
                            }
                        >
                            <item.icon className="mr-3 h-5 w-5 flex-shrink-0" />
                            {item.name}
                        </NavLink>
                    ))}
                </nav>

                {/* Settings Link */}
                <div className="px-2 mb-2">
                    <NavLink
                        to="/settings"
                        className={({ isActive }) =>
                            `group flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${isActive
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                            }`
                        }
                    >
                        <Settings className="mr-3 h-5 w-5 flex-shrink-0" />
                        Settings
                    </NavLink>
                </div>

                {/* Footer */}
                <div className="px-4 py-4 border-t border-slate-800">
                    <p className="text-xs text-slate-500">
                        v0.1.0 • API Testing Made Easy
                    </p>
                </div>
            </div>
        </aside>
    );
}
