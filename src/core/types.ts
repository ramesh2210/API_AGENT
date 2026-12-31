export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';

export interface SpecSource {
  type: 'url' | 'file' | 'git';
  url?: string;
  path?: string;
  repo?: string;
  ref?: string;
  filePath?: string;
}

export interface ApiResponse<T = any> {
  data?: T;
  error?: {
    message: string;
    statusCode: number;
  };
}
