import type { Operation } from '@/types/spec.types';
import MethodBadge from '@/components/common/MethodBadge';

interface OperationListProps {
    operations: Operation[];
    onSelect?: (operation: Operation) => void;
}

export default function OperationList({ operations, onSelect }: OperationListProps) {
    if (operations.length === 0) {
        return (
            <div className="text-center py-8 text-slate-500">
                No operations found in this specification.
            </div>
        );
    }

    return (
        <div className="divide-y divide-slate-200">
            {operations.map((op) => (
                <div
                    key={op.operationId}
                    onClick={() => onSelect?.(op)}
                    className="flex items-center gap-4 p-4 hover:bg-slate-50 cursor-pointer transition-colors"
                >
                    <MethodBadge method={op.method} />
                    <div className="flex-1 min-w-0">
                        <p className="font-mono text-sm text-slate-900 truncate">{op.path}</p>
                        {op.summary && (
                            <p className="text-sm text-slate-500 truncate">{op.summary}</p>
                        )}
                    </div>
                    {op.tags && op.tags.length > 0 && (
                        <div className="hidden sm:flex gap-1">
                            {op.tags.slice(0, 2).map((tag) => (
                                <span
                                    key={tag}
                                    className="px-2 py-0.5 text-xs bg-slate-100 text-slate-600 rounded"
                                >
                                    {tag}
                                </span>
                            ))}
                            {op.tags.length > 2 && (
                                <span className="px-2 py-0.5 text-xs bg-slate-100 text-slate-600 rounded">
                                    +{op.tags.length - 2}
                                </span>
                            )}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
