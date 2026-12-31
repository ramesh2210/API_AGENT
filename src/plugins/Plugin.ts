/**
 * Plugin Interface.
 * Base interface for all extendable plugins.
 * 
 * Plugins allow safe extension without core changes.
 */

/**
 * Plugin types supported.
 */
export type PluginType =
    | 'generator'    // Test/POJO generators
    | 'strategy'     // Coverage/POJO strategies
    | 'validator'    // Validation plugins
    | 'transformer'  // Data transformers
    | 'exporter';    // Output exporters

/**
 * Plugin lifecycle hooks.
 */
export interface PluginLifecycle {
    /** Called when plugin is registered */
    onRegister?(): void;
    /** Called when plugin is unregistered */
    onUnregister?(): void;
    /** Called before plugin execution */
    onBeforeExecute?(): void;
    /** Called after plugin execution */
    onAfterExecute?(): void;
}

/**
 * Base plugin interface.
 */
export interface Plugin extends PluginLifecycle {
    /** Unique plugin name */
    readonly name: string;
    /** Plugin type */
    readonly type: PluginType;
    /** Plugin version */
    readonly version: string;
    /** Plugin description */
    readonly description: string;
    /** Whether plugin is enabled */
    enabled: boolean;
    /** Plugin priority (higher = runs first) */
    priority: number;
}

/**
 * Generator plugin interface.
 * Extends base plugin with generation capabilities.
 */
export interface GeneratorPlugin extends Plugin {
    type: 'generator';
    /** Generator sub-type */
    generatorType: 'test' | 'pojo' | 'feature' | 'step' | 'security' | 'config';
    /** Supported languages */
    languages: ('java' | 'typescript' | 'kotlin' | 'gherkin')[];
    /** Check if generator applies to context */
    isApplicable(context: any): boolean;
    /** Execute generation */
    execute(context: any): Promise<any>;
}

/**
 * Validator plugin interface.
 */
export interface ValidatorPlugin extends Plugin {
    type: 'validator';
    /** Validation target */
    target: 'spec' | 'artifact' | 'config';
    /** Execute validation */
    validate(input: any): { valid: boolean; errors: string[] };
}

/**
 * Exporter plugin interface.
 */
export interface ExporterPlugin extends Plugin {
    type: 'exporter';
    /** Export format */
    format: 'postman' | 'openapi' | 'junit' | 'html' | 'json';
    /** Execute export */
    export(artifacts: any[]): Promise<any>;
}

export default Plugin;
