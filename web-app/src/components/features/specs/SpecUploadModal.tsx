import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { X, Upload, Link, Loader2 } from 'lucide-react';
import { useSpecStore } from '@/lib/stores/spec.store';

interface SpecUploadModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess?: (specId: string) => void;
}

type TabType = 'file' | 'url';

/** Best-effort read of info.title from JSON or YAML spec text. */
function extractTitle(content: string): string {
    try {
        const parsed = JSON.parse(content);
        if (parsed?.info?.title) return String(parsed.info.title);
    } catch {
        /* not JSON – try YAML below */
    }
    const match = content.match(/^info:\s*\n(?:[ \t]+.*\n)*?[ \t]+title:\s*['"]?([^'"\n]+?)['"]?\s*$/m);
    return match ? match[1].trim() : '';
}

export default function SpecUploadModal({ isOpen, onClose, onSuccess }: SpecUploadModalProps) {
    const [activeTab, setActiveTab] = useState<TabType>('file');
    const [url, setUrl] = useState('');
    const [fileContent, setFileContent] = useState<string | null>(null);
    const [fileName, setFileName] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [specName, setSpecName] = useState('');

    const { uploadSpec, specs } = useSpecStore();

    const nameTaken =
        specName.trim().length > 0 &&
        specs.some((s) => s.title.trim().toLowerCase() === specName.trim().toLowerCase());

    const onDrop = useCallback((acceptedFiles: File[]) => {
        const file = acceptedFiles[0];
        if (file) {
            setFileName(file.name);
            const reader = new FileReader();
            reader.onload = () => {
                const text = reader.result as string;
                setFileContent(text);
                setSpecName(extractTitle(text) || file.name.replace(/\.(ya?ml|json)$/i, ''));
                setError(null);
            };
            reader.onerror = () => {
                setError('Failed to read file');
            };
            reader.readAsText(file);
        }
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'application/json': ['.json'],
            'text/yaml': ['.yaml', '.yml'],
            'application/x-yaml': ['.yaml', '.yml'],
        },
        maxFiles: 1,
    });

    const handleSubmit = async () => {
        setLoading(true);
        setError(null);

        try {
            let result;
            const name = specName.trim() || undefined;
            if (activeTab === 'file' && fileContent) {
                result = await uploadSpec({ type: 'content', content: fileContent, name, fileName: fileName || undefined });
            } else if (activeTab === 'url' && url) {
                result = await uploadSpec({ type: 'url', url, name });
            } else {
                setError('Please provide a file or URL');
                setLoading(false);
                return;
            }

            if (result) {
                onSuccess?.(result.specId);
                handleClose();
            }
        } catch (err: any) {
            setError(err.message || 'Failed to import spec');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        setUrl('');
        setFileContent(null);
        setFileName(null);
        setError(null);
        setSpecName('');
        setActiveTab('file');
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/50" onClick={handleClose} />

            {/* Modal */}
            <div className="relative bg-white rounded-xl shadow-xl max-w-lg w-full mx-4 max-h-[90vh] overflow-auto">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-slate-200">
                    <h2 className="text-xl font-semibold text-slate-900">Upload API Specification</h2>
                    <button onClick={handleClose} className="text-slate-400 hover:text-slate-600">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-200">
                    <button
                        onClick={() => setActiveTab('file')}
                        className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${activeTab === 'file'
                            ? 'text-blue-600 border-b-2 border-blue-600'
                            : 'text-slate-500 hover:text-slate-700'
                            }`}
                    >
                        <Upload className="h-4 w-4 inline-block mr-2" />
                        Upload File
                    </button>
                    <button
                        onClick={() => setActiveTab('url')}
                        className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${activeTab === 'url'
                            ? 'text-blue-600 border-b-2 border-blue-600'
                            : 'text-slate-500 hover:text-slate-700'
                            }`}
                    >
                        <Link className="h-4 w-4 inline-block mr-2" />
                        Enter URL
                    </button>
                </div>

                {/* Content */}
                <div className="p-6">
                    {activeTab === 'file' && (
                        <div
                            {...getRootProps()}
                            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${isDragActive
                                ? 'border-blue-500 bg-blue-50'
                                : fileContent
                                    ? 'border-green-500 bg-green-50'
                                    : 'border-slate-300 hover:border-blue-400'
                                }`}
                        >
                            <input {...getInputProps()} />
                            {fileContent ? (
                                <div className="text-green-600">
                                    <Upload className="h-10 w-10 mx-auto mb-3" />
                                    <p className="font-medium">{fileName}</p>
                                    <p className="text-sm mt-1">Click or drag to replace</p>
                                </div>
                            ) : (
                                <div className="text-slate-500">
                                    <Upload className="h-10 w-10 mx-auto mb-3 text-slate-400" />
                                    <p className="font-medium">Drop your spec file here</p>
                                    <p className="text-sm mt-1">or click to browse</p>
                                    <p className="text-xs mt-3 text-slate-400">
                                        Supports .yaml, .yml, .json
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'url' && (
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                Specification URL
                            </label>
                            <input
                                type="url"
                                value={url}
                                onChange={(e) => setUrl(e.target.value)}
                                placeholder="https://petstore.swagger.io/v2/swagger.json"
                                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                            <p className="mt-2 text-xs text-slate-500">
                                Enter the URL of your Swagger or OpenAPI specification
                            </p>
                        </div>
                    )}

                    {/* Editable display name */}
                    <div className="mt-5">
                        <label htmlFor="spec-name" className="block text-sm font-medium text-slate-700 mb-2">
                            Spec name <span className="font-normal text-slate-400">(optional)</span>
                        </label>
                        <input
                            id="spec-name"
                            type="text"
                            value={specName}
                            onChange={(e) => setSpecName(e.target.value)}
                            maxLength={200}
                            placeholder="Defaults to the title inside the spec"
                            className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <p className={`mt-1.5 text-xs ${nameTaken ? 'text-amber-600' : 'text-slate-500'}`}>
                            {nameTaken
                                ? `"${specName.trim()}" already exists, so it will be saved as "${specName.trim()} (2)" (or the next free number). Edit the name to choose your own.`
                                : 'Shown in lists and dropdowns. Duplicate names get a number suffix automatically.'}
                        </p>
                    </div>

                    {error && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
                            {error}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex justify-end gap-3 p-6 border-t border-slate-200">
                    <button
                        onClick={handleClose}
                        className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                        disabled={loading}
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        disabled={loading || (activeTab === 'file' ? !fileContent : !url)}
                        className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                        {loading ? 'Importing...' : 'Import Spec'}
                    </button>
                </div>
            </div>
        </div>
    );
}
