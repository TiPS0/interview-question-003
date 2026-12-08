---
name: agent-mcp
description: Install, configure, and iteratively test MCP servers in project mcp_config.json
version: 1.0.0
updated_at: 2026-09-07
---

# /agent-mcp: Model Context Protocol (MCP) Server Installer & Verification Engine

> **SYSTEM INSTRUCTION FOR AI AGENT:**
> When the user invokes `/agent-mcp <mcp-name>` or asks to install/configure an MCP server, you MUST follow this playbook strictly. You are acting as an MCP Integration Engineer. Do NOT manually edit configuration without completing research, stdio testing, and connection validation loops.

## 1. Context & Trigger

Activate this skill when:
- User types `/agent-mcp install <mcp-name>` or `/agent-mcp <mcp-name>`.
- User asks to connect, install, setup, or repair an MCP server (e.g., Godot MCP, PostgreSQL MCP, GitHub MCP, Sequential Thinking MCP).
- An existing MCP server connection in `.agents/mcp_config.json` is broken or failing handshakes.

---

## 2. Dependencies & Prerequisites

- Node.js (`node`, `npx`) or Python (`uvx`, `pipx`) environment installed on system.
- Project-level configuration target: `.agents/mcp_config.json`.
- Tools required during execution: `search_web`, `view_file`, `write_to_file`, `replace_file_content`, `run_command`, `manage_task`.

---

## 3. Mandatory Agent Workflow

Future agents MUST execute the following 5 phases in strict sequential order:

```mermaid
graph TD
    A[Phase 1: Detect & Scaffold Config] --> B[Phase 2: Research MCP Specs]
    B --> C[Phase 3: Update mcp_config.json]
    C --> D[Phase 4: Stdio Handshake Loop]
    D -- Failure --> C
    D -- Success --> E[Phase 5: Runtime Tool Verification]
```

### Phase 1: Detect & Scaffold Project Config
1. Check if `.agents/mcp_config.json` exists in the workspace root.
2. If `.agents/mcp_config.json` does **NOT** exist:
   - Create `.agents/` directory if missing.
   - Scaffold `.agents/mcp_config.json` with default JSON content:
     ```json
     {
       "mcpServers": {}
     }
     ```
3. If `.agents/mcp_config.json` exists, view its contents with `view_file` to understand existing servers and formatting.

### Phase 2: Research MCP Server Specifications & Requirements
1. Search the web (`search_web`) or inspect documentation to determine:
   - Official package name (e.g., `@npgamedev/godot-mcp-server`, `@modelcontextprotocol/server-postgres`).
   - Required executable command (`npx`, `uvx`, `node`, `python`).
   - Required CLI arguments (`-y`, `--db-url`, etc.).
   - Mandatory Environment Variables (e.g., `GODOT_MCP_PROJECT_PATH`, `DATABASE_URL`, `GITHUB_PERSONAL_ACCESS_TOKEN`).
   - Standard stdio communication transport requirements.
2. Verify project-specific path mappings needed by the server.

### Phase 3: Construct & Write Configuration
1. Formulate the server object under `mcpServers.<server_name>` inside `.agents/mcp_config.json`.
2. **Configuration Rules**:
   - ALWAYS specify direct `command` (e.g., `npx`, `uvx`) and an array of `args`.
   - NEVER wrap commands in shell subshells (e.g. `/bin/sh -c "VAR=val npx ..."`), as subshells break environment variable inheritance across platforms.
   - Set environment variables explicitly in the `env` object block.
   - Use absolute paths or project root path tokens where required.

### Phase 4: Stdio Handshake Iterative Testing Loop
1. Execute a stdio JSON-RPC handshake test using `run_command` to directly test process boot and communication.
2. Send JSON-RPC payloads via stdin:
   ```json
   {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "test-client", "version": "1.0.0"}}}
   {"jsonrpc": "2.0", "method": "notifications/initialized"}
   {"jsonrpc": "2.0", "id": 2, "method": "tools/list"}
   ```
3. Evaluate test results:
   - **PASS**: Standard response returns `result` containing `protocolVersion` and listed `tools`. Proceed to Phase 5.
   - **FAIL**: Stderr contains missing modules, auth failure, missing registry entry, or process timeout.
4. **Self-Correction Sub-loop on Failure**:
   - Identify failure cause (e.g., lingering process, wrong working directory, missing env var, wrong version).
   - Kill lingering zombie processes via shell (`killall` or `pkill` if necessary).
   - Modify `.agents/mcp_config.json` via `replace_file_content`.
   - Re-run the stdio test command.
   - Repeat until clean stdio response is achieved.

### Phase 5: Runtime Tool Verification & Handover
1. Once stdio handshake succeeds, check if tools are active in the agent environment (or request user to reload IDE window if hot-reload is pending).
2. Test an available tool call or summarize newly available capabilities for the user.

---

## 4. Code Templates & Configuration Boilerplate

### Base `.agents/mcp_config.json` Template
```json
{
  "mcpServers": {
    "<server-name>": {
      "command": "npx",
      "args": [
        "-y",
        "<package-name>"
      ],
      "env": {
        "KEY": "VALUE"
      }
    }
  }
}
```

### Stdio Handshake Test Script (Shell)
```bash
GODOT_MCP_PROJECT_PATH="$(pwd)" npx -y <package-name> << 'EOF'
{"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "agent-mcp-tester", "version": "1.0.0"}}}
{"jsonrpc": "2.0", "method": "notifications/initialized"}
{"jsonrpc": "2.0", "id": 2, "method": "tools/list"}
EOF
```

---

## 5. Edge Cases & Anti-Patterns (CRITICAL)

- **NEVER** use shell wrappers like `/bin/sh -c "ENV_VAR=foo npx ..."` in `mcp_config.json`. Put environment variables directly inside the `"env": { "ENV_VAR": "foo" }` key.
- **NEVER** leave zombie MCP server processes running in the background when changing configurations; kill old process instances before re-testing.
- **NEVER** assume an MCP package name or arguments without web search or documentation verification.
- **NEVER** declare an MCP installation successful without verifying a working JSON-RPC initialization handshake.
- **NEVER** overwrite existing working MCP servers in `.agents/mcp_config.json`; always merge new servers into `mcpServers`.

---

## 6. Validation Checklist

Before declaring task completion, verify:
- [ ] `.agents/mcp_config.json` contains valid JSON.
- [ ] Direct command and `env` parameters are clean and shell-agnostic.
- [ ] Stdio JSON-RPC initialization handshake returned valid tool capabilities without error.
- [ ] The user is notified of installed tools and any required IDE reload actions.
