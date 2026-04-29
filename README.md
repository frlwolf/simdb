# simdb

A CLI tool for inspecting and modifying SQLite databases inside iOS Simulator and physical iOS device app containers, plus a bundled MCP server for AI agent integration.

## What it does

- Find and open the SQLite database for any installed simulator app by bundle id (or alias).
- Pull the app data container off a physical iPhone/iPad and query the local copy.
- Push the (possibly modified) database back to a physical device.
- Ships with a Model Context Protocol (MCP) server so any MCP-capable agent (Claude Code, Cursor, Zed, Continue, Cline, custom clients, etc.) can run queries directly against your simulator/device databases.

## Prerequisites

- macOS with Xcode or Xcode Command Line Tools (`sqlite3`, `xcrun devicectl`)
- Node.js (only required for the MCP integration)
- An MCP-capable client (only required for MCP usage)

## Install

```bash
git clone <this repo url>
cd simdb
./install.sh
```

The installer:

- Copies `simdb` to `~/.local/bin/simdb`
- Installs the MCP server to `~/.local/share/simdb-mcp/`
- Auto-registers with Claude Code if the `claude` CLI is available (`--scope user`)
- Prints a JSON config snippet for other MCP clients

If `~/.local/bin` is not in your `PATH`, add it to your shell config:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

## CLI usage

```bash
# Simulator
simdb --list                         # list all simulator app databases
simdb <bundle-id-or-alias>           # find and open a database
simdb -t                             # list tables in the default db
simdb -q "SELECT * FROM ... LIMIT 5" # run a query

# Aliases
simdb alias myapp com.mycompany.myapp
simdb myapp -t

# Default (so 'simdb' alone opens the right db)
simdb default myapp

# Physical device
simdb device                                          # list connected devices
simdb device "Felipe's iPhone" myapp -t               # pull container, list tables
simdb device "Felipe's iPhone" myapp --refresh -t     # force re-pull
simdb push "Felipe's iPhone" myapp                    # push modified db back
```

Run `simdb --help` for the full reference.

## MCP integration

The bundled MCP server speaks the standard [Model Context Protocol](https://modelcontextprotocol.io) over stdio, so any MCP-capable client can use it.

### Claude Code

Auto-registered by `install.sh`. Restart your session or run `/mcp` to load.

To register manually:

```bash
claude mcp add --scope user --transport stdio simdb -- node ~/.local/share/simdb-mcp/server.mjs
```

### Other MCP clients (Cursor, Zed, Continue, Cline, etc.)

Add the following to your client's MCP server config (path/format varies by client):

```json
{
  "mcpServers": {
    "simdb": {
      "command": "node",
      "args": ["/Users/YOU/.local/share/simdb-mcp/server.mjs"]
    }
  }
}
```

Use the absolute path `node` resolves to (`which node`) if your client doesn't pick it up from PATH.

### Tools exposed

| Tool | What it does |
| --- | --- |
| `simdb_list_databases` | List all simulator databases |
| `simdb_list_tables` | List tables in a simulator db |
| `simdb_query` | Run SQL against a simulator db |
| `simdb_schema` | Show CREATE TABLE for a table |
| `simdb_device_list` | List connected physical devices |
| `simdb_device_tables` | List tables on a device db |
| `simdb_device_query` | Run SQL against a device db |
| `simdb_device_push` | Push the cached db back to a device |

## Notes on physical devices

- `simdb device` pulls the entire app data container to `/tmp/simdb-device/`, which is then queried locally. Subsequent calls reuse the cache; pass `--refresh` to re-pull.
- `simdb push` writes the local copy back to the device. **Force-quit the app before pushing** — overwriting a live database can corrupt state or crash the app.
- The pull/push uses `xcrun devicectl`, which requires the device to be paired, unlocked, and (for some operations) trusted by the Mac.

## Uninstall

```bash
rm -f ~/.local/bin/simdb
rm -rf ~/.local/share/simdb-mcp
claude mcp remove simdb 2>/dev/null || true
```

For other MCP clients, remove the `simdb` entry from their config manually.
