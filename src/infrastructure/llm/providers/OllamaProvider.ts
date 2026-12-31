/**
 * Ollama LLM Provider
 * 
 * Implementation of LlmProvider using local Ollama instance.
 * Ollama allows running LLMs locally (Llama, Mistral, CodeLlama, etc.)
 * 
 * Uses the OpenAI SDK since Ollama supports OpenAI-compatible API.
 */

import OpenAI from 'openai';
import {
    LlmProvider,
    LlmProviderConfig,
    CompletionOptions,
    CompletionResponse,
    LlmError,
} from './LlmProvider';
import logger from '../../logging/Logger';

/**
 * Default Ollama API URL (local)
 */
const DEFAULT_OLLAMA_URL = 'http://localhost:11434/v1';

/**
 * Default model for Ollama
 */
const DEFAULT_OLLAMA_MODEL = 'llama3.2';

/**
 * Popular Ollama models
 */
export const OLLAMA_MODELS = {
    LLAMA_3_2: 'llama3.2',
    LLAMA_3_1: 'llama3.1',
    MISTRAL: 'mistral',
    CODELLAMA: 'codellama',
    GEMMA2: 'gemma2',
    QWEN2_5: 'qwen2.5',
    PHI3: 'phi3',
} as const;

export class OllamaProvider implements LlmProvider {
    readonly providerType = 'ollama' as const;
    readonly model: string;

    private client: OpenAI;
    private config: LlmProviderConfig;

    constructor(config: LlmProviderConfig) {
        this.config = config;
        this.model = config.model || DEFAULT_OLLAMA_MODEL;

        // Ollama doesn't require an API key but OpenAI SDK needs one
        this.client = new OpenAI({
            apiKey: config.apiKey || 'ollama', // Dummy key for local Ollama
            baseURL: config.baseUrl || DEFAULT_OLLAMA_URL,
            timeout: config.timeout || 120000, // Longer timeout for local inference
        });
    }

    isConfigured(): boolean {
        // Ollama is considered configured if we have a base URL
        return true;
    }

    async complete(options: CompletionOptions): Promise<CompletionResponse> {
        try {
            logger.info('Ollama: Sending completion request', {
                model: this.model,
                messageCount: options.messages.length,
                temperature: options.temperature,
            });

            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: options.messages,
                temperature: options.temperature ?? this.config.defaultTemperature ?? 0.7,
                max_tokens: options.maxTokens ?? this.config.defaultMaxTokens ?? 2048,
                top_p: options.topP ?? 1,
                // Note: Ollama may not support response_format, depends on model
                response_format: options.jsonMode ? { type: 'json_object' } : undefined,
            });

            const choice = response.choices[0];
            const content = choice?.message?.content || '';

            logger.info('Ollama: Completion successful', {
                model: response.model,
                finishReason: choice?.finish_reason,
            });

            return {
                content,
                model: response.model,
                usage: response.usage ? {
                    promptTokens: response.usage.prompt_tokens,
                    completionTokens: response.usage.completion_tokens,
                    totalTokens: response.usage.total_tokens,
                } : undefined,
                finishReason: choice?.finish_reason || undefined,
            };
        } catch (error: any) {
            logger.error('Ollama: Completion failed', { error: error.message });
            throw new LlmError(
                `Ollama completion failed: ${error.message}. Is Ollama running?`,
                'ollama',
                error.code,
                error.status
            );
        }
    }

    async generateJson<T = any>(prompt: string, systemPrompt?: string): Promise<T> {
        // For Ollama, we add explicit JSON instructions since not all models
        // support response_format natively
        const jsonSystemPrompt = (systemPrompt || '') +
            '\n\nIMPORTANT: You must respond with valid JSON only. No markdown, no explanations.';

        const messages = [
            { role: 'system' as const, content: jsonSystemPrompt },
            { role: 'user' as const, content: prompt },
        ];

        const response = await this.complete({
            messages,
            temperature: 0.3,
        });

        try {
            // Try to extract JSON from the response (in case there's extra text)
            const jsonMatch = response.content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]) as T;
            }
            return JSON.parse(response.content) as T;
        } catch (parseError) {
            throw new LlmError(
                'Failed to parse JSON response from Ollama',
                'ollama',
                'JSON_PARSE_ERROR'
            );
        }
    }
}

export default OllamaProvider;
