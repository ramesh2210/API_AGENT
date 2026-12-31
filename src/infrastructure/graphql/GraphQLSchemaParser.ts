/**
 * GraphQL Schema Parser Adapter.
 * Parses GraphQL SDL into normalized schema.
 * 
 * Infrastructure layer - wraps graphql library.
 */
import {
    parse,
    buildSchema,
    GraphQLSchema,
    GraphQLObjectType,
    GraphQLInputObjectType,
    GraphQLEnumType,
    GraphQLScalarType,
    GraphQLInterfaceType,
    GraphQLUnionType,
    GraphQLField,
    GraphQLArgument as GQLArg,
    GraphQLType,
    GraphQLList,
    GraphQLNonNull,
    isObjectType,
    isInputObjectType,
    isEnumType,
    isScalarType,
    isInterfaceType,
    isUnionType,
    isListType,
    isNonNullType,
    getNamedType,
} from 'graphql';
import {
    NormalizedGraphQLSchema,
    GraphQLOperation,
    GraphQLTypeDefinition,
    GraphQLField as DomainField,
    GraphQLArgument,
    GraphQLOperationType,
} from '../../domain/models/GraphQLSchema';
import { generateId } from '../../utils/idGenerator';
import logger from '../logging/Logger';

/**
 * Extract type info from GraphQL type.
 */
function extractTypeInfo(type: GraphQLType): {
    typeName: string;
    typeStr: string;
    isRequired: boolean;
    isList: boolean;
} {
    let isRequired = false;
    let isList = false;
    let currentType = type;

    // Unwrap NonNull
    if (isNonNullType(currentType)) {
        isRequired = true;
        currentType = currentType.ofType;
    }

    // Check for List
    if (isListType(currentType)) {
        isList = true;
        currentType = currentType.ofType;

        // Check for NonNull inside List
        if (isNonNullType(currentType)) {
            currentType = currentType.ofType;
        }
    }

    const namedType = getNamedType(currentType);
    const typeName = namedType?.name || 'Unknown';

    return {
        typeName,
        typeStr: type.toString(),
        isRequired,
        isList,
    };
}

/**
 * Convert GraphQL argument to domain model.
 */
function convertArgument(arg: GQLArg): GraphQLArgument {
    const typeInfo = extractTypeInfo(arg.type);

    return {
        name: arg.name,
        type: typeInfo.typeStr,
        typeName: typeInfo.typeName,
        isRequired: typeInfo.isRequired,
        isList: typeInfo.isList,
        description: arg.description || undefined,
        defaultValue: arg.defaultValue,
    };
}

/**
 * Convert GraphQL field to domain model.
 */
function convertField(field: GraphQLField<any, any>): DomainField {
    const typeInfo = extractTypeInfo(field.type);

    return {
        name: field.name,
        type: typeInfo.typeStr,
        typeName: typeInfo.typeName,
        isRequired: typeInfo.isRequired,
        isList: typeInfo.isList,
        description: field.description || undefined,
        arguments: field.args.map(convertArgument),
        deprecationReason: field.deprecationReason || undefined,
    };
}

/**
 * Extract operations from Query/Mutation/Subscription types.
 */
function extractOperations(
    type: GraphQLObjectType | null | undefined,
    operationType: GraphQLOperationType
): GraphQLOperation[] {
    if (!type) return [];

    const operations: GraphQLOperation[] = [];
    const fields = type.getFields();

    for (const [name, field] of Object.entries(fields)) {
        const typeInfo = extractTypeInfo(field.type);

        operations.push({
            name,
            type: operationType,
            description: field.description || undefined,
            arguments: field.args.map(convertArgument),
            returnType: typeInfo.typeStr,
            returnTypeName: typeInfo.typeName,
            isReturnTypeList: typeInfo.isList,
        });
    }

    return operations;
}

/**
 * Convert GraphQL type to domain type definition.
 */
function convertTypeDefinition(
    name: string,
    type: GraphQLObjectType | GraphQLInputObjectType | GraphQLEnumType | GraphQLInterfaceType
): GraphQLTypeDefinition {
    let kind: GraphQLTypeDefinition['kind'];
    let fields: DomainField[] = [];
    let enumValues: string[] | undefined;
    let interfaces: string[] | undefined;

    if (isObjectType(type)) {
        kind = 'Object';
        fields = Object.values(type.getFields()).map(convertField);
        interfaces = type.getInterfaces().map(i => i.name);
    } else if (isInputObjectType(type)) {
        kind = 'Input';
        fields = Object.values(type.getFields()).map(f => ({
            name: f.name,
            type: extractTypeInfo(f.type).typeStr,
            typeName: extractTypeInfo(f.type).typeName,
            isRequired: extractTypeInfo(f.type).isRequired,
            isList: extractTypeInfo(f.type).isList,
            description: f.description || undefined,
            arguments: [],
        }));
    } else if (isEnumType(type)) {
        kind = 'Enum';
        enumValues = type.getValues().map(v => v.name);
    } else if (isInterfaceType(type)) {
        kind = 'Interface';
        fields = Object.values(type.getFields()).map(convertField);
    } else {
        kind = 'Object';
    }

    return {
        name,
        kind,
        description: type.description || undefined,
        fields,
        enumValues,
        interfaces,
    };
}

/**
 * Parse GraphQL SDL string into normalized schema.
 */
export function parseGraphQLSchema(
    sdl: string,
    name?: string
): NormalizedGraphQLSchema {
    logger.info('Parsing GraphQL schema', { sdlLength: sdl.length });

    try {
        const schema = buildSchema(sdl);

        // Extract operations
        const queryType = schema.getQueryType();
        const mutationType = schema.getMutationType();
        const subscriptionType = schema.getSubscriptionType();

        const queries = extractOperations(queryType, 'Query');
        const mutations = extractOperations(mutationType, 'Mutation');
        const subscriptions = extractOperations(subscriptionType, 'Subscription');

        // Extract types
        const typeMap = schema.getTypeMap();
        const types: GraphQLTypeDefinition[] = [];
        const enums: GraphQLTypeDefinition[] = [];
        const inputs: GraphQLTypeDefinition[] = [];
        const scalars: string[] = [];

        for (const [typeName, type] of Object.entries(typeMap)) {
            // Skip built-in types
            if (typeName.startsWith('__')) continue;
            if (['Query', 'Mutation', 'Subscription'].includes(typeName)) continue;
            if (['String', 'Int', 'Float', 'Boolean', 'ID'].includes(typeName)) continue;

            if (isEnumType(type)) {
                enums.push(convertTypeDefinition(typeName, type));
            } else if (isInputObjectType(type)) {
                inputs.push(convertTypeDefinition(typeName, type));
            } else if (isScalarType(type)) {
                scalars.push(typeName);
            } else if (isObjectType(type) || isInterfaceType(type)) {
                types.push(convertTypeDefinition(typeName, type as GraphQLObjectType));
            }
        }

        const normalized: NormalizedGraphQLSchema = {
            id: generateId(),
            name: name || 'GraphQL Schema',
            description: schema.description || undefined,
            queries,
            mutations,
            subscriptions,
            types,
            enums,
            inputs,
            scalars,
            createdAt: new Date().toISOString(),
        };

        logger.info('Parsed GraphQL schema', {
            queries: queries.length,
            mutations: mutations.length,
            subscriptions: subscriptions.length,
            types: types.length,
        });

        return normalized;
    } catch (error) {
        logger.error('Failed to parse GraphQL schema', { error });
        throw error;
    }
}

export default parseGraphQLSchema;
