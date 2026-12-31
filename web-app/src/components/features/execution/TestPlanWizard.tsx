import { Check } from 'lucide-react';
import { useWizard } from '@/hooks/use-execution';

// Import wizard steps
import SpecSelectStep from './steps/SpecSelectStep';
import EnvironmentSelectStep from './steps/EnvironmentSelectStep';
import OperationSelectStep from './steps/OperationSelectStep';
import ConfigOptionsStep from './steps/ConfigOptionsStep';
import ReviewRunStep from './steps/ReviewRunStep';

const steps = [
    { id: 1, name: 'Select Spec' },
    { id: 2, name: 'Environment' },
    { id: 3, name: 'Operations' },
    { id: 4, name: 'Options' },
    { id: 5, name: 'Review' },
];

interface TestPlanWizardProps {
    onRunStarted: (runId: string) => void;
}

export default function TestPlanWizard({ onRunStarted }: TestPlanWizardProps) {
    const { step, nextStep, prevStep, specId, envName, selectedOperations, executeRun, isRunning, options } = useWizard();
    const dataValid = (options.invalidOverrideOps?.length || 0) === 0;

    const canProceed = () => {
        switch (step) {
            case 1: return !!specId;
            case 2: return !!envName;
            case 3: return selectedOperations.length > 0;
            case 4: return dataValid;
            case 5: return dataValid;
            default: return false;
        }
    };

    const handleRun = async () => {
        const runId = await executeRun();
        if (runId) {
            onRunStarted(runId);
        }
    };

    const renderStep = () => {
        switch (step) {
            case 1: return <SpecSelectStep />;
            case 2: return <EnvironmentSelectStep />;
            case 3: return <OperationSelectStep />;
            case 4: return <ConfigOptionsStep />;
            case 5: return <ReviewRunStep />;
            default: return null;
        }
    };

    return (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {/* Stepper */}
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
                <nav className="flex items-center justify-between">
                    {steps.map((s, index) => (
                        <div key={s.id} className="flex items-center">
                            <div
                                className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium transition-colors ${step > s.id
                                    ? 'bg-green-500 text-white'
                                    : step === s.id
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-200 text-slate-500'
                                    }`}
                            >
                                {step > s.id ? <Check className="h-4 w-4" /> : s.id}
                            </div>
                            <span className={`ml-2 text-sm hidden sm:inline ${step === s.id ? 'font-medium text-slate-900' : 'text-slate-500'
                                }`}>
                                {s.name}
                            </span>
                            {index < steps.length - 1 && (
                                <div className={`w-8 sm:w-16 h-0.5 mx-2 ${step > s.id ? 'bg-green-500' : 'bg-slate-200'
                                    }`} />
                            )}
                        </div>
                    ))}
                </nav>
            </div>

            {/* Step Content */}
            <div className="p-6 min-h-[300px]">
                {renderStep()}
            </div>

            {/* Navigation */}
            <div className="px-6 py-4 border-t border-slate-200 flex justify-between">
                <button
                    onClick={prevStep}
                    disabled={step === 1}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    Previous
                </button>

                {step < 5 ? (
                    <button
                        onClick={nextStep}
                        disabled={!canProceed()}
                        title={step === 4 && !dataValid ? 'Fix the invalid JSON in Request data first' : undefined}
                        className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Next
                    </button>
                ) : (
                    <button
                        onClick={handleRun}
                        disabled={isRunning || !canProceed()}
                        className="px-6 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isRunning ? 'Running...' : '🚀 Run Tests'}
                    </button>
                )}
            </div>
        </div>
    );
}
