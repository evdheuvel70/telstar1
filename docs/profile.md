# Profile and account

`/account`, reachable from the user menu at the bottom of the sidebar. Every signed-in user can
edit their own profile; no privilege is needed.

## Sections

- **Personal details**: name (required), job title, email (required) and phone. The email here is
  the address shown on correspondence; it does not change the sign-in email.
- **Signature image**: PNG, JPEG or WebP, up to 2 MB. Checked by the file's bytes, not only its
  name or type. SVG is not accepted because it can carry scripts. A new upload replaces the old
  image (signatures are not versioned yet).
- **Language**: English, Nederlands, or "Same as browser". Stored on the profile and written to
  Paraglide's language cookie; applied again at sign-in, so the choice follows the user to any
  browser. The language switch in the sidebar user menu saves the choice too (POST /api/locale).
- **Organisations**: read only.

## Storage

- `profiles`: `full_name`, `job_title`, `email`, `phone`, `signature_path`, `locale`
  (`en`, `nl` or null for "same as browser"). Users can update only these columns, and only on
  their own row.
- Bucket `signatures` (private): objects at `<user id>/signature-<timestamp>.<ext>`. The owner
  manages their own folder; people who share a tenant with them can read it, which "send on
  behalf of" needs.

## Sender field (later)

`loadSenderProfile()` in `src/lib/server/profile/sender.ts` returns what the sender field type
will pass to its Handlebars partial:

```json
{ "name": "", "jobTitle": "", "email": "", "phone": "", "signature": "data:image/png;base64,..." }
```

The signature is a data URI so rendering (Gotenberg, email) needs no storage access. When sending
on behalf of someone else, load that person's profile instead (RLS allows it within a tenant).
