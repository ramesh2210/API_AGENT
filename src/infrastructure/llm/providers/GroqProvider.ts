/**
 * Groq LLM Provider
 * 
 * Implementation of LlmProvider using Groq's fast inference API.
 * Supports models: llama-3.3-70b-versatile, llama-3.1-8b-instant, mixtral-8x7b-32768, gemma2-9b-it
 */

import Groq from 'groq-sdk';
import {
    LlmProvider,
    LlmProviderConfig,
    CompletionOptions,
    CompletionResponse,
    LlmError,
} from './LlmProvider';
import logger from '../../logging/Logger';

/**
 * Default model for Groq
 */
const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';

/**
 * Available Groq models
 */
export const GROQ_MODELS = {
    LLAMA_3_3_70B: 'llama-3.3-70b-versatile',
    LLAMA_3_1_8B: 'llama-3.1-8b-instant',
    LLAMA_3_2_90B_VISION: 'llama-3.2-90b-vision-preview',
    MIXTRAL_8X7B: 'mixtral-8x7b-32768',
    GEMMA2_9B: 'gemma2-9b-it',
} as const;

export class GroqProvider implements LlmProvider {
    readonly providerType = 'groq' as const;
    readonly model: string;

    private client: Groq | null = null;
    private config: LlmProviderConfig;

    constructor(config: LlmProviderConfig) {
        this.config = config;
        this.model = config.model || DEFAULT_GROQ_MODEL;

        if (config.apiKey) {
            this.client = new Groq({
                apiKey: config.apiKey,
                timeout: config.timeout || 30000,
            });
        }
    }

    isConfigured(): boolean {
        return !!this.client && !!this.config.apiKey;
    }

    async complete(options: CompletionOptions): Promise<CompletionResponse> {
        if (!this.client) {
            throw new LlmError('Groq client not configured', 'groq', 'NOT_CONFIGURED');
        }

        try {
            logger.info('Groq: Sending completion request', {
                model: this.model,
                messageCount: options.messages.length,
                temperature: options.temperature,
            });

            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: options.messages,
                temperature: options.temperature ?? this.config.defaultTemperature ?? 0.7,
                max_tokens: options.maxTokens ?? this.config.defaultMaxTokens ?? 1024,
                top_p: options.topP ?? 1,
                response_format: options.jsonMode ? { type: 'json_object' } : undefined,
            });

            const choice = response.choices[0];
            const content = choice?.message?.content || '';

            logger.info('Groq: Completion successful', {
                model: response.model,
                finishReason: choice?.finish_reason,
                promptTokens: response.usage?.prompt_tokens,
                completionTokens: response.usage?.completion_tokens,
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
            logger.error('Groq: Completion failed', { error: error.message });
            throw new LlmError(
                `Groq completion failed: ${error.message}`,
                'groq',
                error.code,
                error.status
            );
        }
    }

    async generateJson<T = any>(prompt: string, systemPrompt?: string): Promise<T> {
        const messages = [
            ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
            { role: 'user' as const, content: prompt },
        ];

        const response = await this.complete({
            messages,
            jsonMode: true,
            temperature: 0.8, // Higher temperature for more varied, creative payloads
        });

        try {
            return JSON.parse(response.content) as T;
        } catch (parseError) {
            throw new LlmError(
                'Failed to parse JSON response from Groq',
                'groq',
                'JSON_PARSE_ERROR'
            );
        }
    }
}

export default GroqProvider;
