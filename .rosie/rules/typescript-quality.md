---
title: TypeScript Safety Defaults
tags: [typescript, node, quality]
intents: [refactor, implementation, bugfix]
priority: 4
---

Prefer strict and explicit TypeScript patterns:

- Avoid `any`; use unknown and narrow safely.
- Validate external input at boundaries.
- Return typed objects from utilities.
- Keep public function signatures stable.
- Add focused runtime checks where type system cannot guarantee safety.
