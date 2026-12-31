/**
 * OpenRouter LLM Provider
 * 
 * Implementation of LlmProvider using OpenRouter's unified API.
 * OpenRouter provides access to multiple models from different providers
 * through a single API (Claude, GPT-4, Llama, Mistral, etc.)
 * 
 * Uses the OpenAI SDK since OpenRouter is OpenAI-compatible.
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
 * OpenRouter API base URL
 */
const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

/**
 * Default model for OpenRouter
 */
const DEFAULT_OPENROUTER_MODEL = 'meta-llama/llama-3.1-8b-instruct:free';

/**
 * Popular OpenRouter models
 */
export const OPENROUTER_MODELS = {
    // Free tier models
    LLAMA_3_1_8B_FREE: 'meta-llama/llama-3.1-8b-instruct:free',
    GEMMA_2_9B_FREE: 'google/gemma-2-9b-it:free',
    QWEN_2_5_7B_FREE: 'qwen/qwen-2.5-7b-instruct:free',

    // Paid tier models
    CLAUDE_3_5_SONNET: 'anthropic/claude-3.5-sonnet',
    CLAUDE_3_OPUS: 'anthropic/claude-3-opus',
    GPT_4_TURBO: 'openai/gpt-4-turbo',
    GPT_4O: 'openai/gpt-4o',
    LLAMA_3_1_70B: 'meta-llama/llama-3.1-70b-instruct',
    MISTRAL_LARGE: 'mistralai/mistral-large',
    GEMINI_PRO: 'google/gemini-pro-1.5',
} as const;

export class OpenRouterProvider implements LlmProvider {
    readonly providerType = 'openrouter' as const;
    readonly model: string;

    private client: OpenAI | null = null;
    private config: LlmProviderConfig;

    constructor(config: LlmProviderConfig) {
        this.config = config;
        this.model = config.model || DEFAULT_OPENROUTER_MODEL;

        if (config.apiKey) {
            this.client = new OpenAI({
                apiKey: config.apiKey,
                baseURL: config.baseUrl || OPENROUTER_BASE_URL,
                timeout: config.timeout || 60000,
                defaultHeaders: {
                    'HTTP-Referer': 'https://swagger-ai-agent.local', // Required by OpenRouter
                    'X-Title': 'Swagger AI Agent',
                },
            });
        }
    }

    isConfigured(): boolean {
        return !!this.client && !!this.config.apiKey;
    }

    async complete(options: CompletionOptions): Promise<CompletionResponse> {
        if (!this.client) {
            throw new LlmError('OpenRouter client not configured', 'openrouter', 'NOT_CONFIGURED');
        }

        try {
            logger.info('OpenRouter: Sending completion request', {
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

            logger.info('OpenRouter: Completion successful', {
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
            logger.error('OpenRouter: Completion failed', { error: error.message });
            throw new LlmError(
                `OpenRouter completion failed: ${error.message}`,
                'openrouter',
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
                'Failed to parse JSON response from OpenRouter',
                'openrouter',
                'JSON_PARSE_ERROR'
            );
        }
    }
}

export default OpenRouterProvider;
