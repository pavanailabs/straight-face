import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Relative paths, so the site works from a project folder such as user.github.io/straight-face/.
export default defineConfig({ base: "./", plugins: [react()] });
