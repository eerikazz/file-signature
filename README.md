# File Signature

File headers with project context, file path, and author attribution for `.vue`, `.ts`, and `.js` files.

**New files** get a header automatically:

```typescript
//
//  MyProject
//
//  Button.vue
//  @/components/ui/Button.vue
//
//  Created by [Your Name] on [Date].
//
```

**Moved or renamed files** update automatically and track contributors:

```typescript
//  Created by Erikas on 2025-12-22.
//  Updated by Alex on 2025-12-23.
//
```

**Configuration** is handled by a `.signature` file in your project root:

```
project=MyProject
author=Your Name
```

>This file is created automatically on first use with the project name from `package.json`. You can also use VS Code settings (`fileHeaderStamp.*`) for global defaults.

**Keyboard shortcut** to update the header manually.:\
Mac: `Cmd+Shift+H`\
Win: `Ctrl+Shift+H`

---

**Open Source**  
File Signature is open source! See the [source code](https://github.com/eerikazz/file-signature), report issues, or contribute on GitHub.

[Install from Marketplace](https://marketplace.visualstudio.com/items?itemName=byErikas.file-signature)\
[MIT License](LICENSE)
