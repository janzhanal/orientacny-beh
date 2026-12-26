import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["android/**", "dist/**"]),
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      // the rest of its recommended set is for the React Compiler, which the app does not use
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
      // `condition && doSomething()` is used throughout as a shorthand conditional call.
      "@typescript-eslint/no-unused-expressions": ["error", { allowShortCircuit: true, allowTernary: true }],
      // JSON.parse falling back to a default on invalid stored data is intentional.
      "no-empty": ["error", { allowEmptyCatch: true }],
      // `any` is used deliberately as an escape hatch for known typing gaps
      // (Ionic custom-element event targets, native form elements, etc.).
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
]);
