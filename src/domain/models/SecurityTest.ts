/**
 * Security Test Types and Strategies.
 * Defines types of security tests that can be generated.
 * 
 * Domain layer - pure types, no dependencies.
 */

/**
 * Types of security tests supported.
 */
export type SecurityTestType =
    | 'sql_injection'      // SQL injection attempts
    | 'xss'                // Cross-site scripting
    | 'auth_bypass'        // Authentication bypass
    | 'broken_auth'        // Broken authentication
    | 'sensitive_data'     // Sensitive data exposure
    | 'rate_limit'         // Rate limiting tests
    | 'cors'               // CORS misconfiguration
    | 'header_injection'   // HTTP header injection
    | 'path_traversal'     // Path traversal attacks
    | 'method_tampering';  // HTTP method tampering

/**
 * Security test severity levels.
 */
export type SecuritySeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

/**
 * Security test payload definition.
 */
export interface SecurityPayload {
    /** Type of attack */
    attackType: SecurityTestType;
    /** Original value to replace */
    targetField: string;
    /** Malicious payload to inject */
    payload: string;
    /** Where payload should be injected */
    location: 'query' | 'path' | 'header' | 'body';
    /** Description of the attack */
    description: string;
}

/**
 * Security test case definition.
 */
export interface SecurityTestCase {
    /** Unique test ID */
    id: string;
    /** Operation being tested */
    operationId: string;
    /** HTTP method */
    method: string;
    /** Endpoint path */
    path: string;
    /** Type of security test */
    testType: SecurityTestType;
    /** Severity if vulnerability is found */
    severity: SecuritySeverity;
    /** Test name */
    name: string;
    /** Test description */
    description: string;
    /** Payloads to test */
    payloads: SecurityPayload[];
    /** Expected status codes for passed test (no vulnerability) */
    expectedStatusCodes: number[];
    /** Tags for categorization */
    tags: string[];
}

/**
 * Security test strategy configuration.
 */
export interface SecurityTestStrategy {
    /** Strategy name */
    name: string;
    /** Types of tests to include */
    testTypes: SecurityTestType[];
    /** Enable SQL injection tests */
    includeSqlInjection: boolean;
    /** Enable XSS tests */
    includeXss: boolean;
    /** Enable auth bypass tests */
    includeAuthBypass: boolean;
    /** Enable sensitive data tests */
    includeSensitiveData: boolean;
    /** Enable rate limit tests */
    includeRateLimit: boolean;
    /** Enable CORS tests */
    includeCors: boolean;
    /** Enable header injection tests */
    includeHeaderInjection: boolean;
    /** Enable path traversal tests */
    includePathTraversal: boolean;
}

/**
 * Predefined security strategies.
 */
export const SecurityStrategies = {
    /**
     * Basic strategy: Quick scan for common vulnerabilities.
     */
    basic: {
        name: 'basic',
        testTypes: ['sql_injection', 'xss', 'auth_bypass'] as SecurityTestType[],
        includeSqlInjection: true,
        includeXss: true,
        includeAuthBypass: true,
        includeSensitiveData: false,
        includeRateLimit: false,
        includeCors: false,
        includeHeaderInjection: false,
        includePathTraversal: false,
    } as SecurityTestStrategy,

    /**
     * Standard strategy: Common security tests for most APIs.
     */
    standard: {
        name: 'standard',
        testTypes: ['sql_injection', 'xss', 'auth_bypass', 'sensitive_data', 'cors', 'path_traversal'] as SecurityTestType[],
        includeSqlInjection: true,
        includeXss: true,
        includeAuthBypass: true,
        includeSensitiveData: true,
        includeRateLimit: false,
        includeCors: true,
        includeHeaderInjection: false,
        includePathTraversal: true,
    } as SecurityTestStrategy,

    /**
     * Exhaustive strategy: Full security scan.
     */
    exhaustive: {
        name: 'exhaustive',
        testTypes: [
            'sql_injection', 'xss', 'auth_bypass', 'broken_auth',
            'sensitive_data', 'rate_limit', 'cors', 'header_injection',
            'path_traversal', 'method_tampering'
        ] as SecurityTestType[],
        includeSqlInjection: true,
        includeXss: true,
        includeAuthBypass: true,
        includeSensitiveData: true,
        includeRateLimit: true,
        includeCors: true,
        includeHeaderInjection: true,
        includePathTraversal: true,
    } as SecurityTestStrategy,
};

export default SecurityStrategies;
