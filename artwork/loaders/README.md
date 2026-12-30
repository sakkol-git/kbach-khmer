# Loaders

Ten loading animations in the style of Khmer ornament, made by an AI from the forms in
[`artwork/studies`](../studies/README.md). **No Khmer artist or specialist has reviewed them**, and
the movements are new: they are not a Khmer tradition.

- `<id>.svg` is the drawing at rest: one color, filled shapes only. Each shape is in a `<g>` with an
  `id`, and each group moves as one part. A group cannot hold another group.
- `records.json` is the record of each loader: names, sources, open questions, the studies it is
  based on, and how each group moves.

After changing either, run:

```bash
pnpm build:loaders
```

## Movements

A part takes a list of motions. Distances are in the SVG's own units and angles in degrees.

| `type`  | What it does                                         | Values                                   |
| ------- | ---------------------------------------------------- | ---------------------------------------- |
| `turn`  | Turns steadily                                       | `center`, `turns` per cycle              |
| `run`   | Repeats one piece of a pattern and moves it sideways | `direction`, `distance`, `times`         |
| `swing` | Turns between two angles and back                    | `center`, `from`, `to`, `phase`, `times` |
| `grow`  | Grows from a scale to full size and back             | `center`, `from`, `phase`, `times`       |
| `shift` | Moves away and back                                  | `x`, `y`, `phase`, `times`               |
| `fade`  | Goes from an opacity to solid and back               | `from`, `phase`, `times`                 |
| `trail` | Turns solid at once, then fades                      | `from`, `phase`, `times`                 |

`phase` (0 to 1) starts a part further into its movement, which makes waves. `times` repeats the
movement within one cycle. `step: true` makes a group one step of progress, in the order of the file.

The drawing at rest must be complete. It is what people see who asked for less motion.
