import { SpecRepository } from '../../domain/repositories/SpecRepository';
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { Operation } from '../../domain/models/Operation';
import { NotFoundError } from '../../core/errors/NotFoundError';
import logger from '../../infrastructure/logging/Logger';
import { TestGenerationSelection, TestGenerationOptions } from '../../api/dto/testgen.dto';

/**
 * Generate RestAssured (Java) Test POJOs
 * 
 * Creates Java test classes with RestAssured for API testing
 * Includes POJO models for request/response bodies
 */
export async function generateRestAssuredTests(
  input: {
    specId: string;
    selection: TestGenerationSelection;
    options?: TestGenerationOptions;
  },
  specRepo: SpecRepository
): Promise<{ testCode: string; pojos: Record<string, string> }> {
  logger.info('Generating RestAssured tests', { specId: input.specId });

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
    const requestSchema = op.requestBody?.schema;
    if (requestSchema && Object.keys(requestSchema).length > 0) {
      const pojoName = toPascalCase(op.operationId) + 'Request';
      pojos[pojoName] = generatePojo(pojoName, requestSchema);
    }

    // Generate POJO for success response body
    // Responses is an array of ResponseSpec, find 2xx responses
    const successResponse = op.responses?.find(r => r.statusCode >= 200 && r.statusCode < 300);
    if (successResponse?.schema && Object.keys(successResponse.schema).length > 0) {
      const pojoName = toPascalCase(op.operationId) + 'Response';
      pojos[pojoName] = generatePojo(pojoName, successResponse.schema);
    }

    // Generate test method
    testMethods.push(generateRestAssuredTestMethod(op, spec));
  }

  const testClass = generateRestAssuredTestClass(spec, testMethods);

  return {
    testCode: testClass,
    pojos
  };
}

/**
 * Generate a complete RestAssured test class
 */
function generateRestAssuredTestClass(spec: NormalizedSpec, testMethods: string[]): string {
  const className = toPascalCase(spec.title || 'Api') + 'Test';

  return `package com.testleaf.tests;

import io.restassured.RestAssured;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import org.testng.Assert;
import org.testng.annotations.BeforeClass;
import org.testng.annotations.Test;
import static io.restassured.RestAssured.*;
import static org.hamcrest.Matchers.*;

/**
 * Auto-generated RestAssured tests for ${spec.title || 'API'}
 * Generated from OpenAPI spec: ${spec.version || 'unknown'}
 */
public class ${className} {
    
    private String baseUrl;
    
    @BeforeClass
    public void setup() {
        // Set base URL from config or environment
        baseUrl = System.getProperty("api.baseUrl", "${spec.servers?.[0] || 'http://localhost:3000'}");
        RestAssured.baseURI = baseUrl;
        
        // Optional: Set authentication
        // RestAssured.authentication = basic("username", "password");
        // or
        // RestAssured.requestSpecification = given().header("Authorization", "Bearer token");
    }
    
${testMethods.map(method => '    ' + method.split('\n').join('\n    ')).join('\n\n')}
}
`;
}

/**
 * Generate a single RestAssured test method
 */
function generateRestAssuredTestMethod(op: Operation, spec: NormalizedSpec): string {
  const methodName = 'test' + toPascalCase(op.operationId || op.method + op.path.replace(/[\/{}]/g, '_'));
  const method = op.method.toLowerCase();
  const path = op.path;

  // Extract path parameters
  const pathParams = op.parameters?.filter(p => p.in === 'path') || [];
  const queryParams = op.parameters?.filter(p => p.in === 'query') || [];
  const hasRequestBody = !!op.requestBody;

  // Helper to get parameter example value
  const getParamExample = (p: any): string => {
    // Priority: example > default > schema.default > schema.example > generated placeholder
    if (p.example !== undefined) return String(p.example);
    if (p.default !== undefined) return String(p.default);
    if (p.schema?.default !== undefined) return String(p.schema.default);
    if (p.schema?.example !== undefined) return String(p.schema.example);
    // Generate reasonable placeholders based on type
    if (p.schema?.type === 'integer' || p.schema?.type === 'number') return '1';
    if (p.schema?.type === 'boolean') return 'true';
    return `test_${p.name}`;
  };

  let methodCode = `@Test(description = "${op.summary || op.description || 'Test ' + op.operationId}")
public void ${methodName}() {
    // Arrange
    RequestSpecification request = given()
        .contentType("application/json")`;

  // Add path parameters
  if (pathParams.length > 0) {
    methodCode += '\n        .pathParams(';
    const pathParamMap = pathParams.map(p => `"${p.name}", "${getParamExample(p)}"`).join(', ');
    methodCode += `\n            ${pathParamMap}\n        )`;
  }

  // Add query parameters
  if (queryParams.length > 0) {
    methodCode += '\n        .queryParams(';
    const queryParamMap = queryParams.map(p => `"${p.name}", "${getParamExample(p)}"`).join(', ');
    methodCode += `\n            ${queryParamMap}\n        )`;
  }

  // Add request body
  if (hasRequestBody) {
    const requestPojoName = toPascalCase(op.operationId) + 'Request';
    methodCode += `\n        .body(new ${requestPojoName}()) // TODO: Set request body properties`;
  }

  methodCode += ';';

  // Act
  methodCode += `
    
    // Act
    Response response = request
        .when()
        .${method}("${path}")
        .then()
        .extract()
        .response();
    
    // Assert
    Assert.assertEquals(response.getStatusCode(), ${getExpectedStatusCode(op)}, "Status code should be ${getExpectedStatusCode(op)}");
    
    // Additional assertions
    response.then()
        .assertThat()
        .body("$", notNullValue());
    
    // TODO: Add specific field assertions based on response schema
    // response.then().assertThat().body("field", equalTo("expectedValue"));
}`;

  return methodCode;
}

/**
 * Generate a Java POJO from JSON schema
 */
function generatePojo(className: string, schema: any): string {
  const properties = schema.properties || {};
  const required = schema.required || [];

  // Collect field info for generating methods
  const fields: { name: string; type: string; jsonName: string; description?: string }[] = [];

  for (const [propName, propValue] of Object.entries(properties)) {
    const propSchema = propValue as any;
    fields.push({
      name: toCamelCase(propName),
      type: jsonTypeToJavaType(propSchema),
      jsonName: propName,
      description: propSchema.description
    });
  }

  let pojoCode = `package com.testleaf.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import lombok.Builder;
import java.util.Objects;

/**
 * Auto-generated POJO for ${className}
 * 
 * Note: Lombok annotations (@Data, @Builder, etc.) will auto-generate
 * getters/setters at compile time. Explicit methods shown below for reference.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ${className} {
    
`;

  // Generate fields with annotations
  for (const field of fields) {
    if (field.description) {
      pojoCode += `    /** ${field.description} */\n`;
    }
    const isRequired = required.includes(field.jsonName);
    pojoCode += `    @JsonProperty("${field.jsonName}")\n`;
    if (isRequired) {
      pojoCode += `    // Required field\n`;
    }
    pojoCode += `    private ${field.type} ${field.name};\n\n`;
  }

  // Generate explicit getters
  pojoCode += `    // ==================== GETTERS ====================\n\n`;
  for (const field of fields) {
    const getterName = 'get' + field.name.charAt(0).toUpperCase() + field.name.slice(1);
    pojoCode += `    public ${field.type} ${getterName}() {\n`;
    pojoCode += `        return this.${field.name};\n`;
    pojoCode += `    }\n\n`;
  }

  // Generate explicit setters
  pojoCode += `    // ==================== SETTERS ====================\n\n`;
  for (const field of fields) {
    const setterName = 'set' + field.name.charAt(0).toUpperCase() + field.name.slice(1);
    pojoCode += `    public void ${setterName}(${field.type} ${field.name}) {\n`;
    pojoCode += `        this.${field.name} = ${field.name};\n`;
    pojoCode += `    }\n\n`;
  }

  // Generate toString
  pojoCode += `    // ==================== TO STRING ====================\n\n`;
  pojoCode += `    @Override\n`;
  pojoCode += `    public String toString() {\n`;
  pojoCode += `        return "${className}{" +\n`;
  fields.forEach((field, index) => {
    const separator = index < fields.length - 1 ? ' + ", " +' : ' +';
    if (field.type === 'String') {
      pojoCode += `            "${field.name}='" + ${field.name} + "'\"${separator}\n`;
    } else {
      pojoCode += `            "${field.name}=" + ${field.name}${separator}\n`;
    }
  });
  pojoCode += `            "}";\n`;
  pojoCode += `    }\n\n`;

  // Generate equals and hashCode
  pojoCode += `    // ==================== EQUALS & HASHCODE ====================\n\n`;
  pojoCode += `    @Override\n`;
  pojoCode += `    public boolean equals(Object o) {\n`;
  pojoCode += `        if (this == o) return true;\n`;
  pojoCode += `        if (o == null || getClass() != o.getClass()) return false;\n`;
  pojoCode += `        ${className} that = (${className}) o;\n`;
  if (fields.length > 0) {
    const equalsComparisons = fields.map(f => `Objects.equals(${f.name}, that.${f.name})`).join(' &&\n               ');
    pojoCode += `        return ${equalsComparisons};\n`;
  } else {
    pojoCode += `        return true;\n`;
  }
  pojoCode += `    }\n\n`;

  pojoCode += `    @Override\n`;
  pojoCode += `    public int hashCode() {\n`;
  if (fields.length > 0) {
    const hashFields = fields.map(f => f.name).join(', ');
    pojoCode += `        return Objects.hash(${hashFields});\n`;
  } else {
    pojoCode += `        return 0;\n`;
  }
  pojoCode += `    }\n`;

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
