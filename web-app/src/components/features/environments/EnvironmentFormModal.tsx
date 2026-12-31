import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { environmentSchema, type EnvironmentFormData } from '@/lib/schemas/environment.schema';
import { useSpecStore } from '@/lib/stores/spec.store';
import AuthConfigSection from './AuthConfigSection';

interface EnvironmentFormModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: EnvironmentFormData) => Promise<void>;
    initialData?: Partial<EnvironmentFormData>;
    mode: 'create' | 'edit';
    specId?: string;
}

export default function EnvironmentFormModal({
    isOpen,
    onClose,
    onSubmit,
    initialData,
    mode,
    specId,
}: EnvironmentFormModalProps) {
    const { specs } = useSpecStore();

    const {
        register,
        handleSubmit,
        watch,
        setValue,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<EnvironmentFormData>({
        resolver: zodResolver(environmentSchema),
        defaultValues: {
            specId: specId || '',
            name: '',
            description: '',
            baseUrl: '',
            authConfig: { type: 'none' },
            ...initialData,
        },
    });

    useEffect(() => {
        if (specId) {
            setValue('specId', specId);
        }
    }, [specId, setValue]);

    useEffect(() => {
        if (initialData) {
            reset({
                specId: specId || '',
                name: '',
                description: '',
                baseUrl: '',
                authConfig: { type: 'none' },
                ...initialData,
            });
        }
    }, [initialData, specId, reset]);

    const handleFormSubmit = async (data: EnvironmentFormData) => {
        // Ensure specId is set from prop if not in form data
        const submitData = {
            ...data,
            specId: data.specId || specId || '',
        };
        await onSubmit(submitData);
        reset();
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/50" onClick={onClose} />

            {/* Modal */}
            <div className="relative bg-white rounded-xl shadow-xl max-w-xl w-full mx-4 max-h-[90vh] overflow-auto">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-slate-200">
                    <h2 className="text-xl font-semibold text-slate-900">
                        {mode === 'create' ? 'Create Environment' : 'Edit Environment'}
                    </h2>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit(handleFormSubmit)} className="p-6 space-y-6">
                    {/* Hidden specId when passed as prop */}
                    {specId && <input type="hidden" {...register('specId')} value={specId} />}

                    {/* Spec Selector - only show if no specId prop */}
                    {mode === 'create' && !specId && (
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                                Specification *
                            </label>
                            <select
                                {...register('specId')}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                <option value="">Select a specification...</option>
                                {specs.map((spec) => (
                                    <option key={spec.specId} value={spec.specId}>
                                        {spec.title} (v{spec.version})
                                    </option>
                                ))}
                            </select>
                            {errors.specId && (
                                <p className="mt-1 text-sm text-red-600">{errors.specId.message}</p>
                            )}
                        </div>
                    )}

                    {/* Name */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                            Environment Name *
                        </label>
                        <input
                            type="text"
                            {...register('name')}
                            placeholder="e.g. Development, Staging, Production"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        {errors.name && (
                            <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
                        )}
                    </div>

                    {/* Base URL */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                            Base URL *
                        </label>
                        <input
                            type="url"
                            {...register('baseUrl')}
                            placeholder="https://api.example.com"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        {errors.baseUrl && (
                            <p className="mt-1 text-sm text-red-600">{errors.baseUrl.message}</p>
                        )}
                    </div>

                    {/* Description */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                            Description
                        </label>
                        <textarea
                            {...register('description')}
                            rows={2}
                            placeholder="Optional description"
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    {/* Auth Config */}
                    <AuthConfigSection
                        register={register}
                        watch={watch}
                        setValue={setValue}
                        errors={errors}
                    />

                    {/* Footer */}
                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                            disabled={isSubmitting}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                        >
                            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                            {mode === 'create' ? 'Create Environment' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
