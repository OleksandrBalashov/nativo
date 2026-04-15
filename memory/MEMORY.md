# Project: Nativo

Marketplace for migrants in Europe to find specialists who speak their language.
Tech: Next.js 14, Supabase, Tailwind CSS, OpenAI GPT-4o-mini.

## Strict Rules

- **NEVER add flag emoji (🇺🇦 🇷🇺 🇩🇪 etc.) to language lists/selectors/labels.** Use plain text only: Українська, Русский, Deutsch, etc.
- Never auto-commit.

## Key Patterns

- Supabase PostgREST hard-caps at 1000 rows — use pagination loop for admin queries.
- After adding a DB column, explicitly name it in `.select()` instead of relying on `*` (schema cache may lag).
- Tailwind arbitrary variants `[&_h2]:`, `[&_p]:` etc. — used for rich text styling (@tailwindcss/typography NOT installed).
- Language priority order (population-based): uk > ru > tr > ar > pl > ro > de > en.
