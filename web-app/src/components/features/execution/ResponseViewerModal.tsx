import React, { useState } from 'react';
import { X, Copy, CheckCircle2 } from 'lucide-react';
import { ResponseDetails } from '../../../types/execution.types';

interface ResponseViewerModalProps {
  response: ResponseDetails;
  operationInfo?: {
    method: string;
    path: string;
  };
  onClose: () => void;
}

type TabType = 'json' | 'raw' | 'headers' | 'preview';

export const ResponseViewerModal: React.FC<ResponseViewerModalProps> = ({
  response,
  operationInfo,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('json');
  const [copied, setCopied] = useState(false);

  // Determine if preview tab should be shown
  const contentType = response.headers?.['content-type'] as string || '';
  const isHtml = contentType.toLowerCase().includes('text/html');
  const showPreviewTab = isHtml;

  // Format JSON with proper indentation
  const formattedJson = typeof response.body === 'string'
    ? response.body
    : JSON.stringify(response.body, null, 2);

  // Raw response (stringified)
  const rawResponse = typeof response.body === 'string'
    ? response.body
    : JSON.stringify(response.body);

  // Get status color
  const getStatusColor = (status: number) => {
    if (status >= 200 && status < 300) return 'bg-green-100 text-green-800';
    if (status >= 300 && status < 400) return 'bg-blue-100 text-blue-800';
    if (status >= 400 && status < 500) return 'bg-amber-100 text-amber-800';
    return 'bg-red-100 text-red-800';
  };

  const handleCopy = async () => {
    const textToCopy = activeTab === 'json' ? formattedJson : 
                       activeTab === 'raw' ? rawResponse : 
                       activeTab === 'headers' ? JSON.stringify(response.headers, null, 2) : '';
    
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-5xl bg-white rounded-lg shadow-xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold text-gray-900">API Response</h2>
            {operationInfo && (
              <div className="flex items-center gap-2 text-sm">
                <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded font-medium">
                  {operationInfo.method}
                </span>
                <span className="text-gray-600">{operationInfo.path}</span>
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Bar */}
        <div className="flex items-center justify-between px-6 py-3 bg-gray-50 border-b">
          <div className="flex items-center gap-3">
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(response.status)}`}>
              {response.status} {response.statusText || ''}
            </span>
            <span className="text-sm text-gray-600">
              Duration: {response.duration}ms
            </span>
          </div>
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 bg-white border rounded-lg hover:bg-gray-50"
            disabled={activeTab === 'preview'}
          >
            {copied ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b bg-gray-50">
          <button
            onClick={() => setActiveTab('json')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'json'
                ? 'border-blue-500 text-blue-600 bg-white'
                : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
            }`}
          >
            JSON
          </button>
          <button
            onClick={() => setActiveTab('raw')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'raw'
                ? 'border-blue-500 text-blue-600 bg-white'
                : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
            }`}
          >
            Raw
          </button>
          <button
            onClick={() => setActiveTab('headers')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'headers'
                ? 'border-blue-500 text-blue-600 bg-white'
                : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
            }`}
          >
            Headers
          </button>
          {showPreviewTab && (
            <button
              onClick={() => setActiveTab('preview')}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'preview'
                  ? 'border-blue-500 text-blue-600 bg-white'
                  : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
              }`}
            >
              Preview
            </button>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {activeTab === 'json' && (
            <pre className="text-sm font-mono text-gray-800 bg-gray-50 p-4 rounded-lg overflow-x-auto">
              <code>{formattedJson}</code>
            </pre>
          )}

          {activeTab === 'raw' && (
            <pre className="text-sm font-mono text-gray-800 bg-gray-50 p-4 rounded-lg overflow-x-auto whitespace-pre-wrap break-all">
              <code>{rawResponse}</code>
            </pre>
          )}

          {activeTab === 'headers' && (
            <div className="space-y-2">
              {response.headers && Object.entries(response.headers).map(([key, value]) => (
                <div key={key} className="flex items-start gap-4 p-3 bg-gray-50 rounded-lg">
                  <span className="font-medium text-gray-700 min-w-[180px]">{key}:</span>
                  <span className="text-gray-600 break-all">{String(value)}</span>
                </div>
              ))}
              {(!response.headers || Object.keys(response.headers).length === 0) && (
                <p className="text-gray-500 text-center py-8">No headers available</p>
              )}
            </div>
          )}

          {activeTab === 'preview' && isHtml && (
            <div className="w-full h-full min-h-[400px]">
              <iframe
                srcDoc={typeof response.body === 'string' ? response.body : JSON.stringify(response.body)}
                className="w-full h-full border rounded-lg"
                sandbox="allow-same-origin"
                title="HTML Preview"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
