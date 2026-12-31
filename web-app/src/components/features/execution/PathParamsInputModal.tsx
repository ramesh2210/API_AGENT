import React, { useState, useEffect } from 'react';
import { X, AlertCircle, Sparkles, CheckCircle } from 'lucide-react';

interface PathParam {
  name: string;
  description?: string;
  llmSuggestion?: string;
  required: boolean;
}

interface PathParamsInputModalProps {
  operationPath: string;
  operationSummary?: string;
  missingParams: PathParam[];
  onConfirm: (values: Record<string, string>) => void;
  onCancel: () => void;
}

export const PathParamsInputModal: React.FC<PathParamsInputModalProps> = ({
  operationPath,
  operationSummary,
  missingParams,
  onConfirm,
  onCancel,
}) => {
  // Initialize with LLM suggestions as defaults
  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    missingParams.forEach(param => {
      initial[param.name] = param.llmSuggestion || '';
    });
    return initial;
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleChange = (paramName: string, value: string) => {
    setValues(prev => ({
      ...prev,
      [paramName]: value
    }));
    // Clear error when user types
    if (errors[paramName]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[paramName];
        return newErrors;
      });
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    
    missingParams.forEach(param => {
      if (param.required && !values[param.name]?.trim()) {
        newErrors[param.name] = `${param.name} is required`;
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleConfirm = () => {
    if (validate()) {
      onConfirm(values);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      handleConfirm();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl bg-white rounded-lg shadow-xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-5 h-5 text-amber-500" />
              <h2 className="text-xl font-semibold text-gray-900">Path Parameters Required</h2>
            </div>
            {operationSummary && (
              <p className="text-sm text-gray-600 mb-2">{operationSummary}</p>
            )}
            <code className="text-xs bg-gray-100 px-2 py-1 rounded text-gray-700 font-mono">
              {operationPath}
            </code>
          </div>
          <button
            onClick={onCancel}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto px-6 py-4">
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-blue-600 mt-0.5" />
              <div className="text-sm text-blue-800">
                <strong>AI Suggestions Provided:</strong> Default values below are suggested by AI based on the operation context. You can edit them as needed.
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {missingParams.map((param) => (
              <div key={param.name} className="space-y-2">
                <label className="block">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-gray-700">
                      {param.name}
                      {param.required && (
                        <span className="text-red-500 ml-1">*</span>
                      )}
                    </span>
                    {param.llmSuggestion && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-purple-100 text-purple-700 rounded text-xs">
                        <Sparkles className="w-3 h-3" />
                        AI Suggested
                      </span>
                    )}
                  </div>
                  
                  {param.description && (
                    <p className="text-xs text-gray-500 mb-2">{param.description}</p>
                  )}
                  
                  <input
                    type="text"
                    value={values[param.name] || ''}
                    onChange={(e) => handleChange(param.name, e.target.value)}
                    onKeyDown={handleKeyPress}
                    placeholder={`Enter ${param.name}`}
                    className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 ${
                      errors[param.name]
                        ? 'border-red-300 focus:ring-red-500'
                        : param.llmSuggestion
                        ? 'border-purple-300 focus:ring-purple-500 bg-purple-50'
                        : 'border-gray-300 focus:ring-blue-500'
                    }`}
                  />
                  
                  {errors[param.name] && (
                    <p className="text-xs text-red-600 mt-1">{errors[param.name]}</p>
                  )}
                </label>
              </div>
            ))}
          </div>

          <div className="mt-6 p-3 bg-gray-50 rounded-lg border border-gray-200">
            <p className="text-xs text-gray-600">
              <strong>Tip:</strong> Press <kbd className="px-2 py-1 bg-white border rounded text-xs">Ctrl</kbd> + <kbd className="px-2 py-1 bg-white border rounded text-xs">Enter</kbd> to confirm quickly
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t bg-gray-50">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancel Execution
          </button>
          
          <button
            onClick={handleConfirm}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            <CheckCircle className="w-4 h-4" />
            Confirm & Continue
          </button>
        </div>
      </div>
    </div>
  );
};

export default PathParamsInputModal;
