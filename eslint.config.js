import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["node_modules", "dist", "editly", "runs", "fixtures"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
  {
    files: ["tests/generated/**/*.ts"],
    rules: {
      "@typescript-eslint/no-unused-vars": "warn",
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "child_process",
              message: "Generated scripts must use src/validators or src/runner.",
            },
            {
              name: "node:child_process",
              message: "Generated scripts must use src/validators or src/runner.",
            },
            { name: "sharp", message: "Generated scripts must use src/validators." },
            { name: "execa", message: "Generated scripts must use src/runner." },
          ],
          patterns: [
            {
              group: [
                "**/src/**",
                "!**/src/validators",
                "!**/src/validators/**",
                "!**/src/runner",
                "!**/src/runner/**",
              ],
              message: "Generated scripts may only import from src/validators and src/runner.",
            },
          ],
        },
      ],
    },
  },
);
