import { env } from './src/core/env'; // Ensure env is loaded FIRST
import defaultClient from './src/infrastructure/llm/PayloadBuilderLlmClient';

console.log('--- LLM Status Check ---');
console.log('NODE_ENV:', process.env.NODE_ENV);
console.log('LLM_PROVIDER:', process.env.LLM_PROVIDER);
console.log('GROQ_API_KEY:', process.env.GROQ_API_KEY ? '******' + process.env.GROQ_API_KEY.slice(-4) : 'Not Set');

const available = defaultClient.isLlmAvailable();
console.log('isLlmAvailable():', available);

if (available) {
    console.log('Provider Info:', defaultClient.getProviderInfo());
} else {
    console.log('LLM is NOT available.');
}

// Force re-init to be sure (in case import order mattered)
try {
    defaultClient.initializeFromEnv();
    console.log('Re-initialized. Available:', defaultClient.isLlmAvailable());
} catch (e) {
    console.log('Re-init failed:', e);
}
