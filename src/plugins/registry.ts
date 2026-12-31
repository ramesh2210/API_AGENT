/**
 * Plugin Registry.
 * Central registry for all plugins with auto-registration support.
 * 
 * Allows safe extension without core changes.
 */
import { Plugin, PluginType, GeneratorPlugin, ValidatorPlugin, ExporterPlugin } from './Plugin';
import logger from '../infrastructure/logging/Logger';

/**
 * Plugin registry event types.
 */
export type RegistryEvent = 'register' | 'unregister' | 'enable' | 'disable';

/**
 * Event listener callback.
 */
export type RegistryEventListener = (event: RegistryEvent, plugin: Plugin) => void;

/**
 * Plugin Registry.
 * Manages plugin registration, discovery, and execution.
 */
export class PluginRegistry {
    private plugins: Map<string, Plugin> = new Map();
    private listeners: RegistryEventListener[] = [];

    /**
     * Register a plugin.
     */
    register(plugin: Plugin): void {
        if (this.plugins.has(plugin.name)) {
            logger.warn(`Plugin ${plugin.name} already registered, replacing`);
        }

        this.plugins.set(plugin.name, plugin);
        plugin.onRegister?.();
        this.emit('register', plugin);

        logger.info(`Plugin registered: ${plugin.name}`, {
            type: plugin.type,
            version: plugin.version,
        });
    }

    /**
     * Unregister a plugin.
     */
    unregister(name: string): boolean {
        const plugin = this.plugins.get(name);
        if (!plugin) {
            return false;
        }

        plugin.onUnregister?.();
        this.plugins.delete(name);
        this.emit('unregister', plugin);

        logger.info(`Plugin unregistered: ${name}`);
        return true;
    }

    /**
     * Get a plugin by name.
     */
    get<T extends Plugin>(name: string): T | undefined {
        return this.plugins.get(name) as T | undefined;
    }

    /**
     * Get all plugins.
     */
    getAll(): Plugin[] {
        return Array.from(this.plugins.values());
    }

    /**
     * Get plugins by type.
     */
    getByType<T extends Plugin>(type: PluginType): T[] {
        return Array.from(this.plugins.values())
            .filter(p => p.type === type) as T[];
    }

    /**
     * Get enabled plugins by type, sorted by priority.
     */
    getEnabled<T extends Plugin>(type: PluginType): T[] {
        return this.getByType<T>(type)
            .filter(p => p.enabled)
            .sort((a, b) => b.priority - a.priority);
    }

    /**
     * Enable a plugin.
     */
    enable(name: string): boolean {
        const plugin = this.plugins.get(name);
        if (!plugin) return false;

        plugin.enabled = true;
        this.emit('enable', plugin);
        logger.info(`Plugin enabled: ${name}`);
        return true;
    }

    /**
     * Disable a plugin.
     */
    disable(name: string): boolean {
        const plugin = this.plugins.get(name);
        if (!plugin) return false;

        plugin.enabled = false;
        this.emit('disable', plugin);
        logger.info(`Plugin disabled: ${name}`);
        return true;
    }

    /**
     * Check if a plugin exists.
     */
    has(name: string): boolean {
        return this.plugins.has(name);
    }

    /**
     * Get registry statistics.
     */
    getStats(): { total: number; byType: Record<PluginType, number>; enabled: number } {
        const byType: Record<PluginType, number> = {
            generator: 0,
            strategy: 0,
            validator: 0,
            transformer: 0,
            exporter: 0,
        };

        let enabled = 0;

        for (const plugin of this.plugins.values()) {
            byType[plugin.type]++;
            if (plugin.enabled) enabled++;
        }

        return {
            total: this.plugins.size,
            byType,
            enabled,
        };
    }

    /**
     * Execute all generator plugins.
     */
    async executeGenerators(context: any): Promise<any[]> {
        const generators = this.getEnabled<GeneratorPlugin>('generator');
        const results: any[] = [];

        for (const generator of generators) {
            if (!generator.isApplicable(context)) {
                continue;
            }

            try {
                generator.onBeforeExecute?.();
                const result = await generator.execute(context);
                results.push(result);
                generator.onAfterExecute?.();
            } catch (error) {
                logger.error(`Generator plugin ${generator.name} failed`, { error });
            }
        }

        return results;
    }

    /**
     * Execute all validators.
     */
    validateAll(input: any, target: 'spec' | 'artifact' | 'config'): { valid: boolean; errors: string[] } {
        const validators = this.getEnabled<ValidatorPlugin>('validator')
            .filter(v => v.target === target);

        const allErrors: string[] = [];

        for (const validator of validators) {
            const result = validator.validate(input);
            if (!result.valid) {
                allErrors.push(...result.errors);
            }
        }

        return {
            valid: allErrors.length === 0,
            errors: allErrors,
        };
    }

    /**
     * Add event listener.
     */
    addEventListener(listener: RegistryEventListener): void {
        this.listeners.push(listener);
    }

    /**
     * Remove event listener.
     */
    removeEventListener(listener: RegistryEventListener): void {
        const index = this.listeners.indexOf(listener);
        if (index >= 0) {
            this.listeners.splice(index, 1);
        }
    }

    /**
     * Emit event to listeners.
     */
    private emit(event: RegistryEvent, plugin: Plugin): void {
        for (const listener of this.listeners) {
            try {
                listener(event, plugin);
            } catch (error) {
                logger.error('Plugin registry event listener error', { error });
            }
        }
    }

    /**
     * Clear all plugins.
     */
    clear(): void {
        for (const plugin of this.plugins.values()) {
            plugin.onUnregister?.();
        }
        this.plugins.clear();
        logger.info('Plugin registry cleared');
    }
}

// Singleton instance
let registryInstance: PluginRegistry | null = null;

/**
 * Get the plugin registry singleton.
 */
export function getPluginRegistry(): PluginRegistry {
    if (!registryInstance) {
        registryInstance = new PluginRegistry();
    }
    return registryInstance;
}

export default PluginRegistry;
