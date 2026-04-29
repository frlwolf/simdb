#!/bin/bash
set -euo pipefail

# simdb install script
# Installs the simdb CLI and the MCP server. Auto-registers with Claude Code
# if the `claude` CLI is available; otherwise prints config for other MCP clients.

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN_DIR="$HOME/.local/bin"
MCP_DIR="$HOME/.local/share/simdb-mcp"

echo "Installing simdb..."
echo ""

# --- Check prerequisites ---

if ! command -v sqlite3 >/dev/null 2>&1; then
    echo "Error: sqlite3 is not installed. Install it via Xcode CLI tools:"
    echo "  xcode-select --install"
    exit 1
fi

if ! command -v xcrun >/dev/null 2>&1; then
    echo "Warning: xcrun not found — physical device support will not work."
    echo "Install Xcode or Xcode CLI tools to enable it."
fi

# --- Install the CLI ---

mkdir -p "$BIN_DIR"
cp "$REPO_DIR/simdb" "$BIN_DIR/simdb"
chmod +x "$BIN_DIR/simdb"
echo "Installed: $BIN_DIR/simdb"

# Check PATH
if ! echo "$PATH" | tr ':' '\n' | grep -q "^$BIN_DIR$"; then
    echo ""
    echo "Note: $BIN_DIR is not in your PATH. Add this to your ~/.zshrc or ~/.bashrc:"
    echo "  export PATH=\"\$HOME/.local/bin:\$PATH\""
fi

# --- Install the MCP server ---

if ! command -v node >/dev/null 2>&1; then
    echo ""
    echo "Skipping MCP server: Node.js is not installed."
    echo "Install Node.js (https://nodejs.org) and re-run to enable MCP integration."
    exit 0
fi

mkdir -p "$MCP_DIR"
cp "$REPO_DIR/mcp/server.mjs" "$MCP_DIR/server.mjs"
cp "$REPO_DIR/mcp/package.json" "$MCP_DIR/package.json"

echo ""
echo "Installing MCP server dependencies..."
(cd "$MCP_DIR" && npm install --silent)
echo "MCP server installed at: $MCP_DIR"

# --- Register with MCP client ---

NODE_BIN="$(command -v node)"

if command -v claude >/dev/null 2>&1; then
    echo ""
    echo "Registering simdb MCP server with Claude Code..."
    if claude mcp list 2>/dev/null | grep -q "^simdb"; then
        echo "Already registered. To re-register, run:"
        echo "  claude mcp remove simdb && $0"
    else
        claude mcp add --scope user --transport stdio simdb -- "$NODE_BIN" "$MCP_DIR/server.mjs"
    fi
fi

echo ""
echo "MCP server is at: $MCP_DIR/server.mjs"
echo "For other MCP clients (Cursor, Zed, Continue, Cline, etc.), add this to your client's MCP config:"
echo ""
cat <<JSON
{
  "mcpServers": {
    "simdb": {
      "command": "$NODE_BIN",
      "args": ["$MCP_DIR/server.mjs"]
    }
  }
}
JSON

echo ""
echo "Done! Try:"
echo "  simdb --help"
echo "  simdb --list"
