import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

// No alias to the library source: `kbach-khmer` resolves through the workspace
// dependency to the built package and its `exports` map.
export default defineConfig({
  plugins: [vue()],
});
