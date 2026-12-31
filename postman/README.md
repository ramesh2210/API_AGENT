# Postman Collection

This directory contains Postman collection and environment files for testing the Swagger AI Agent backend.

## Files

| File | Description |
|------|-------------|
| `Swagger-AI-Agent.postman_collection.json` | Complete API collection with request chaining |
| `Swagger-AI-Agent-Local.postman_environment.json` | Local development environment |

## Setup

1. **Import Collection**: In Postman, go to `File > Import` and select the collection JSON file.

2. **Import Environment**: Import the environment JSON file.

3. **Select Environment**: In Postman, select "Swagger AI Agent - Local" from the environment dropdown.

4. **Start Server**: 
   ```bash
   npm run dev
   ```

5. **Run Requests**: Start with "1.1 Import Spec from URL" and proceed in order.

## Request Chaining

The collection automatically stores variables for request chaining:

| Variable | Set By | Used By |
|----------|--------|---------|
| `specId` | Import Spec | All subsequent requests |
| `envId` | Create Environment | Environment operations |
| `envName` | Create Environment | Execution operations |
| `runId` | Plan Run / Execute Run | Status / Retry operations |
| `operationId` | List Operations | Execute Operation |

## API Sections

### 1. Spec APIs
- Import specs from URL, file, or git
- Get spec details and operations
- Validate specs

### 2. Environment APIs
- Create/update/delete environments
- Configure baseUrl, headers, auth

### 3. Execution APIs
- Plan test runs (full, by tag, single)
- Execute runs
- Get run status
- Retry failed tests

### 4. Test Generation APIs
- Generate Axios + Jest test code
- Include negative/auth/boundary tests

### 5. LLM APIs
- Build payloads from schema
- LLM-assisted payload generation

### 6. MCP APIs
- Tool discovery
- Generic tool invocation
- Agent-oriented endpoints

## Recommended Test Flow

1. **Import Spec** → Store `specId`
2. **List Operations** → Store `operationId`
3. **Create Environment** → Store `envId`, `envName`
4. **Plan Run** → Store `runId`
5. **Execute Run** → Test executes
6. **Get Run Status** → View results
7. **Generate Tests** → Get test code

## Environment Variables

| Variable | Default Value | Description |
|----------|---------------|-------------|
| `baseUrl` | `http://localhost:3000/api` | Server base URL |
| `specId` | (auto) | Current spec ID |
| `envId` | (auto) | Current environment ID |
| `envName` | `qa` | Current environment name |
| `runId` | (auto) | Current run ID |
| `operationId` | (auto) | Current operation ID |

## Troubleshooting

### "Could not get response"
- Ensure server is running: `npm run dev`
- Check port 3000 is not in use

### "specId not found"
- Run "1.1 Import Spec from URL" first

### "envName not found"
- Run "2.1 Create Environment" first

### LLM APIs fail
- Configure LLM provider in `.env.development`
- Set API key (GROQ_API_KEY, etc.)
