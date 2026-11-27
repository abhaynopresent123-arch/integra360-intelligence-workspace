// Independent Cloudflare build, separate from the working Lovable configuration.
import { defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { fileURLToPath } from "node:url";
export default defineConfig({
 plugins:[cloudflare({viteEnvironment:{name:"ssr"}}),tsconfigPaths(),tanstackStart({server:{entry:"server"}}),react(),tailwind()],
 resolve:{alias:{"@":fileURLToPath(new URL("./src",import.meta.url))},dedupe:["react","react-dom","@tanstack/react-router","@tanstack/react-query"]},
});
