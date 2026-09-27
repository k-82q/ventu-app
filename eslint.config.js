// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
  },
  {
    // Prohibición 9: ninguna función/componente sobre 60 líneas.
    // En "warn" mientras se paga la deuda de las pantallas existentes;
    // pasa a "error" cuando el conteo llegue a cero.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/api/mock.ts"],
    rules: {
      "max-lines-per-function": ["warn", { max: 60, skipBlankLines: true, skipComments: true }],
    },
  },
]);
