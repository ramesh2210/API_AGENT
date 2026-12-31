/**
 * Unit Tests: Plugin Registry
 */
import {
    PluginRegistry,
    Plugin,
    GeneratorPlugin,
    ValidatorPlugin
} from '../../../src/plugins';

describe('PluginRegistry', () => {
    let registry: PluginRegistry;

    // Mock plugin
    const mockPlugin: Plugin = {
        name: 'test-plugin',
        type: 'generator',
        version: '1.0.0',
        description: 'Test plugin',
        enabled: true,
        priority: 10,
    };

    const mockGeneratorPlugin: GeneratorPlugin = {
        name: 'test-generator',
        type: 'generator',
        version: '1.0.0',
        description: 'Test generator plugin',
        enabled: true,
        priority: 5,
        generatorType: 'test',
        languages: ['typescript'],
        isApplicable: () => true,
        execute: async () => ({ success: true }),
    };

    const mockValidatorPlugin: ValidatorPlugin = {
        name: 'test-validator',
        type: 'validator',
        version: '1.0.0',
        description: 'Test validator plugin',
        enabled: true,
        priority: 10,
        target: 'spec',
        validate: () => ({ valid: true, errors: [] }),
    };

    beforeEach(() => {
        registry = new PluginRegistry();
    });

    describe('register', () => {
        it('should register a plugin', () => {
            registry.register(mockPlugin);

            expect(registry.has('test-plugin')).toBe(true);
        });

        it('should call onRegister lifecycle hook', () => {
            const onRegister = jest.fn();
            const pluginWithHook = { ...mockPlugin, onRegister };

            registry.register(pluginWithHook);

            expect(onRegister).toHaveBeenCalled();
        });

        it('should replace existing plugin with same name', () => {
            const updatedPlugin = { ...mockPlugin, version: '2.0.0' };

            registry.register(mockPlugin);
            registry.register(updatedPlugin);

            const plugin = registry.get<Plugin>('test-plugin');
            expect(plugin?.version).toBe('2.0.0');
        });
    });

    describe('unregister', () => {
        it('should unregister a plugin', () => {
            registry.register(mockPlugin);
            const result = registry.unregister('test-plugin');

            expect(result).toBe(true);
            expect(registry.has('test-plugin')).toBe(false);
        });

        it('should return false for non-existent plugin', () => {
            const result = registry.unregister('non-existent');
            expect(result).toBe(false);
        });

        it('should call onUnregister lifecycle hook', () => {
            const onUnregister = jest.fn();
            const pluginWithHook = { ...mockPlugin, onUnregister };

            registry.register(pluginWithHook);
            registry.unregister('test-plugin');

            expect(onUnregister).toHaveBeenCalled();
        });
    });

    describe('getByType', () => {
        it('should return plugins of specified type', () => {
            registry.register(mockGeneratorPlugin);
            registry.register(mockValidatorPlugin);

            const generators = registry.getByType('generator');
            const validators = registry.getByType('validator');

            expect(generators).toHaveLength(1);
            expect(validators).toHaveLength(1);
            expect(generators[0].name).toBe('test-generator');
        });
    });

    describe('getEnabled', () => {
        it('should return only enabled plugins sorted by priority', () => {
            const highPriorityPlugin = { ...mockGeneratorPlugin, name: 'high', priority: 20 };
            const lowPriorityPlugin = { ...mockGeneratorPlugin, name: 'low', priority: 1 };
            const disabledPlugin = { ...mockGeneratorPlugin, name: 'disabled', enabled: false };

            registry.register(lowPriorityPlugin);
            registry.register(highPriorityPlugin);
            registry.register(disabledPlugin);

            const enabled = registry.getEnabled('generator');

            expect(enabled).toHaveLength(2);
            expect(enabled[0].name).toBe('high');
            expect(enabled[1].name).toBe('low');
        });
    });

    describe('enable/disable', () => {
        it('should enable a plugin', () => {
            const disabledPlugin = { ...mockPlugin, enabled: false };
            registry.register(disabledPlugin);

            registry.enable('test-plugin');

            const plugin = registry.get<Plugin>('test-plugin');
            expect(plugin?.enabled).toBe(true);
        });

        it('should disable a plugin', () => {
            registry.register(mockPlugin);

            registry.disable('test-plugin');

            const plugin = registry.get<Plugin>('test-plugin');
            expect(plugin?.enabled).toBe(false);
        });
    });

    describe('getStats', () => {
        it('should return correct statistics', () => {
            registry.register(mockGeneratorPlugin);
            registry.register(mockValidatorPlugin);
            registry.register({ ...mockPlugin, enabled: false });

            const stats = registry.getStats();

            expect(stats.total).toBe(3);
            expect(stats.enabled).toBe(2);
            expect(stats.byType.generator).toBe(2);
            expect(stats.byType.validator).toBe(1);
        });
    });

    describe('validateAll', () => {
        it('should run all validators for target', () => {
            const validValidator: ValidatorPlugin = {
                ...mockValidatorPlugin,
                name: 'valid',
                validate: () => ({ valid: true, errors: [] }),
            };

            registry.register(validValidator);

            const result = registry.validateAll({}, 'spec');

            expect(result.valid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });

        it('should collect errors from failing validators', () => {
            const invalidValidator: ValidatorPlugin = {
                ...mockValidatorPlugin,
                name: 'invalid',
                validate: () => ({ valid: false, errors: ['Error 1', 'Error 2'] }),
            };

            registry.register(invalidValidator);

            const result = registry.validateAll({}, 'spec');

            expect(result.valid).toBe(false);
            expect(result.errors).toContain('Error 1');
            expect(result.errors).toContain('Error 2');
        });
    });

    describe('event listeners', () => {
        it('should notify listeners on register', () => {
            const listener = jest.fn();
            registry.addEventListener(listener);

            registry.register(mockPlugin);

            expect(listener).toHaveBeenCalledWith('register', mockPlugin);
        });

        it('should notify listeners on unregister', () => {
            const listener = jest.fn();
            registry.register(mockPlugin);
            registry.addEventListener(listener);

            registry.unregister('test-plugin');

            expect(listener).toHaveBeenCalledWith('unregister', mockPlugin);
        });
    });

    describe('clear', () => {
        it('should remove all plugins', () => {
            registry.register(mockPlugin);
            registry.register(mockGeneratorPlugin);

            registry.clear();

            expect(registry.getAll()).toHaveLength(0);
        });
    });
});
