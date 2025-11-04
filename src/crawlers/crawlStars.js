import { fetchReposByStarRange } from "../services/githubService.js";
import { pool } from "../config/db.js";
import { delay } from "../utils/delay.js";

export async function crawlAndStoreRepos() {
  const starRanges = [
    ">50000",
    "10000..49999",
    "5000..9999",
    "1000..4999",
    "500..999",
  ];
  const insertQuery = `
    INSERT INTO repositories (id, owner, name, stars, language, url, created_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (id)
    DO UPDATE SET
      stars = EXCLUDED.stars,
      updated_at = CURRENT_TIMESTAMP;
  `;

  let total = 0;

  for (const range of starRanges) {
    const repos = await fetchReposByStarRange(range);
    for (const repo of repos) {
      await pool.query(insertQuery, [
        repo.id,
        repo.owner,
        repo.name,
        repo.stars,
        repo.language,
        repo.url,
        repo.created_at,
      ]);
    }

    total += repos.length;
    console.log(
      `✅ ${range} inserted (${repos.length}) — Total so far: ${total}`
    );
    await delay(3000);
  }

  console.log(`🎯 Total repositories stored: ${total}`);
}
