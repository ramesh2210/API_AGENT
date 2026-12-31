/**
 * LLM Provider Factory
 * 
 * Creates LLM provider instances based on configuration.
 * Supports Groq, OpenRouter, OpenAI, Ollama, and can be extended.
 */

import {
    LlmProvider,
    LlmProviderType,
    LlmProviderConfig,
    LlmError,
} from './LlmProvider';
import { GroqProvider, GROQ_MODELS } from './GroqProvider';
import { OpenRouterProvider, OPENROUTER_MODELS } from './OpenRouterProvider';
import { OpenAIProvider, OPENAI_MODELS } from './OpenAIProvider';
import { OllamaProvider, OLLAMA_MODELS } from './OllamaProvider';
import logger from '../../logging/Logger';

/**
 * Environment variable names for each provider
 */
export const LLM_ENV_VARS = {
    // Provider selection
    LLM_PROVIDER: 'LLM_PROVIDER',
    LLM_MODEL: 'LLM_MODEL',

    // API Keys
    GROQ_API_KEY: 'GROQ_API_KEY',
    OPENROUTER_API_KEY: 'OPENROUTER_API_KEY',
    OPENAI_API_KEY: 'OPENAI_API_KEY',

    // Optional overrides
    LLM_BASE_URL: 'LLM_BASE_URL',
    LLM_TEMPERATURE: 'LLM_TEMPERATURE',
    LLM_MAX_TOKENS: 'LLM_MAX_TOKENS',
    LLM_TIMEOUT: 'LLM_TIMEOUT',

    // Ollama specific
    OLLAMA_BASE_URL: 'OLLAMA_BASE_URL',
} as const;

/**
 * Get configuration from environment variables
 */
export function getProviderConfigFromEnv(provider: LlmProviderType): LlmProviderConfig {
    const model = process.env[LLM_ENV_VARS.LLM_MODEL];
    const baseUrl = process.env[LLM_ENV_VARS.LLM_BASE_URL];
    const temperature = process.env[LLM_ENV_VARS.LLM_TEMPERATURE];
    const maxTokens = process.env[LLM_ENV_VARS.LLM_MAX_TOKENS];
    const timeout = process.env[LLM_ENV_VARS.LLM_TIMEOUT];

    let apiKey = '';

    switch (provider) {
        case 'groq':
            apiKey = process.env[LLM_ENV_VARS.GROQ_API_KEY] || '';
            break;
        case 'openrouter':
            apiKey = process.env[LLM_ENV_VARS.OPENROUTER_API_KEY] || '';
            break;
        case 'openai':
            apiKey = process.env[LLM_ENV_VARS.OPENAI_API_KEY] || '';
            break;
        case 'ollama':
            apiKey = 'ollama'; // Ollama doesn't need API key
            break;
    }

    return {
        apiKey,
        model,
        baseUrl: provider === 'ollama'
            ? (process.env[LLM_ENV_VARS.OLLAMA_BASE_URL] || baseUrl)
            : baseUrl,
        defaultTemperature: temperature ? parseFloat(temperature) : undefined,
        defaultMaxTokens: maxTokens ? parseInt(maxTokens, 10) : undefined,
        timeout: timeout ? parseInt(timeout, 10) : undefined,
    };
}

/**
 * Create an LLM provider based on type
 */
export function createProvider(
    type: LlmProviderType,
    config?: LlmProviderConfig
): LlmProvider {
    // Use provided config or get from environment
    const providerConfig = config || getProviderConfigFromEnv(type);

    logger.info('Creating LLM provider', {
        type,
        model: providerConfig.model,
        hasApiKey: !!providerConfig.apiKey,
    });

    switch (type) {
        case 'groq':
            return new GroqProvider(providerConfig);
        case 'openrouter':
            return new OpenRouterProvider(providerConfig);
        case 'openai':
            return new OpenAIProvider(providerConfig);
        case 'ollama':
            return new OllamaProvider(providerConfig);
        default:
            throw new LlmError(
                `Unknown LLM provider type: ${type}`,
                type,
                'UNKNOWN_PROVIDER'
            );
    }
}

/**
 * Get the default provider based on environment configuration
 */
export function getDefaultProvider(): LlmProvider | null {
    const providerType = process.env[LLM_ENV_VARS.LLM_PROVIDER] as LlmProviderType;

    if (!providerType) {
        logger.warn('No LLM_PROVIDER configured, LLM features will be disabled');
        return null;
    }

    try {
        const provider = createProvider(providerType);

        if (!provider.isConfigured()) {
            logger.warn(`LLM provider ${providerType} is not properly configured`);
            return null;
        }

        return provider;
    } catch (error: any) {
        logger.error('Failed to create default LLM provider', { error: error.message });
        return null;
    }
}

/**
 * Available models grouped by provider
 */
export const AVAILABLE_MODELS = {
    groq: GROQ_MODELS,
    openrouter: OPENROUTER_MODELS,
    openai: OPENAI_MODELS,
    ollama: OLLAMA_MODELS,
} as const;

/**
 * Get list of available providers
 */
export function getAvailableProviders(): LlmProviderType[] {
    return ['groq', 'openrouter', 'openai', 'ollama'];
}

export default {
    createProvider,
    getDefaultProvider,
    getProviderConfigFromEnv,
    getAvailableProviders,
    AVAILABLE_MODELS,
    LLM_ENV_VARS,
};
