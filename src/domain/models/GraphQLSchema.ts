/**
 * GraphQL Domain Models.
 * Normalized representations of GraphQL schemas for test generation.
 * 
 * Domain layer - pure types, no dependencies.
 */

/**
 * GraphQL field types.
 */
export type GraphQLFieldType =
    | 'String'
    | 'Int'
    | 'Float'
    | 'Boolean'
    | 'ID'
    | 'Object'
    | 'List'
    | 'Enum'
    | 'Scalar'
    | 'Union'
    | 'Interface';

/**
 * GraphQL operation types.
 */
export type GraphQLOperationType = 'Query' | 'Mutation' | 'Subscription';

/**
 * GraphQL field argument.
 */
export interface GraphQLArgument {
    name: string;
    type: string;
    typeName: string;
    isRequired: boolean;
    isList: boolean;
    description?: string;
    defaultValue?: any;
}

/**
 * GraphQL field definition.
 */
export interface GraphQLField {
    name: string;
    type: string;
    typeName: string;
    isRequired: boolean;
    isList: boolean;
    description?: string;
    arguments: GraphQLArgument[];
    deprecationReason?: string;
}

/**
 * GraphQL operation (query/mutation).
 */
export interface GraphQLOperation {
    name: string;
    type: GraphQLOperationType;
    description?: string;
    arguments: GraphQLArgument[];
    returnType: string;
    returnTypeName: string;
    isReturnTypeList: boolean;
    fields?: GraphQLField[];
}

/**
 * GraphQL type definition.
 */
export interface GraphQLTypeDefinition {
    name: string;
    kind: 'Object' | 'Input' | 'Enum' | 'Scalar' | 'Interface' | 'Union';
    description?: string;
    fields: GraphQLField[];
    enumValues?: string[];
    interfaces?: string[];
    possibleTypes?: string[];
}

/**
 * Normalized GraphQL Schema.
 */
export interface NormalizedGraphQLSchema {
    id: string;
    name: string;
    description?: string;
    queries: GraphQLOperation[];
    mutations: GraphQLOperation[];
    subscriptions: GraphQLOperation[];
    types: GraphQLTypeDefinition[];
    enums: GraphQLTypeDefinition[];
    inputs: GraphQLTypeDefinition[];
    scalars: string[];
    createdAt: string;
    updatedAt?: string;
}

/**
 * GraphQL test case definition.
 */
export interface GraphQLTestCase {
    id: string;
    operationName: string;
    operationType: GraphQLOperationType;
    query: string;
    variables: Record<string, any>;
    expectedBehavior: 'success' | 'validation_error' | 'auth_error' | 'null_result';
    description: string;
    tags: string[];
}

export default NormalizedGraphQLSchema;
