DealGuard Vercel function-limit fix

Upload these files to the repository's main branch, preserving their paths:
- api/content.ts (new consolidated endpoint)
- server.ts (updated local Express routing)
- src/pages/app/ContentAnalyzerView.tsx (all five modes now call /api/content)

Then delete these obsolete Vercel API function files from the repository:
- api/content/analyze.ts
- api/content/gaps.ts
- api/content/ideas.ts
- api/content/script.ts
- api/content/strategy.ts

The resulting api/ tree contains 10 TypeScript route files. This ZIP does not include the rest of the app; it is a targeted patch package. Uploading it as a ZIP file to GitHub will not apply the changes automatically: extract it first, then upload/replace the listed files and delete the obsolete routes.
