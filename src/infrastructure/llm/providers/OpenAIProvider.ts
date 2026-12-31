/**
 * OpenAI LLM Provider
 * 
 * Implementation of LlmProvider using OpenAI's API.
 * Supports GPT-4, GPT-4 Turbo, GPT-3.5 Turbo, etc.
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
 * Default model for OpenAI
 */
const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

/**
 * Available OpenAI models
 */
export const OPENAI_MODELS = {
    GPT_4O: 'gpt-4o',
    GPT_4O_MINI: 'gpt-4o-mini',
    GPT_4_TURBO: 'gpt-4-turbo',
    GPT_4: 'gpt-4',
    GPT_35_TURBO: 'gpt-3.5-turbo',
} as const;

export class OpenAIProvider implements LlmProvider {
    readonly providerType = 'openai' as const;
    readonly model: string;

    private client: OpenAI | null = null;
    private config: LlmProviderConfig;

    constructor(config: LlmProviderConfig) {
        this.config = config;
        this.model = config.model || DEFAULT_OPENAI_MODEL;

        if (config.apiKey) {
            this.client = new OpenAI({
                apiKey: config.apiKey,
                baseURL: config.baseUrl,
                timeout: config.timeout || 60000,
            });
        }
    }

    isConfigured(): boolean {
        return !!this.client && !!this.config.apiKey;
    }

    async complete(options: CompletionOptions): Promise<CompletionResponse> {
        if (!this.client) {
            throw new LlmError('OpenAI client not configured', 'openai', 'NOT_CONFIGURED');
        }

        try {
            logger.info('OpenAI: Sending completion request', {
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

            logger.info('OpenAI: Completion successful', {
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
            logger.error('OpenAI: Completion failed', { error: error.message });
            throw new LlmError(
                `OpenAI completion failed: ${error.message}`,
                'openai',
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
            temperature: 0.3,
        });

        try {
            return JSON.parse(response.content) as T;
        } catch (parseError) {
            throw new LlmError(
                'Failed to parse JSON response from OpenAI',
                'openai',
                'JSON_PARSE_ERROR'
            );
        }
    }
}

export default OpenAIProvider;
