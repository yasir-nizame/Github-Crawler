import fetch from "node-fetch";
import "dotenv/config";
import { delay } from "../utils/delay.js";

const GITHUB_API_URL = "https://api.github.com/graphql";
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

async function githubGraphQL(query, variables = {}) {
  const res = await fetch(GITHUB_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (res.status === 403) {
    const retryAfter = parseInt(res.headers.get("retry-after") || "60", 10);
    console.warn(`⚠️ Rate limited. Waiting ${retryAfter}s...`);
    await delay(retryAfter * 1000);
    return githubGraphQL(query, variables);
  }
  // Validate that the response is JSON
  const contentType = res.headers.get("content-type");
  if (!contentType || !contentType.includes("application/json")) {
    const text = await res.text();
    throw new Error(
      `GitHub API returned non-JSON response:\n${text.slice(0, 500)}`
    );
  }

  const json = await res.json();
  if (json.errors) console.error("❌ GraphQL Errors:", json.errors);
  return json.data;
}

export async function fetchReposByStarRange(range, limit = 1000) {
  console.log(`\n🔍 Fetching repos for stars: ${range}`);

  let cursor = null;
  let hasNextPage = true;
  let results = [];

  const query = `
  query($queryString: String!, $after: String) {
    search(query: $queryString, type: REPOSITORY, first: 100, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        ... on Repository {
          id
          name
          owner {
            login
          }
          stargazerCount
          url
          createdAt
          primaryLanguage {
            name
          }
        }
      }
    }
  }
`;

  while (hasNextPage && results.length < limit) {
    const data = await githubGraphQL(query, {
      queryString: `stars:${range} sort:stars-desc`,
      after: cursor,
    });

    const search = data.search;
    const repos = search.nodes.map((r) => ({
      id: r.id,
      owner: r.owner.login,
      name: r.name,
      stars: r.stargazerCount,
      language: r.primaryLanguage?.name || "Unknown",
      url: r.url,
      created_at: r.createdAt,
    }));

    results.push(...repos);
    hasNextPage = search.pageInfo.hasNextPage;
    cursor = search.pageInfo.endCursor;

    console.log(`📦 ${range}: ${results.length} repos so far...`);
    await delay(1000);
  }

  return results.slice(0, limit);
}
