# Other MCP Servers

This directory is reserved for future MCP server extensions beyond the Swagger AI Agent.

## Purpose

When adding support for additional MCP servers (e.g., database access, file operations, other API protocols), their implementations should be placed here as separate subdirectories.

## Structure

```
otherServers/
├── README.md           # This file
├── <server-name>/      # Future server implementation
│   ├── tools/          # MCP tools for this server
│   └── index.ts        # Server registration
└── ...
```

## Guidelines

1. Each server should be in its own subdirectory
2. Follow the same pattern as `../swagger/tools/`
3. Register tools using the `McpToolRegistry`
4. Tools must delegate to application use cases (no direct infrastructure access)
5. Include proper TypeScript types and input validation

## Example Future Servers

- `database/` - Database query and management tools
- `filesystem/` - File system operations tools
- `graphql/` - GraphQL schema and operation tools
- `grpc/` - gRPC service tools
