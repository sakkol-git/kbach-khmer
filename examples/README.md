# Examples

| Folder    | Shows                                   |
| --------- | --------------------------------------- |
| `vanilla` | A border with plain JavaScript and Vite |
| `vue`     | A border in a Vue component             |

To run them inside this repository, see [Commands](../README.md#commands).

## Start your own project from one

Copy the folder to a place outside this repository. Inside the copy, run:

```bash
npm install kbach-khmer@latest
```

```bash
npm run dev
```

The first command also replaces `workspace:*` in `package.json`. That version links to
the library in this repository, so a plain `npm install` in the copy fails with
`Unsupported URL Type "workspace:"`.
