/**
 * Plugins Module Index.
 * Central exports for plugin system.
 */

// Plugin interfaces
export {
    Plugin,
    PluginType,
    PluginLifecycle,
    GeneratorPlugin,
    ValidatorPlugin,
    ExporterPlugin,
} from './Plugin';

// Registry
export {
    PluginRegistry,
    RegistryEvent,
    RegistryEventListener,
    getPluginRegistry,
} from './registry';
