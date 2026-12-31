import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import LoadingSpinner from './components/common/LoadingSpinner';
import ErrorBoundary from './components/common/ErrorBoundary';

// Lazy load pages for better performance
const HomePage = lazy(() => import('./pages/HomePage'));
const SpecsPage = lazy(() => import('./pages/SpecsPage'));
const SpecDetailPage = lazy(() => import('./pages/SpecDetailPage'));
const EnvironmentsPage = lazy(() => import('./pages/EnvironmentsPage'));
const ExecutionPage = lazy(() => import('./pages/ExecutionPage'));
const ChainingPage = lazy(() => import('./pages/ChainingPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const RunReportPage = lazy(() => import('./pages/RunReportPage'));
const TestGenPage = lazy(() => import('./pages/TestGenPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function App() {
    return (
        <ErrorBoundary>
            <AppLayout>
                <Suspense fallback={<LoadingSpinner text="Loading..." />}>
                    <Routes>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/specs" element={<SpecsPage />} />
                        <Route path="/specs/:specId" element={<SpecDetailPage />} />
                        <Route path="/environments" element={<EnvironmentsPage />} />
                        <Route path="/execute" element={<ExecutionPage />} />
                        <Route path="/chaining" element={<ChainingPage />} />
                        <Route path="/reports" element={<ReportsPage />} />
                        <Route path="/reports/:runId" element={<RunReportPage />} />
                        <Route path="/test-generation" element={<TestGenPage />} />
                        <Route path="/settings" element={<SettingsPage />} />
                    </Routes>
                </Suspense>
            </AppLayout>
        </ErrorBoundary>
    );
}

export default App;
