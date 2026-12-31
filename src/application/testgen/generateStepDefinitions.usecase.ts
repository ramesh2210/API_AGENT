/**
 * Generate Step Definitions Use Case.
 * Generates Cucumber step definition files (Java/TypeScript) from Swagger operations.
 * 
 * Phase 3 - Generator APIs
 */
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { Operation } from '../../domain/models/Operation';
import { SpecRepository } from '../../domain/repositories/SpecRepository';
import logger from '../../infrastructure/logging/Logger';

/**
 * Step definitions output.
 */
export interface StepDefinitionsOutput {
    filename: string;
    content: string;
    language: 'java' | 'typescript';
    stepCount: number;
}

/**
 * Step definitions generation options.
 */
export interface StepDefinitionsOptions {
    /** Target language */
    language: 'java' | 'typescript';
    /** Package name (for Java) */
    packageName?: string;
    /** Base URL variable name */
    baseUrlVariable: string;
    /** Include RestAssured (Java) or Axios (TypeScript) */
    httpClient: 'restassured' | 'axios' | 'fetch';
}

const DEFAULT_OPTIONS: StepDefinitionsOptions = {
    language: 'typescript',
    baseUrlVariable: 'BASE_URL',
    httpClient: 'axios',
};

/**
 * Generate TypeScript step definitions.
 */
function generateTypeScriptStepDefs(operations: Operation[], options: StepDefinitionsOptions): string {
    const lines: string[] = [];

    // Imports
    lines.push(`import { Given, When, Then, Before } from '@cucumber/cucumber';`);
    if (options.httpClient === 'axios') {
        lines.push(`import axios, { AxiosResponse } from 'axios';`);
    } else {
        lines.push(`import fetch, { Response } from 'node-fetch';`);
    }
    lines.push(`import { expect } from 'chai';`);
    lines.push('');

    // World context
    lines.push(`// Test context`);
    lines.push(`let baseUrl: string;`);
    lines.push(`let response: AxiosResponse | Response;`);
    lines.push(`let requestBody: any = {};`);
    lines.push(`let headers: Record<string, string> = {};`);
    lines.push(`let pathParams: Record<string, string> = {};`);
    lines.push(`let queryParams: Record<string, string> = {};`);
    lines.push('');

    // Background steps
    lines.push(`// Background steps`);
    lines.push(`Given('the API base URL is {string}', function (url: string) {`);
    lines.push(`  baseUrl = url;`);
    lines.push(`});`);
    lines.push('');
    lines.push(`Given('I have valid authentication credentials', function () {`);
    lines.push(`  headers['Authorization'] = 'Bearer ' + process.env.API_TOKEN;`);
    lines.push(`});`);
    lines.push('');

    // Parameter steps
    lines.push(`// Parameter steps`);
    lines.push(`Given('I have path parameter {string} set to {string}', function (name: string, value: string) {`);
    lines.push(`  pathParams[name] = value;`);
    lines.push(`});`);
    lines.push('');
    lines.push(`Given('I have query parameter {string} set to {string}', function (name: string, value: string) {`);
    lines.push(`  queryParams[name] = value;`);
    lines.push(`});`);
    lines.push('');
    lines.push(`Given('I have header {string} set to {string}', function (name: string, value: string) {`);
    lines.push(`  headers[name] = value;`);
    lines.push(`});`);
    lines.push('');

    // Request body step
    lines.push(`Given('I have the following request body:', function (dataTable: any) {`);
    lines.push(`  const rows = dataTable.hashes();`);
    lines.push(`  rows.forEach((row: any) => {`);
    lines.push(`    requestBody[row.field] = row.value;`);
    lines.push(`  });`);
    lines.push(`});`);
    lines.push('');
    lines.push(`Given('I have a valid request body for {string}', function (operationId: string) {`);
    lines.push(`  // TODO: Load sample request body for operationId`);
    lines.push(`  requestBody = {};`);
    lines.push(`});`);
    lines.push('');

    // When steps for each HTTP method
    const methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'];
    for (const method of methods) {
        lines.push(`When('I send a ${method} request to {string}', async function (path: string) {`);
        lines.push(`  let finalPath = path;`);
        lines.push(`  Object.entries(pathParams).forEach(([key, value]) => {`);
        lines.push(`    finalPath = finalPath.replace('{' + key + '}', value);`);
        lines.push(`  });`);
        lines.push(`  const url = baseUrl + finalPath;`);
        lines.push(`  const config = { headers, params: queryParams };`);
        if (method === 'GET' || method === 'DELETE') {
            lines.push(`  response = await axios.${method.toLowerCase()}(url, config);`);
        } else {
            lines.push(`  response = await axios.${method.toLowerCase()}(url, requestBody, config);`);
        }
        lines.push(`});`);
        lines.push('');
    }

    // Then steps
    lines.push(`// Assertion steps`);
    lines.push(`Then('the response status code should be {int}', function (statusCode: number) {`);
    lines.push(`  expect((response as AxiosResponse).status).to.equal(statusCode);`);
    lines.push(`});`);
    lines.push('');
    lines.push(`Then('the response should have a valid JSON body', function () {`);
    lines.push(`  expect((response as AxiosResponse).data).to.be.an('object');`);
    lines.push(`});`);
    lines.push('');

    // JSON path assertions
    lines.push(`// JSON path assertions`);
    lines.push(`Then('the response body field {string} should equal {string}', function (path: string, expected: string) {`);
    lines.push(`  const value = getValueByPath((response as AxiosResponse).data, path);`);
    lines.push(`  expect(String(value)).to.equal(expected);`);
    lines.push(`});`);
    lines.push('');
    lines.push(`Then('the response body field {string} should exist', function (path: string) {`);
    lines.push(`  const value = getValueByPath((response as AxiosResponse).data, path);`);
    lines.push(`  expect(value).to.not.be.undefined;`);
    lines.push(`});`);
    lines.push('');
    lines.push(`Then('the response body field {string} should not be empty', function (path: string) {`);
    lines.push(`  const value = getValueByPath((response as AxiosResponse).data, path);`);
    lines.push(`  expect(value).to.not.be.empty;`);
    lines.push(`});`);
    lines.push('');
    lines.push(`Then('the response body should contain {int} items', function (count: number) {`);
    lines.push(`  const data = (response as AxiosResponse).data;`);
    lines.push(`  const items = Array.isArray(data) ? data : data.results || data.items || data.data || [];`);
    lines.push(`  expect(items).to.have.length(count);`);
    lines.push(`});`);
    lines.push('');

    // Response field extraction
    lines.push(`// Response extraction`);
    lines.push(`let extractedValues: Record<string, any> = {};`);
    lines.push('');
    lines.push(`Then('I extract field {string} as {string}', function (path: string, variableName: string) {`);
    lines.push(`  const value = getValueByPath((response as AxiosResponse).data, path);`);
    lines.push(`  extractedValues[variableName] = value;`);
    lines.push(`});`);
    lines.push('');
    lines.push(`Given('I use extracted value {string} in path parameter {string}', function (variableName: string, paramName: string) {`);
    lines.push(`  pathParams[paramName] = extractedValues[variableName];`);
    lines.push(`});`);
    lines.push('');

    // Data table to JSON body helper
    lines.push(`// Data table to JSON body`);
    lines.push(`Given('I have the following JSON request body:', function (dataTable: any) {`);
    lines.push(`  const rows = dataTable.hashes();`);
    lines.push(`  requestBody = {};`);
    lines.push(`  rows.forEach((row: any) => {`);
    lines.push(`    setValueByPath(requestBody, row.field, row.value);`);
    lines.push(`  });`);
    lines.push(`});`);
    lines.push('');

    // Helper functions
    lines.push(`// Helper: get value by dot-notation path`);
    lines.push(`function getValueByPath(obj: any, path: string): any {`);
    lines.push(`  return path.split('.').reduce((curr, key) => curr?.[key], obj);`);
    lines.push(`}`);
    lines.push('');
    lines.push(`// Helper: set value by dot-notation path`);
    lines.push(`function setValueByPath(obj: any, path: string, value: any): void {`);
    lines.push(`  const keys = path.split('.');`);
    lines.push(`  const lastKey = keys.pop()!;`);
    lines.push(`  const target = keys.reduce((curr, key) => (curr[key] = curr[key] || {}), obj);`);
    lines.push(`  target[lastKey] = value;`);
    lines.push(`}`);
    lines.push('');

    // Reset before each scenario
    lines.push(`Before(function () {`);
    lines.push(`  requestBody = {};`);
    lines.push(`  headers = {};`);
    lines.push(`  pathParams = {};`);
    lines.push(`  queryParams = {};`);
    lines.push(`  extractedValues = {};`);
    lines.push(`});`);

    return lines.join('\n');
}

/**
 * Generate Java step definitions.
 */
function generateJavaStepDefs(operations: Operation[], options: StepDefinitionsOptions): string {
    const pkg = options.packageName || 'com.example.steps';
    const lines: string[] = [];

    lines.push(`package ${pkg};`);
    lines.push('');
    lines.push(`import io.cucumber.java.en.*;`);
    lines.push(`import io.cucumber.java.Before;`);
    lines.push(`import io.restassured.RestAssured;`);
    lines.push(`import io.restassured.response.Response;`);
    lines.push(`import static org.hamcrest.Matchers.*;`);
    lines.push('');
    lines.push(`public class ApiStepDefinitions {`);
    lines.push('');
    lines.push(`    private String baseUrl;`);
    lines.push(`    private Response response;`);
    lines.push(`    private String requestBody = "{}";`);
    lines.push(`    private java.util.Map<String, String> headers = new java.util.HashMap<>();`);
    lines.push(`    private java.util.Map<String, String> pathParams = new java.util.HashMap<>();`);
    lines.push(`    private java.util.Map<String, String> queryParams = new java.util.HashMap<>();`);
    lines.push('');

    // Background steps
    lines.push(`    @Given("the API base URL is {string}")`);
    lines.push(`    public void setBaseUrl(String url) {`);
    lines.push(`        this.baseUrl = url;`);
    lines.push(`        RestAssured.baseURI = url;`);
    lines.push(`    }`);
    lines.push('');
    lines.push(`    @Given("I have valid authentication credentials")`);
    lines.push(`    public void setAuthCredentials() {`);
    lines.push(`        headers.put("Authorization", "Bearer " + System.getenv("API_TOKEN"));`);
    lines.push(`    }`);
    lines.push('');

    // Parameter steps
    lines.push(`    @Given("I have path parameter {string} set to {string}")`);
    lines.push(`    public void setPathParam(String name, String value) {`);
    lines.push(`        pathParams.put(name, value);`);
    lines.push(`    }`);
    lines.push('');
    lines.push(`    @Given("I have query parameter {string} set to {string}")`);
    lines.push(`    public void setQueryParam(String name, String value) {`);
    lines.push(`        queryParams.put(name, value);`);
    lines.push(`    }`);
    lines.push('');
    lines.push(`    @Given("I have header {string} set to {string}")`);
    lines.push(`    public void setHeader(String name, String value) {`);
    lines.push(`        headers.put(name, value);`);
    lines.push(`    }`);
    lines.push('');

    // When steps
    const methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'];
    for (const method of methods) {
        lines.push(`    @When("I send a ${method} request to {string}")`);
        lines.push(`    public void send${method}Request(String path) {`);
        lines.push(`        var spec = RestAssured.given();`);
        lines.push(`        headers.forEach(spec::header);`);
        lines.push(`        pathParams.forEach(spec::pathParam);`);
        lines.push(`        queryParams.forEach(spec::queryParam);`);
        if (method !== 'GET' && method !== 'DELETE') {
            lines.push(`        spec.body(requestBody);`);
            lines.push(`        spec.contentType("application/json");`);
        }
        lines.push(`        response = spec.${method.toLowerCase()}(path);`);
        lines.push(`    }`);
        lines.push('');
    }

    // Then steps
    lines.push(`    @Then("the response status code should be {int}")`);
    lines.push(`    public void verifyStatusCode(int statusCode) {`);
    lines.push(`        response.then().statusCode(statusCode);`);
    lines.push(`    }`);
    lines.push('');
    lines.push(`    @Then("the response should have a valid JSON body")`);
    lines.push(`    public void verifyJsonBody() {`);
    lines.push(`        response.then().body(notNullValue());`);
    lines.push(`    }`);
    lines.push('');

    // JSON path assertions for Java
    lines.push(`    // JSON path assertions`);
    lines.push(`    @Then("the response body field {string} should equal {string}")`);
    lines.push(`    public void verifyFieldEquals(String jsonPath, String expected) {`);
    lines.push(`        response.then().body(jsonPath, equalTo(expected));`);
    lines.push(`    }`);
    lines.push('');
    lines.push(`    @Then("the response body field {string} should exist")`);
    lines.push(`    public void verifyFieldExists(String jsonPath) {`);
    lines.push(`        response.then().body(jsonPath, notNullValue());`);
    lines.push(`    }`);
    lines.push('');
    lines.push(`    @Then("the response body field {string} should not be empty")`);
    lines.push(`    public void verifyFieldNotEmpty(String jsonPath) {`);
    lines.push(`        response.then().body(jsonPath, not(emptyString()));`);
    lines.push(`    }`);
    lines.push('');
    lines.push(`    @Then("the response body should contain {int} items")`);
    lines.push(`    public void verifyItemCount(int count) {`);
    lines.push(`        response.then().body("size()", equalTo(count));`);
    lines.push(`    }`);
    lines.push('');

    // Response extraction
    lines.push(`    // Response field extraction`);
    lines.push(`    private Map<String, Object> extractedValues = new HashMap<>();`);
    lines.push('');
    lines.push(`    @Then("I extract field {string} as {string}")`);
    lines.push(`    public void extractField(String jsonPath, String variableName) {`);
    lines.push(`        Object value = response.jsonPath().get(jsonPath);`);
    lines.push(`        extractedValues.put(variableName, value);`);
    lines.push(`    }`);
    lines.push('');
    lines.push(`    @Given("I use extracted value {string} in path parameter {string}")`);
    lines.push(`    public void useExtractedInPath(String variableName, String paramName) {`);
    lines.push(`        pathParams.put(paramName, String.valueOf(extractedValues.get(variableName)));`);
    lines.push(`    }`);
    lines.push('');

    // Data table to JSON body
    lines.push(`    // Data table to JSON body`);
    lines.push(`    @Given("I have the following JSON request body:")`);
    lines.push(`    public void setJsonRequestBody(io.cucumber.datatable.DataTable dataTable) {`);
    lines.push(`        Map<String, String> data = dataTable.asMap(String.class, String.class);`);
    lines.push(`        JSONObject json = new JSONObject(data);`);
    lines.push(`        requestBody = json.toString();`);
    lines.push(`    }`);
    lines.push('');

    // Before hook
    lines.push(`    @Before`);
    lines.push(`    public void resetContext() {`);
    lines.push(`        requestBody = "{}";`);
    lines.push(`        headers.clear();`);
    lines.push(`        pathParams.clear();`);
    lines.push(`        queryParams.clear();`);
    lines.push(`        extractedValues.clear();`);
    lines.push(`    }`);
    lines.push(`}`);

    return lines.join('\n');
}

/**
 * Generate step definitions from a specification.
 */
export async function generateStepDefinitions(
    specId: string,
    specRepository: SpecRepository,
    options: Partial<StepDefinitionsOptions> = {}
): Promise<StepDefinitionsOutput> {
    logger.info('Generating step definitions', { specId });

    const spec = await specRepository.getById(specId);
    if (!spec) {
        throw new Error(`Spec not found: ${specId}`);
    }

    const mergedOptions = { ...DEFAULT_OPTIONS, ...options };

    let content: string;
    let filename: string;

    if (mergedOptions.language === 'java') {
        content = generateJavaStepDefs(spec.operations, mergedOptions);
        filename = 'ApiStepDefinitions.java';
    } else {
        content = generateTypeScriptStepDefs(spec.operations, mergedOptions);
        filename = 'api.steps.ts';
    }

    const stepCount = (content.match(/@(Given|When|Then)/g) || []).length;

    logger.info('Step definitions generated', {
        specId,
        language: mergedOptions.language,
        stepCount,
    });

    return {
        filename,
        content,
        language: mergedOptions.language,
        stepCount,
    };
}

export default generateStepDefinitions;
