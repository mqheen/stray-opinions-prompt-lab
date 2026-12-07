# Stray Opinions Prompt Lab

The prompt chain editor for [Stray Opinions](https://github.com/mqheen/stray-opinions). A prompt chain is an ordered list of LLM steps where each step's output feeds the next. The Stray Opinions app reads these chains from the database at request time, so editing one here changes what the live app generates. This README is the short one; the main repo's README explains the whole system.

## Screenshots

![Chain list with the two Live chains and a template chain](docs/screenshots/chains.png)
*The chain list. Make a cat and Spot a cat are Live.*

![Make a cat chain page with its steps, run form and recent runs](docs/screenshots/chain.png)
*A chain page: the steps with highlighted placeholders, the run form and recent runs.*

![An expanded Make a cat run showing prompts and responses](docs/screenshots/runs.png)
*One Make a cat run: the bio and roast steps with the prompt sent and the response.*

| Login, light | Login, dark |
| --- | --- |
| ![Login page in light theme](docs/screenshots/login-light.png) | ![Login page in dark theme](docs/screenshots/login-dark.png) |

## What you can do here

- Create, edit, duplicate and delete chains.
- Add, edit, delete and reorder steps. Reorder by drag and drop, with the Up and Down buttons, or from the keyboard: `j` / `k` select a step, `Enter` edits it, and `Cmd/Ctrl` + arrow up/down moves it.
- Get placeholder warnings while editing a step. Supported placeholders are `{{neighborhood}}`, `{{vibe}}`, `{{image_url}}`, `{{tone}}`, `{{prev.<output_key>}}`, `{{examples.bio}}` and `{{examples.tip}}`. A step that uses `{{prev.<output_key>}}` gets a warning if no earlier active step produces that output key.
- Run a chain with the inputs you choose and watch each step's output stream in, with latency and token counts per step.
- Test one step on its own. It uses the outputs from the chain's most recent successful run for the earlier steps.
- Save a run's result as a draft cat. The draft is saved only if the chain produced an image, a name and a bio.
- Browse recent runs and the media each chain produced.
- Click "Start from template" to create a three-step photo-caption chain.
- Switch between dark, light and system themes.

Chains the live app uses (`make_a_cat` and `spot_a_cat`) are marked Live and cannot be deleted from this tool. They can still be edited.

## How access is gated

Only admins can use the tool. There are three layers, the same as in the admin app:

1. `proxy.ts` sends anyone without a Supabase session to the login page. Sign-in is Google OAuth.
2. The app layout checks `profiles.is_superadmin`. Signed-in users who are not superadmins see a "Not authorized" page.
3. Server actions and the run and step-test routes check the flag again before doing anything. Row level security in the database is the backstop.

Reordering calls the database function `reorder_chain_steps()`, so step order stays unique while steps move.

## Stack

Next.js 16 (App Router), TypeScript, plain CSS, `@dnd-kit`, Supabase (auth and database), Groq for text steps, fal.ai for image steps, deployed on Vercel.

## Running locally

You need Node.js, a Supabase project with the Stray Opinions schema, and an account whose `profiles.is_superadmin` is true.

1. Run `npm install`.
2. Copy `.env.example` to `.env.local` and fill it in. `GROQ_API_KEY` and `FAL_KEY` are read only on the server. `NEXT_PUBLIC_ADMIN_URL` should point at the admin app, which is where cat links go.
3. In Supabase, add `http://localhost:3002/auth/callback` to the allowed redirect URLs, and enable the Google provider.
4. Run `npm run dev` and open http://localhost:3002.

## Credits

Built for Columbia's Designing for GenAI course.
