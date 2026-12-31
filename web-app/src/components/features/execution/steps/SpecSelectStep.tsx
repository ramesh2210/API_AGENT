import { FileText, Search } from 'lucide-react';
import { useSpecs } from '@/hooks/use-specs';
import { useWizard } from '@/hooks/use-execution';

export default function SpecSelectStep() {
    const { specs, loading } = useSpecs();
    const { specId, setSpecId } = useWizard();

    if (loading) {
        return <div className="text-center py-8">Loading specifications...</div>;
    }

    if (specs.length === 0) {
        return (
            <div className="text-center py-8">
                <p className="text-slate-500">No specifications available. Please upload a spec first.</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">Select Specification</h3>
            <p className="text-sm text-slate-500">Choose the API specification to test</p>

            <div className="grid gap-3 mt-6">
                {specs.map((spec) => (
                    <button
                        key={spec.specId}
                        onClick={() => setSpecId(spec.specId)}
                        className={`flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all ${specId === spec.specId
                                ? 'border-blue-500 bg-blue-50'
                                : 'border-slate-200 hover:border-slate-300'
                            }`}
                    >
                        <div className={`p-2 rounded-lg ${specId === spec.specId ? 'bg-blue-100' : 'bg-slate-100'}`}>
                            <FileText className={`h-5 w-5 ${specId === spec.specId ? 'text-blue-600' : 'text-slate-500'}`} />
                        </div>
                        <div className="flex-1">
                            <h4 className="font-medium text-slate-900">{spec.title}</h4>
                            <p className="text-sm text-slate-500">
                                Version {spec.version} • {spec.operationCount} operations
                            </p>
                        </div>
                        {specId === spec.specId && (
                            <div className="w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                                <span className="text-white text-xs">✓</span>
                            </div>
                        )}
                    </button>
                ))}
            </div>
        </div>
    );
}
