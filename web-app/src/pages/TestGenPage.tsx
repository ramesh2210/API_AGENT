import { useState } from 'react';
import { useTestGen } from '@/hooks/use-testgen';
import TestGenForm from '@/components/features/testgen/TestGenForm';
import CodeViewer from '@/components/features/testgen/CodeViewer';
import FeatureFilesTab from '@/components/features/testgen/FeatureFilesTab';
import StepDefinitionsTab from '@/components/features/testgen/StepDefinitionsTab';
import TypeScriptTypesTab from '@/components/features/testgen/TypeScriptTypesTab';
import JavaPojosTab from '@/components/features/testgen/JavaPojosTab';

type GeneratorTab = 'axios' | 'feature' | 'steps' | 'typescript' | 'java';

export default function TestGenPage() {
    const { generatedCode, metadata, generating } = useTestGen();
    const [activeTab, setActiveTab] = useState<GeneratorTab>('axios');

    const tabs: { key: GeneratorTab; label: string; color: string }[] = [
        { key: 'axios', label: 'Axios Tests', color: 'violet' },
        { key: 'feature', label: 'Feature Files', color: 'emerald' },
        { key: 'steps', label: 'Step Definitions', color: 'blue' },
        { key: 'typescript', label: 'TypeScript Types', color: 'cyan' },
        { key: 'java', label: 'Java POJOs', color: 'orange' },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Test Generation</h1>
                <p className="text-slate-500 mt-1">
                    Generate test code, feature files, and types from your OpenAPI specifications
                </p>
            </div>

            {/* Tab Navigation */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4">
                {tabs.map((tab) => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === tab.key
                            ? `bg-${tab.color}-100 text-${tab.color}-700 ring-2 ring-${tab.color}-500`
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            {activeTab === 'axios' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div>
                        <TestGenForm />
                    </div>
                    <div className="lg:min-h-[600px]">
                        <CodeViewer
                            code={generatedCode}
                            metadata={metadata}
                            loading={generating}
                        />
                    </div>
                </div>
            )}

            {activeTab === 'feature' && (
                <FeatureFilesTab />
            )}

            {activeTab === 'steps' && (
                <StepDefinitionsTab />
            )}

            {activeTab === 'typescript' && (
                <TypeScriptTypesTab />
            )}

            {activeTab === 'java' && (
                <JavaPojosTab />
            )}
        </div>
    );
}

