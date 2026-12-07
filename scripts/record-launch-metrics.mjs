import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const repository = 'suzhiboy/readmezoom'
const api = `https://api.github.com/repos/${repository}`
const directory = new URL('../.launch-metrics/', import.meta.url)
const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN

async function readGitHub(path) {
  const response = await fetch(`${api}${path}`, {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`GitHub ${path || 'repository'} returned HTTP ${response.status}`)
  return response.json()
}

try {
  if (!token) throw new Error('Set GH_TOKEN or GITHUB_TOKEN to a GitHub token with access to repository traffic.')
  const [repo, views, clones, referrers] = await Promise.all([
    readGitHub(''),
    readGitHub('/traffic/views'),
    readGitHub('/traffic/clones'),
    readGitHub('/traffic/popular/referrers'),
  ])
  const capturedAt = new Date().toISOString()
  const snapshot = { repository, capturedAt, stars: repo.stargazers_count, forks: repo.forks_count, views, clones, referrers }
  const file = new URL(`${capturedAt.replace(/[:.]/g, '-')}.json`, directory)
  await mkdir(directory, { recursive: true })
  await writeFile(file, `${JSON.stringify(snapshot, null, 2)}\n`, { flag: 'wx' })
  console.log(`Saved ${fileURLToPath(file)}`)
} catch (error) {
  console.error(`Could not record launch metrics. ${error.message}`)
  process.exitCode = 1
}
