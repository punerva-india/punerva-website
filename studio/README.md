# PUNERVA AI Studio

Internal workspace for the PUNERVA team. The product follows an approval-first workflow:

**AI prepares → team reviews → authorised person approves → platform executes.**

No content is automatically published.

## Phase 1 delivered

- Standalone workspace at `/studio/` within the existing Vercel project.
- Reuses the existing Supabase project and public publishable key.
- Uses a separate Supabase Auth storage key: `punerva-studio-auth`.
- Restricts login to accounts accepted by the existing `is_admin()` RPC.
- Adds a responsive forest-green / ivory dashboard shell and module navigation.
- Includes initial work-item and activity schema with RLS policies.
- Keeps customer login and the operations admin portal sessions separate.

## Team access

The existing authorised admin accounts are the access allow-list. The current `is_admin()` RPC returns a boolean, so this first iteration grants the same Studio access to all authorised admins. Fine-grained role permissions (CEO, CFO, HR, CO1, CO2) should be added after the existing role source is confirmed.

## Deploy

The Vercel project already deploys from this repository. Merging this branch into `main` will make the route available at:

`https://punerva-website.vercel.app/studio/`

Preview the feature branch first. No existing root website or admin portal files are modified.

## Supabase setup

1. Open the existing PUNERVA Supabase project.
2. Open SQL Editor.
3. Review and run `studio/schema.sql`.
4. Confirm that `public.is_admin()` exists and returns true for each of the five authorised team accounts.
5. Confirm RLS is enabled and policies are active.

The browser uses only the Supabase publishable key. Never expose a Supabase service-role/secret key or Gemini API key in frontend files.

## Phase 1 limitations

The module pages are navigation placeholders. AI generation, media uploads, FFmpeg rendering, Instagram Graph API insights, scheduling and publishing are not implemented yet. Those are later phases and will use server-side endpoints, verified Supabase sessions, usage controls and explicit human approval.

## Planned phases

- Phase 2: brand knowledge base, AI assistant, draft storage and approval queue.
- Phase 3: media library, video analysis, edit decision lists and server-side rendering.
- Phase 4: Meta app setup, Instagram insights and content calendar.
- Phase 5: approved publishing, audit trail, notifications and team-level permissions.
