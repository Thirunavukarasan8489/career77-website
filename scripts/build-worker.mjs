import { build } from "esbuild";

/** Bundles the worker and the database commands into plain Node files that need no node_modules folder. */
await build({
  entryPoints: { "jobs/job-worker": "jobs/job-worker.ts", "jobs/read-file.worker": "modules/resume/read-file.worker.js", "scripts/database": "scripts/database.ts" },
  outdir: "dist",
  bundle: true,
  platform: "node",
  target: "node24",
  format: "cjs",
  sourcemap: false,
  logLevel: "warning",
  alias: { "server-only": "./scripts/stubs/server-only.js", "next/cache": "./scripts/stubs/next-cache.js" },
  // Optional MongoDB drivers that are loaded only when they are installed.
  external: ["kerberos", "@mongodb-js/zstd", "@aws-sdk/credential-providers", "gcp-metadata", "snappy", "socks", "aws4", "mongodb-client-encryption"],
  define: { "import.meta.url": "__importMetaUrl" },
  banner: { js: "const __importMetaUrl = require('url').pathToFileURL(__filename).href;" },
});
