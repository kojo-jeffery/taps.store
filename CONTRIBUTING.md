# Publishing to the Tap Store

The Store is one file, `registry.json`: a JSON array of apps, sorted by `id`. TAPs downloads it, shows
what is in it, installs from it and offers updates when it changes.

## Add an app

1. Put a `taps.json` in your app's folder. `apps/beacon` here is a complete example.
2. Commit it. Note the full commit hash.
3. Add an entry to `registry.json` and open a pull request. The check reads your `taps.json` at that
   commit and compares it with the entry.

## Entry fields

| Field                                     | What it is                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| `id`                                      | Lowercase letters, digits and dashes. The same as in `taps.json`.      |
| `name`, `description`, `author`           | Shown in the Store.                                                    |
| `version`                                 | The newest version. The same as the first item of `versions`.          |
| `repo`, `subdir`                          | HTTPS clone address, and the folder in it when the app is not at root. |
| `runtime`                                 | `bun`, `node`, `frankenphp`, `static` or `self`.                       |
| `tapsJson`                                | Raw HTTPS address of `taps.json` on the main branch.                   |
| `icon`                                    | An HTTPS image, or `""`.                                               |
| `tags`                                    | Up to six words.                                                       |
| `verified`                                | Always `false` for now.                                                |
| `versions`                                | Newest first, see below.                                               |

## Versions, and what is safe

```json
{
  "version": "1.0.1",
  "commit": "the full 40 character hash",
  "released": "2026-12-24",
  "status": "safe",
  "reason": "required unless the status is safe",
  "changes": "one or two sentences"
}
```

TAPs installs exactly the commit written here, so nobody can change an app after it was reviewed.

- `safe`: reviewed. Installs normally.
- `caution`: works, but the owner should read `reason` first. TAPs shows it before installing.
- `unsafe`: TAPs refuses to install it and warns everyone who has it. Keep the entry, so that the
  warning reaches them.

To publish an update, commit the app, then add a new first item to `versions` and change `version`.
Never edit the commit of a version that is already out.

An app that phones home, mines, or asks for credentials it does not need is marked `unsafe`.
