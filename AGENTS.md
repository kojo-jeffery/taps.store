# taps.store

- This repo is a submodule of the `taps` main repo. Git is the agent's job, not the owner's: work on
  `main`, commit here, then run `./sync.sh push` in the main repo. Its `AGENTS.md` has the full rules.
- Before a commit that touches `registry.json`, run `node .github/validate.mjs --offline`. After the
  push, `node .github/validate.mjs` also checks every pinned commit.
- A new app version takes two commits: first the app, then the registry entry with that commit's hash.
- Never change the `commit` of a version that is out. Mark a bad version `unsafe` with a `reason`.
