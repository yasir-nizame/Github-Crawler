import { initSchema } from "./config/db.js";
import { crawlAndStoreRepos } from "./crawlers/crawlStars.js";

async function main() {
  console.time("crawl-stars");
  await initSchema();
  await crawlAndStoreRepos();
  console.timeEnd("crawl-stars");
  console.log("✅ Crawl complete and stored in Postgres!");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Fatal Error:", err);
  process.exit(1);
});
