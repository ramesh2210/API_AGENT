/**
 * LLM Provider Interface
 * 
 * Defines the contract for LLM providers (Groq, OpenRouter, OpenAI, etc.)
 * All providers must implement this interface for consistent usage.
 */

/**
 * Message format for chat completions
 */
export interface ChatMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

/**
 * Options for LLM completion requests
 */
export interface CompletionOptions {
    messages: ChatMessage[];
    temperature?: number;
    maxTokens?: number;
    topP?: number;
    jsonMode?: boolean;
}

/**
 * Response from LLM completion
 */
export interface CompletionResponse {
    content: string;
    model: string;
    usage?: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
    };
    finishReason?: string;
}

/**
 * Configuration for LLM providers
 */
export interface LlmProviderConfig {
    apiKey: string;
    model?: string;
    baseUrl?: string;
    defaultTemperature?: number;
    defaultMaxTokens?: number;
    timeout?: number;
}

/**
 * Available LLM provider types
 */
export type LlmProviderType = 'groq' | 'openrouter' | 'openai' | 'ollama' | 'anthropic';

/**
 * LLM Provider Interface
 * 
 * All LLM providers must implement this interface.
 */
export interface LlmProvider {
    /**
     * Provider type identifier
     */
    readonly providerType: LlmProviderType;

    /**
     * Current model being used
     */
    readonly model: string;

    /**
     * Complete a chat conversation
     */
    complete(options: CompletionOptions): Promise<CompletionResponse>;

    /**
     * Generate JSON response from a prompt
     */
    generateJson<T = any>(prompt: string, systemPrompt?: string): Promise<T>;

    /**
     * Check if the provider is properly configured
     */
    isConfigured(): boolean;
}

/**
 * Base error class for LLM operations
 */
export class LlmError extends Error {
    constructor(
        message: string,
        public readonly provider: LlmProviderType,
        public readonly code?: string,
        public readonly statusCode?: number
    ) {
        super(message);
        this.name = 'LlmError';
    }
}

export default LlmProvider;
