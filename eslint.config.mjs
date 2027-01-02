import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** Browser files may import types, schemas and Server Actions from the backend folders, and nothing else. */
const noServerInClient = {
  meta: { type: "problem", schema: [], messages: { server: "A \"use client\" file can't import '{{path}}'. Use a schema, a Server Action, or `import type`." } },
  create(context) {
    const first = context.sourceCode.ast.body[0];
    if (first?.type !== "ExpressionStatement" || first.directive !== "use client") return {};
    return {
      ImportDeclaration(node) {
        const path = String(node.source.value);
        const typesOnly = node.importKind === "type" || (node.specifiers.length > 0 && node.specifiers.every((s) => s.importKind === "type"));
        if (!typesOnly && /^@\/(modules|middleware|config|utils|jobs)\//.test(path) && !/\.(schema|actions|types)$/.test(path)) context.report({ node, messageId: "server", data: { path } });
      },
    };
  },
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    plugins: { local: { rules: { "no-server-in-client": noServerInClient } } },
    rules: {
      "no-console": ["error", { allow: ["warn", "error"] }],
      "local/no-server-in-client": "error",
      "@next/next/no-location-assign-relative-destination": "off", // full page loads are deliberate: they start a new session and security policy
      "no-restricted-syntax": ["error", { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: "Only the JSON-LD component and the theme script may set raw HTML." }],
    },
  },
  { files: ["components/seo/json-ld.tsx", "app/layout.tsx"], rules: { "no-restricted-syntax": "off" } },
  {
    files: ["components/**/*.tsx", "app/**/page.tsx", "app/**/layout.tsx"],
    ignores: ["app/layout.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "JSXAttribute[name.name='className'] Literal[value=/#[0-9a-fA-F]{3,8}\\b/]", message: "Use a colour token from globals.css." },
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: "Only the JSON-LD component and the theme script may set raw HTML." },
      ],
    },
  },
  { files: ["components/seo/json-ld.tsx"], rules: { "no-restricted-syntax": "off" } },
  { files: ["scripts/**"], rules: { "no-console": "off" } },
  globalIgnores([".next/**", "out/**", "build/**", "dist/**", "coverage/**", ".data/**", "docs/**", ".github/**", "playwright-report/**", "test-results/**", "next-env.d.ts"]),
]);
