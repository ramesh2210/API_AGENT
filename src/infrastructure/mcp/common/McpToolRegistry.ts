/**
 * MCP Tool Registry
 * Phase 10 - MCP Tool Integration
 * 
 * Registry for managing MCP tool handlers and their metadata.
 * Tools are registered with name, handler, and optional metadata.
 */

export type McpToolHandler = (payload: any) => Promise<any>;

/**
 * Tool metadata structure
 */
export interface McpToolMetadata {
  name: string;
  description: string;
  inputSchema?: object;
}

/**
 * Registered tool entry
 */
interface ToolEntry {
  handler: McpToolHandler;
  metadata?: McpToolMetadata;
}

export class McpToolRegistry {
  private tools: Map<string, ToolEntry> = new Map();

  /**
   * Register a new MCP tool
   * 
   * @param name - Unique tool name
   * @param handler - Tool handler function
   * @param metadata - Optional tool metadata
   */
  register(name: string, handler: McpToolHandler, metadata?: McpToolMetadata): void {
    if (this.tools.has(name)) {
      throw new Error(`Tool already registered: ${name}`);
    }
    this.tools.set(name, { handler, metadata });
  }

  /**
   * Get handler for a tool by name
   * 
   * @param name - Tool name
   * @returns Tool handler or undefined
   */
  get(name: string): McpToolHandler | undefined {
    return this.tools.get(name)?.handler;
  }

  /**
   * Get metadata for a tool by name
   * 
   * @param name - Tool name
   * @returns Tool metadata or undefined
   */
  getMetadata(name: string): McpToolMetadata | undefined {
    return this.tools.get(name)?.metadata;
  }

  /**
   * Get full entry (handler + metadata) for a tool
   * 
   * @param name - Tool name
   * @returns Tool entry or undefined
   */
  getEntry(name: string): ToolEntry | undefined {
    return this.tools.get(name);
  }

  /**
   * List all registered tool names
   * 
   * @returns Array of tool names
   */
  list(): string[] {
    return Array.from(this.tools.keys());
  }

  /**
   * List all registered tools with their metadata
   * 
   * @returns Array of tool metadata objects
   */
  listWithMetadata(): McpToolMetadata[] {
    return Array.from(this.tools.entries())
      .map(([name, entry]) => entry.metadata || { name, description: 'No description available' });
  }

  /**
   * Check if a tool is registered
   * 
   * @param name - Tool name
   * @returns True if tool exists
   */
  has(name: string): boolean {
    return this.tools.has(name);
  }

  /**
   * Unregister a tool
   * 
   * @param name - Tool name
   * @returns True if tool was removed
   */
  unregister(name: string): boolean {
    return this.tools.delete(name);
  }

  /**
   * Get count of registered tools
   * 
   * @returns Number of registered tools
   */
  count(): number {
    return this.tools.size;
  }

  /**
   * Clear all registered tools
   */
  clear(): void {
    this.tools.clear();
  }
}

export default new McpToolRegistry();

