import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Port 5173 is the callback URL registered for the Cognito app client.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});
