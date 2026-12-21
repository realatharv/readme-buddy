# readme-buddy

![License](https://img.shields.io/badge/license-MIT-blue.svg) ![Language](https://img.shields.io/badge/language-TypeScript-brightgreen.svg) ![Version](https://img.shields.io/badge/version-1.0.0-orange.svg)

Every project deserves a better README.

A lightweight, offline CLI that inspects your repository and generates clean, accurate `README.md` files without fabricating dependencies, commands, or capabilities.

## Features

- **Automatic Project Detection:** Detects project name, languages, frameworks, package managers, dependencies, scripts, environment variables (from `.env.example`), configuration files, and directory structure.
- **Multi-Language Support:** Supports Node.js / JavaScript, TypeScript, Python, Rust, Go, and Java.
- **Multiple Templates:** Choose between `minimal`, `professional`, `open-source`, and `developer` styles.
- **Safe & Offline:** Never uploads project contents, never executes project scripts, never exposes `.env` secrets, and never overwrites an existing `README.md` without `--force`.

## Prerequisites

- Node.js (>= 18.0.0)

## Installation

```bash
npm install -g readme-buddy
```

Or run directly with `npx`:

```bash
npx readme-buddy
```

## Usage

```bash
# Generate README.md in the current directory
readme-buddy

# Preview the generated README without writing to disk
readme-buddy preview

# Specify a template style (minimal, professional, open-source, developer)
readme-buddy generate --template developer

# Overwrite an existing README.md
readme-buddy generate --force

# Write to a custom output path
readme-buddy generate --output DOCS.md
```

## Available Scripts

| Script | Command |
| --- | --- |
| `build` | `tsc` |
| `test` | `vitest run` |
| `lint` | `eslint src tests` |
| `typecheck` | `tsc --noEmit` |
| `format` | `prettier --write "src/**/*.ts" "tests/**/*.ts"` |

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

## License

This project is licensed under the **MIT** License. See [LICENSE](LICENSE) for details.
