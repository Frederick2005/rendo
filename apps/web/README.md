# Rendo Web Application

This is the main web application for Rendo, built with TanStack Start, React, Vite, Tailwind CSS and shadcn/ui.

The workspace root currently owns the shared toolchain and dependency lockfile. Keep application source, routes, public assets and web-specific configuration in this directory. Shared packages belong in the repository-level `packages/` directory when they are introduced.

## Source layout

- `src/routes`: file-based route definitions and route layouts
- `src/modules`: domain-oriented product modules
- `src/components`: application-level shared components
- `src/server`: server-only services and security boundaries
- `src/hooks`, `src/styles`, `src/utils`: cross-cutting frontend utilities
- `public`: static assets served by the web application

Do not create placeholder business functionality. Add module files when the relevant implementation stage begins.
