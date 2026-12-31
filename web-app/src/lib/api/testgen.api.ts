import apiClient from './client';
import type {
    GenerateTestsRequest,
    GeneratedTestSuite,
    FeatureFilesRequest,
    FeatureFilesResponse,
    StepDefinitionsRequest,
    StepDefinitionsResponse,
    TypeScriptTypesRequest,
    TypeScriptTypesResponse,
    JavaPojosRequest,
    JavaPojosResponse
} from '@/types/testgen.types';

export const testgenApi = {
    /**
     * Generate Jest+Axios test code for selected operations
     */
    async generateTests(request: GenerateTestsRequest): Promise<GeneratedTestSuite> {
        const response = await apiClient.post('/testgen/generate-axios-tests', request);
        return response.data;
    },

    /**
     * Generate Gherkin feature files from spec
     */
    async generateFeatureFiles(request: FeatureFilesRequest): Promise<FeatureFilesResponse> {
        const response = await apiClient.post('/testgen/generate-feature-files', request);
        return response.data;
    },

    /**
     * Generate Cucumber step definitions from spec
     */
    async generateStepDefinitions(request: StepDefinitionsRequest): Promise<StepDefinitionsResponse> {
        const response = await apiClient.post('/testgen/generate-step-definitions', request);
        return response.data;
    },

    /**
     * Generate TypeScript interfaces/types from spec schemas
     */
    async generateTypeScriptTypes(request: TypeScriptTypesRequest): Promise<TypeScriptTypesResponse> {
        const response = await apiClient.post('/testgen/generate-typescript-types', request);
        return response.data;
    },

    /**
     * Generate Java POJOs from spec (RestAssured)
     */
    async generateJavaPojos(request: JavaPojosRequest): Promise<JavaPojosResponse> {
        const response = await apiClient.post('/testgen/generate-restassured-tests', request);
        return response.data;
    },
};

export default testgenApi;




