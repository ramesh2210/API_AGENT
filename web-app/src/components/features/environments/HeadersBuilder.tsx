import { useFieldArray, Control, UseFormRegister } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';

interface HeadersBuilderProps {
    control: Control<any>;
    register: UseFormRegister<any>;
    name: string;
}

const commonHeaders = [
    { key: 'Accept', value: 'application/json' },
    { key: 'Content-Type', value: 'application/json' },
    { key: 'User-Agent', value: 'SwaggerAIAgent/1.0' },
];

export default function HeadersBuilder({ control, register, name }: HeadersBuilderProps) {
    const { fields, append, remove } = useFieldArray({
        control,
        name,
    });

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-slate-900">Default Headers</h3>
                <button
                    type="button"
                    onClick={() => append({ key: '', value: '' })}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded"
                >
                    <Plus className="h-3 w-3" />
                    Add Header
                </button>
            </div>

            {fields.length === 0 ? (
                <div className="text-center py-6 bg-slate-50 rounded-lg">
                    <p className="text-sm text-slate-500 mb-3">No default headers configured</p>
                    <div className="flex flex-wrap justify-center gap-2">
                        {commonHeaders.map((h) => (
                            <button
                                key={h.key}
                                type="button"
                                onClick={() => append(h)}
                                className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg hover:border-blue-300 hover:bg-blue-50"
                            >
                                + {h.key}
                            </button>
                        ))}
                    </div>
                </div>
            ) : (
                <div className="space-y-2">
                    {fields.map((field, index) => (
                        <div key={field.id} className="flex gap-2">
                            <input
                                {...register(`${name}.${index}.key`)}
                                placeholder="Header name"
                                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <input
                                {...register(`${name}.${index}.value`)}
                                placeholder="Header value"
                                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <button
                                type="button"
                                onClick={() => remove(index)}
                                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
