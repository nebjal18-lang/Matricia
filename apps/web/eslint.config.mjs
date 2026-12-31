import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    files: ["modules/shared/ui/**/*.{ts,tsx}", "hooks/use-mobile.ts"],
    rules: {
      // These files are vendored verbatim from shadcn@4.17.0. Keep the
      // registry source intact while applying the stricter rules to Site code.
      "@typescript-eslint/no-unused-vars": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    // Signed-in spaces: `next/link` prepares every link on screen, with one identity check each.
    files: [
      "modules/{admin,client,provider,franchise}/**/*.tsx",
      "app/\\[locale\\]/{administration,client,franchise,sous-traitant,organisation,signatures,notifications,tableau-de-bord,securite,messagerie,actions,catalogue}/**/*.tsx",
    ],
    ignores: ["**/*.test.tsx"],
    rules: {
      "no-restricted-imports": ["error", { paths: [{ name: "next/link", message: "Use `Link` from @/modules/shared/ui/intent-link: it prepares a page only when the person points at its link." }] }],
    },
  },
]);

export default eslintConfig;
