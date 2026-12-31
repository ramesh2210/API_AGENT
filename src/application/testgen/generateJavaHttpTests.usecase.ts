import { SpecRepository } from '../../domain/repositories/SpecRepository';
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { Operation } from '../../domain/models/Operation';
import { NotFoundError } from '../../core/errors/NotFoundError';
import logger from '../../infrastructure/logging/Logger';
import { TestGenerationSelection, TestGenerationOptions } from '../../api/dto/testgen.dto';

/**
 * Generate Plain Java HTTP Client Test POJOs
 * 
 * Creates Java test classes using Java 11+ HttpClient
 * Includes POJO models for request/response bodies
 * Good for frameworks like TestNG, JUnit5
 */
export async function generateJavaHttpTests(
  input: {
    specId: string;
    selection: TestGenerationSelection;
    options?: TestGenerationOptions;
  },
  specRepo: SpecRepository
): Promise<{ testCode: string; pojos: Record<string, string>; baseClient: string }> {
  logger.info('Generating Java HttpClient tests', { specId: input.specId });

  const spec = await specRepo.getById(input.specId);
  if (!spec) {
    throw new NotFoundError(`Spec with id ${input.specId} not found`);
  }

  const selectedOps = selectOperations(spec, input.selection);
  if (selectedOps.length === 0) {
    throw new Error('No operations matched the selection criteria');
  }

  // Generate POJOs for request/response models
  const pojos: Record<string, string> = {};
  const testMethods: string[] = [];

  for (const op of selectedOps) {
    // Generate POJO for request body if exists
    if (op.requestBody?.schema) {
      const pojoName = toPascalCase(op.operationId) + 'Request';
      pojos[pojoName] = generatePojo(pojoName, op.requestBody.schema);
    }

    // Generate POJO for response body
    if (op.responses?.['200']?.schema || op.responses?.['201']?.schema) {
      const responseSchema = op.responses['200']?.schema || op.responses['201']?.schema;
      const pojoName = toPascalCase(op.operationId) + 'Response';
      pojos[pojoName] = generatePojo(pojoName, responseSchema);
    }

    // Generate test method
    testMethods.push(generateHttpClientTestMethod(op, spec));
  }

  const testClass = generateHttpClientTestClass(spec, testMethods);
  const baseClient = generateBaseHttpClient(spec);

  return {
    testCode: testClass,
    pojos,
    baseClient
  };
}

/**
 * Generate base HTTP client utility class
 */
function generateBaseHttpClient(spec: NormalizedSpec): string {
  return `package com.testleaf.utils;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

/**
 * Base HTTP Client for API Testing
 * Provides common methods for HTTP requests
 */
public class ApiClient {
    
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;
    private final String baseUrl;
    private String authToken;
    
    public ApiClient(String baseUrl) {
        this.baseUrl = baseUrl;
        this.httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(30))
            .build();
        
        this.objectMapper = new ObjectMapper();
        this.objectMapper.registerModule(new JavaTimeModule());
    }
    
    /**
     * Set Bearer token for authentication
     */
    public void setAuthToken(String token) {
        this.authToken = token;
    }
    
    /**
     * Send GET request
     */
    public <T> HttpResponse<String> get(String path, Map<String, String> queryParams, Class<T> responseType) throws Exception {
        String url = buildUrl(path, queryParams);
        
        HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
            .uri(URI.create(url))
            .timeout(Duration.ofSeconds(30))
            .GET();
        
        addCommonHeaders(requestBuilder);
        
        return httpClient.send(requestBuilder.build(), HttpResponse.BodyHandlers.ofString());
    }
    
    /**
     * Send POST request
     */
    public <T, R> HttpResponse<String> post(String path, T requestBody, Class<R> responseType) throws Exception {
        String url = baseUrl + path;
        String jsonBody = objectMapper.writeValueAsString(requestBody);
        
        HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
            .uri(URI.create(url))
            .timeout(Duration.ofSeconds(30))
            .POST(HttpRequest.BodyPublishers.ofString(jsonBody));
        
        addCommonHeaders(requestBuilder);
        
        return httpClient.send(requestBuilder.build(), HttpResponse.BodyHandlers.ofString());
    }
    
    /**
     * Send PUT request
     */
    public <T, R> HttpResponse<String> put(String path, T requestBody, Class<R> responseType) throws Exception {
        String url = baseUrl + path;
        String jsonBody = objectMapper.writeValueAsString(requestBody);
        
        HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
            .uri(URI.create(url))
            .timeout(Duration.ofSeconds(30))
            .PUT(HttpRequest.BodyPublishers.ofString(jsonBody));
        
        addCommonHeaders(requestBuilder);
        
        return httpClient.send(requestBuilder.build(), HttpResponse.BodyHandlers.ofString());
    }
    
    /**
     * Send DELETE request
     */
    public <T> HttpResponse<String> delete(String path, Class<T> responseType) throws Exception {
        String url = baseUrl + path;
        
        HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
            .uri(URI.create(url))
            .timeout(Duration.ofSeconds(30))
            .DELETE();
        
        addCommonHeaders(requestBuilder);
        
        return httpClient.send(requestBuilder.build(), HttpResponse.BodyHandlers.ofString());
    }
    
    /**
     * Parse response body to POJO
     */
    public <T> T parseResponse(HttpResponse<String> response, Class<T> responseType) throws Exception {
        return objectMapper.readValue(response.body(), responseType);
    }
    
    /**
     * Add common headers to request
     */
    private void addCommonHeaders(HttpRequest.Builder requestBuilder) {
        requestBuilder.header("Content-Type", "application/json");
        requestBuilder.header("Accept", "application/json");
        
        if (authToken != null && !authToken.isEmpty()) {
            requestBuilder.header("Authorization", "Bearer " + authToken);
        }
    }
    
    /**
     * Build URL with query parameters
     */
    private String buildUrl(String path, Map<String, String> queryParams) {
        StringBuilder url = new StringBuilder(baseUrl + path);
        
        if (queryParams != null && !queryParams.isEmpty()) {
            url.append("?");
            queryParams.forEach((key, value) -> 
                url.append(key).append("=").append(value).append("&")
            );
            url.setLength(url.length() - 1); // Remove trailing &
        }
        
        return url.toString();
    }
}
`;
}

/**
 * Generate a complete Java HttpClient test class
 */
function generateHttpClientTestClass(spec: NormalizedSpec, testMethods: string[]): string {
  const className = toPascalCase(spec.title || 'Api') + 'Test';
  
  return `package com.testleaf.tests;

import com.testleaf.utils.ApiClient;
import org.testng.Assert;
import org.testng.annotations.BeforeClass;
import org.testng.annotations.Test;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.Map;

/**
 * Auto-generated Java HttpClient tests for ${spec.title || 'API'}
 * Generated from OpenAPI spec: ${spec.version || 'unknown'}
 * 
 * Framework: TestNG + Java 11+ HttpClient
 */
public class ${className} {
    
    private ApiClient apiClient;
    
    @BeforeClass
    public void setup() {
        // Initialize API client with base URL
        String baseUrl = System.getProperty("api.baseUrl", "${spec.servers?.[0]?.url || 'http://localhost:3000'}");
        apiClient = new ApiClient(baseUrl);
        
        // Optional: Set authentication token
        // String token = System.getProperty("api.token", "your-token-here");
        // apiClient.setAuthToken(token);
    }
    
${testMethods.map(method => '    ' + method.split('\n').join('\n    ')).join('\n\n')}
}
`;
}

/**
 * Generate a single HttpClient test method
 */
function generateHttpClientTestMethod(op: Operation, spec: NormalizedSpec): string {
  const methodName = 'test' + toPascalCase(op.operationId || op.method + op.path.replace(/[\/{}]/g, '_'));
  const method = op.method.toUpperCase();
  const path = op.path;
  
  // Extract parameters
  const pathParams = op.parameters?.filter(p => p.in === 'path') || [];
  const queryParams = op.parameters?.filter(p => p.in === 'query') || [];
  const hasRequestBody = !!op.requestBody;
  const hasResponseBody = !!(op.responses?.['200']?.schema || op.responses?.['201']?.schema);
  
  let methodCode = `@Test(description = "${op.summary || op.description || 'Test ' + op.operationId}")
public void ${methodName}() throws Exception {
    // Arrange`;

  // Build path with parameters
  let actualPath = path;
  if (pathParams.length > 0) {
    methodCode += `\n    // Path parameters`;
    pathParams.forEach(p => {
      const paramValue = p.example || `"example-${p.name}"`;
      methodCode += `\n    String ${p.name} = ${typeof paramValue === 'string' ? `"${paramValue}"` : paramValue};`;
      actualPath = actualPath.replace(`{${p.name}}`, `" + ${p.name} + "`);
    });
    actualPath = `"${actualPath}"`;
  } else {
    actualPath = `"${actualPath}"`;
  }

  // Add query parameters
  if (queryParams.length > 0 && method === 'GET') {
    methodCode += `\n    \n    // Query parameters\n    Map<String, String> queryParams = new HashMap<>();`;
    queryParams.forEach(p => {
      const paramValue = p.example || `value`;
      methodCode += `\n    queryParams.put("${p.name}", "${paramValue}");`;
    });
  }

  // Add request body
  if (hasRequestBody) {
    const requestPojoName = toPascalCase(op.operationId) + 'Request';
    methodCode += `\n    \n    // Request body\n    ${requestPojoName} requestBody = ${requestPojoName}.builder()`;
    
    // Add some sample field setters
    const schema = op.requestBody.schema;
    if (schema?.properties) {
      const props = Object.entries(schema.properties).slice(0, 3); // First 3 properties as example
      props.forEach(([propName, propSchema]: [string, any]) => {
        const sampleValue = getSampleValue(propSchema);
        methodCode += `\n        .${toCamelCase(propName)}(${sampleValue})`;
      });
    }
    methodCode += `\n        .build();`;
  }

  // Act - make HTTP request
  methodCode += `\n    \n    // Act\n    HttpResponse<String> response = `;

  switch (method) {
    case 'GET':
      methodCode += `apiClient.get(${actualPath}, ${queryParams.length > 0 ? 'queryParams' : 'null'}, ${hasResponseBody ? toPascalCase(op.operationId) + 'Response.class' : 'String.class'});`;
      break;
    case 'POST':
      methodCode += `apiClient.post(${actualPath}, ${hasRequestBody ? 'requestBody' : 'null'}, ${hasResponseBody ? toPascalCase(op.operationId) + 'Response.class' : 'String.class'});`;
      break;
    case 'PUT':
      methodCode += `apiClient.put(${actualPath}, ${hasRequestBody ? 'requestBody' : 'null'}, ${hasResponseBody ? toPascalCase(op.operationId) + 'Response.class' : 'String.class'});`;
      break;
    case 'DELETE':
      methodCode += `apiClient.delete(${actualPath}, ${hasResponseBody ? toPascalCase(op.operationId) + 'Response.class' : 'String.class'});`;
      break;
  }

  // Assert
  const expectedStatus = getExpectedStatusCode(op);
  methodCode += `\n    \n    // Assert\n    Assert.assertEquals(response.statusCode(), ${expectedStatus}, "Expected status code ${expectedStatus}");`;

  if (hasResponseBody) {
    const responsePojoName = toPascalCase(op.operationId) + 'Response';
    methodCode += `\n    \n    // Parse and validate response\n    ${responsePojoName} responseBody = apiClient.parseResponse(response, ${responsePojoName}.class);`;
    methodCode += `\n    Assert.assertNotNull(responseBody, "Response body should not be null");`;
    methodCode += `\n    \n    // TODO: Add specific field assertions\n    // Assert.assertNotNull(responseBody.getId(), "ID should not be null");`;
  }

  methodCode += `\n}`;

  return methodCode;
}

/**
 * Generate a Java POJO from JSON schema
 */
function generatePojo(className: string, schema: any): string {
  const properties = schema.properties || {};
  const required = schema.required || [];
  
  let pojoCode = `package com.testleaf.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import lombok.Builder;
import java.time.LocalDateTime;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Auto-generated POJO for ${className}
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ${className} {
    
`;

  // Generate fields
  for (const [propName, propSchema] of Object.entries(properties)) {
    const javaType = jsonTypeToJavaType(propSchema);
    const isRequired = required.includes(propName);
    
    if (propSchema.description) {
      pojoCode += `    /** ${propSchema.description} */\n`;
    }
    
    pojoCode += `    @JsonProperty("${propName}")\n`;
    if (isRequired) {
      pojoCode += `    // Required field\n`;
    }
    pojoCode += `    private ${javaType} ${toCamelCase(propName)};\n\n`;
  }

  pojoCode += `}
`;

  return pojoCode;
}

/**
 * Convert JSON Schema type to Java type
 */
function jsonTypeToJavaType(schema: any): string {
  if (!schema.type) return 'Object';
  
  if (schema.type === 'array') {
    const itemType = schema.items ? jsonTypeToJavaType(schema.items) : 'Object';
    return `List<${itemType}>`;
  }
  
  switch (schema.type) {
    case 'string':
      if (schema.format === 'date-time') return 'LocalDateTime';
      if (schema.format === 'date') return 'LocalDate';
      if (schema.format === 'uuid') return 'UUID';
      return 'String';
    case 'integer':
      return schema.format === 'int64' ? 'Long' : 'Integer';
    case 'number':
      return schema.format === 'double' ? 'Double' : 'Float';
    case 'boolean':
      return 'Boolean';
    case 'object':
      return 'Map<String, Object>';
    default:
      return 'Object';
  }
}

/**
 * Get sample value for a schema type
 */
function getSampleValue(schema: any): string {
  if (schema.example) {
    return typeof schema.example === 'string' ? `"${schema.example}"` : String(schema.example);
  }
  
  switch (schema.type) {
    case 'string':
      return '"sample-value"';
    case 'integer':
      return '123';
    case 'number':
      return '123.45';
    case 'boolean':
      return 'true';
    default:
      return 'null';
  }
}

/**
 * Get expected status code from operation
 */
function getExpectedStatusCode(op: Operation): number {
  if (op.responses?.['200']) return 200;
  if (op.responses?.['201']) return 201;
  if (op.responses?.['204']) return 204;
  return 200;
}

/**
 * Select operations based on criteria
 */
function selectOperations(spec: NormalizedSpec, selection: TestGenerationSelection): Operation[] {
  if (selection.mode === 'full') {
    return spec.operations;
  }
  
  if (selection.mode === 'single' && selection.operationIds) {
    return spec.operations.filter(op => selection.operationIds!.includes(op.operationId));
  }
  
  if (selection.mode === 'tag' && selection.tags) {
    return spec.operations.filter(op => 
      op.tags?.some(tag => selection.tags!.includes(tag))
    );
  }
  
  return [];
}

/**
 * Convert string to PascalCase
 */
function toPascalCase(str: string): string {
  return str
    .replace(/[^a-zA-Z0-9]/g, ' ')
    .split(' ')
    .filter(word => word.length > 0)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

/**
 * Convert string to camelCase
 */
function toCamelCase(str: string): string {
  const pascal = toPascalCase(str);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}
