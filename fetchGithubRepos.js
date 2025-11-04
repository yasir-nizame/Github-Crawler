import fetch from "node-fetch";
import fs from "fs/promises";
import "dotenv/config";

const GITHUB_API_URL = "https://api.github.com/graphql";
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

// ---------- GraphQL helper ----------
async function fetchGraphQL(query) {
  const res = await fetch(GITHUB_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(
      `❌ GitHub API Error: ${res.status} ${res.statusText}\n${text}`
    );
  }

  const json = await res.json();
  if (json.errors) {
    console.error("❌ GraphQL Errors:", json.errors);
  }
  return json.data;
}

// ---------- Core crawler ----------
async function fetchReposByStarRange(range) {
  console.log(`\n🔍 Fetching repos for stars: ${range}`);

  let hasNextPage = true;
  let cursor = null;
  let totalFetched = 0;
  const collected = [];

  while (hasNextPage && totalFetched < 1000) {
    const query = `
      {
        search(
          query: "stars:${range}",
          type: REPOSITORY,
          first: 100,
          after: ${cursor ? `"${cursor}"` : null}
        ) {
          pageInfo {
            hasNextPage
            endCursor
          }
          nodes {
            ... on Repository {
              id
              name
              owner { login }
              stargazerCount
            }
          }
        }
      }
    `;

    const data = await fetchGraphQL(query);
    const repos = data?.search?.nodes || [];
    if (repos.length === 0) break;

    collected.push(...repos);
    totalFetched += repos.length;

    console.log(
      `📦 Range ${range}: fetched ${repos.length}, total ${totalFetched}`
    );

    const pageInfo = data?.search?.pageInfo;
    cursor = pageInfo?.endCursor;
    hasNextPage = pageInfo?.hasNextPage;

    // small delay (GitHub rate-limit safety)
    await new Promise((r) => setTimeout(r, 1000));
  }

  console.log(`✅ Range ${range} completed — Total: ${totalFetched}`);
  return collected;
}

// ---------- Entry point ----------
async function main() {
  const starRanges = [
    ">50000",
    "10000..49999",
    "5000..9999",
    "1000..4999",
    "500..999",
  ];

  const allRepos = [];
  console.time("crawl-stars");

  for (const range of starRanges) {
    const repos = await fetchReposByStarRange(range);
    allRepos.push(...repos);
  }

  console.timeEnd("crawl-stars");
  console.log(`\n🎯 Total repositories fetched: ${allRepos.length}`);

  // save output for inspection
  await fs.writeFile("github_repos.json", JSON.stringify(allRepos, null, 2));
  console.log("💾 Saved results → github_repos.json");
}

main().catch((err) => {
  console.error("❌ Crawler failed:", err);
  process.exit(1);
});
