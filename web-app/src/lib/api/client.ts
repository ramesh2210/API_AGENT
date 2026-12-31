import axios, { AxiosInstance, AxiosError } from 'axios';
import toast from 'react-hot-toast';

// Extend axios config to support silent option
declare module 'axios' {
    export interface AxiosRequestConfig {
        silent?: boolean;
    }
}

// In development, use relative path so Vite proxy handles CORS
// In production, use the full URL from environment
const API_BASE_URL = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_BASE_URL || '');

export const apiClient: AxiosInstance = axios.create({
    baseURL: `${API_BASE_URL}/api`,
    timeout: 300000, // 5 minutes
    headers: {
        'Content-Type': 'application/json',
    },
});

// UUID generator with fallback for non-secure contexts (HTTP over network IP)
function generateUUID(): string {
    // crypto.randomUUID is only available in secure contexts (HTTPS or localhost)
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    // Fallback implementation for insecure contexts
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

// Request interceptor
apiClient.interceptors.request.use(
    (config) => {
        // Add request ID for tracking
        config.headers['X-Request-ID'] = generateUUID();
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor
apiClient.interceptors.response.use(
    (response) => response,
    (error: AxiosError) => {
        // Skip toast for silent requests (e.g., polling)
        const isSilent = (error.config as any)?.silent;

        if (!isSilent && error.response) {
            const status = error.response.status;
            const errorData = error.response.data as any;
            const message = errorData?.error?.message || 
                           errorData?.message || 
                           errorData?.error ||
                           'An error occurred';
            
            console.error('API Error:', { status, message, data: errorData });

            switch (status) {
                case 400:
                    toast.error(`Validation error: ${message}`);
                    break;
                case 404:
                    toast.error(`Not found: ${message}`);
                    break;
                case 500:
                    toast.error(`Server error: ${message}`);
                    break;
                default:
                    toast.error(message);
            }
        } else if (!isSilent && error.request) {
            console.error('Network error - no response received:', error.message);
            toast.error('Network error. Please check your connection.');
        } else if (!isSilent) {
            console.error('Unexpected error:', error.message, error);
            toast.error('An unexpected error occurred.');
        }

        return Promise.reject(error);
    }
);

export default apiClient;

