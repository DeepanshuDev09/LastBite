import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), "");
  const url = process.env.SUPABASE_URL || fileEnv.SUPABASE_URL || "";
  const anonKey = process.env.SUPABASE_ANON_KEY || fileEnv.SUPABASE_ANON_KEY || "";
  const websiteLink = process.env.WEBSITE_LINK || fileEnv.WEBSITE_LINK || "";

  return {
    define: {
      "import.meta.env.SUPABASE_URL": JSON.stringify(url),
      "import.meta.env.SUPABASE_ANON_KEY": JSON.stringify(anonKey),
      "import.meta.env.WEBSITE_LINK": JSON.stringify(websiteLink),
    },
  };
});
