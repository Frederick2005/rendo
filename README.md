# Rendo

A multi-tenant school management system (School ERP) by **Mathyra Technologies Ltd**. First market: Mbarara, Uganda.

**Status:** Stage 1 (project foundation). The application is a basic screen only; it stores no data. See [STATUS.md](STATUS.md).

## Where to look
| You want | File |
| --- | --- |
| Current progress and next step | [STATUS.md](STATUS.md) |
| Stages and completion tests | [docs/ROADMAP.md](docs/ROADMAP.md) |
| Full product requirements | [docs/requirements/PRODUCT_REQUIREMENTS.md](docs/requirements/PRODUCT_REQUIREMENTS.md) |
| Rules R1–R18 and decisions | [docs/APPROVED_RULES.md](docs/APPROVED_RULES.md) |
| Architecture and security | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md) |
| Questions awaiting the founder | [docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md) |
| Plain-language terms | [docs/GLOSSARY.md](docs/GLOSSARY.md) |

## Run it on your computer
You need [Node.js 22](https://nodejs.org) and Git.

```
git clone https://github.com/Frederick2005/rendo.git
cd rendo
corepack enable
pnpm install
pnpm dev
```

Then open http://localhost:3000. You should see "Rendo is being built". Stop it with Ctrl+C.

Run every check the same way GitHub does:

```
pnpm check
```
