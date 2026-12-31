# Help shape Madverse

Remember a shortcut to class or a favorite seat by Lake Mendota? Help us get that spot right.

## Share a campus detail

[Open the campus form](https://github.com/odysa/madison-simulator/issues/new?template=campus-detail.yaml) or add to an [existing report](https://github.com/odysa/madison-simulator/issues). A memory is enough. No coding experience needed.

Describe what you’d change. Give directions such as “On [Bascom Hill](https://odysa.github.io/madison-simulator/?start=bascom&mode=walk), facing Bascom Hall, just left of the Lincoln statue.” If the spot has changed, an approximate year or season helps.

GitHub issues are public. Leave out personal details, identifiable faces, room codes and invite links. Links to public photos or maps are welcome. Only upload material you have permission to share.

## Send a code change

Clone your fork of [the repository](https://github.com/odysa/madison-simulator). Run these commands from its root with Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Check your change, then run `npm run build` and a [relevant test](README.md#package-and-test). For example, `node tests/waterfront.mjs` checks the Terrace steps and docks.

In your pull request, describe how to see the change and what you tested. Before-and-after screenshots from the same angle help. Include sources and licenses for new art or data.
