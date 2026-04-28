import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);
const SIMDB = process.env.SIMDB_PATH || `${process.env.HOME}/.local/bin/simdb`;

async function runSimdb(...args) {
  const { stdout } = await exec(SIMDB, args, { timeout: 120000 });
  return stdout.trim();
}

const server = new McpServer({
  name: "simdb",
  version: "2.0.0",
});

// --- Simulator tools ---

server.tool(
  "simdb_list_databases",
  "List all SQLite databases available in iOS Simulator app containers, showing bundle identifiers, database names, and device names.",
  {},
  async () => {
    const output = await runSimdb("--list");
    return { content: [{ type: "text", text: output }] };
  }
);

server.tool(
  "simdb_list_tables",
  "List all tables in a simulator database. If no bundle_id is provided, uses the default database.",
  {
    bundle_id: z
      .string()
      .optional()
      .describe(
        "Bundle identifier or alias (e.g. 'com.mycompany.myapp' or 'construcao'). Omit to use default."
      ),
  },
  async ({ bundle_id }) => {
    const args = ["--tables"];
    if (bundle_id) args.push(bundle_id);
    const output = await runSimdb(...args);
    return { content: [{ type: "text", text: output }] };
  }
);

server.tool(
  "simdb_query",
  "Execute a SQL query against a simulator database and return the results. If no bundle_id is provided, uses the default database.",
  {
    sql: z.string().describe("The SQL query to execute"),
    bundle_id: z
      .string()
      .optional()
      .describe(
        "Bundle identifier or alias (e.g. 'com.mycompany.myapp' or 'construcao'). Omit to use default."
      ),
    mode: z
      .enum([
        "line",
        "box",
        "column",
        "csv",
        "json",
        "table",
        "markdown",
        "tabs",
      ])
      .optional()
      .default("line")
      .describe("SQLite output mode (default: line)"),
  },
  async ({ sql, bundle_id, mode }) => {
    const args = ["--query", sql, "--mode", mode || "line"];
    if (bundle_id) args.push(bundle_id);
    const output = await runSimdb(...args);
    return { content: [{ type: "text", text: output }] };
  }
);

server.tool(
  "simdb_schema",
  "Show the schema (CREATE TABLE statement) for a specific table. If no bundle_id is provided, uses the default database.",
  {
    table: z.string().describe("The table name to get the schema for"),
    bundle_id: z
      .string()
      .optional()
      .describe("Bundle identifier or alias. Omit to use default."),
  },
  async ({ table, bundle_id }) => {
    const sql = `.schema ${table}`;
    const args = ["--query", sql];
    if (bundle_id) args.push(bundle_id);
    const output = await runSimdb(...args);
    return { content: [{ type: "text", text: output }] };
  }
);

// --- Physical device tools ---

server.tool(
  "simdb_device_list",
  "List connected physical iOS devices (iPhones, iPads, etc).",
  {},
  async () => {
    const output = await runSimdb("device");
    return { content: [{ type: "text", text: output }] };
  }
);

server.tool(
  "simdb_device_tables",
  "List all tables in a database on a physical iOS device. Pulls the app container from the device (cached after first pull).",
  {
    device: z
      .string()
      .describe("Device name or identifier (e.g. \"Felipe's iPhone\")"),
    bundle_id: z
      .string()
      .describe(
        "Bundle identifier or alias (e.g. 'com.mobuss.Construcao.lobo' or 'construcao')"
      ),
    refresh: z
      .boolean()
      .optional()
      .default(false)
      .describe("Force re-pull the container from the device"),
  },
  async ({ device, bundle_id, refresh }) => {
    const args = ["device", device, bundle_id, "--tables"];
    if (refresh) args.push("--refresh");
    const output = await runSimdb(...args);
    return { content: [{ type: "text", text: output }] };
  }
);

server.tool(
  "simdb_device_query",
  "Execute a SQL query against a database on a physical iOS device. Pulls the app container from the device (cached after first pull).",
  {
    device: z
      .string()
      .describe("Device name or identifier (e.g. \"Felipe's iPhone\")"),
    bundle_id: z
      .string()
      .describe(
        "Bundle identifier or alias (e.g. 'com.mobuss.Construcao.lobo' or 'construcao')"
      ),
    sql: z.string().describe("The SQL query to execute"),
    refresh: z
      .boolean()
      .optional()
      .default(false)
      .describe("Force re-pull the container from the device"),
    mode: z
      .enum(["line", "box", "column", "csv", "json", "table", "markdown", "tabs"])
      .optional()
      .default("line")
      .describe("SQLite output mode (default: line)"),
  },
  async ({ device, bundle_id, sql, refresh, mode }) => {
    const args = ["device", device, bundle_id, "--query", sql, "--mode", mode || "line"];
    if (refresh) args.push("--refresh");
    const output = await runSimdb(...args);
    return { content: [{ type: "text", text: output }] };
  }
);

server.tool(
  "simdb_device_push",
  "Push the locally cached (and possibly modified) database back to a physical iOS device. WARNING: Make sure the app is force-quit on the device before pushing.",
  {
    device: z
      .string()
      .describe("Device name or identifier (e.g. \"Felipe's iPhone\")"),
    bundle_id: z
      .string()
      .describe(
        "Bundle identifier or alias (e.g. 'com.mobuss.Construcao.lobo' or 'construcao')"
      ),
  },
  async ({ device, bundle_id }) => {
    const output = await runSimdb("push", device, bundle_id);
    return { content: [{ type: "text", text: output }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
