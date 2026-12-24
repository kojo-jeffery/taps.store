# taps.store

The registry TAPs installs apps from. `registry.json` lists every app, every version, the exact commit
of each version, and whether it is safe.

TAPs reads `https://raw.githubusercontent.com/kojo-jeffery/taps.store/main/registry.json`.

There is one app for now: [Beacon](apps/beacon), which tests the whole path from install to share.
`templates/` holds starter projects to copy; they are not listed in the Store.

To add or update an app, see [CONTRIBUTING.md](CONTRIBUTING.md).

MIT licensed.
