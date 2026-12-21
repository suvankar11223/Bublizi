# Security policy

## Environment variables and credentials

- Never commit real `.env`, `.env.local`, `.env.production`, service-account files, private keys, or provider credentials.
- Keep real values in the secret manager for the relevant hosting provider (for example, Render environment variables or GitHub Actions secrets).
- Commit only placeholder templates such as `.env.example`.
- Treat every `EXPO_PUBLIC_*` value as public: Expo embeds these values in the client application. Only publishable/client identifiers belong there.
- Never put Clerk secret keys, database URLs, Redis passwords, Firebase Admin private keys, Cloudinary API secrets, LiveKit secrets, Stream secrets, or server API keys in the frontend environment.
- Do not print secret values in logs, CI output, issues, pull requests, screenshots, or support messages.

## If a credential is committed or exposed

1. Revoke or rotate it at the provider immediately. Removing the file from the latest commit does not invalidate it.
2. Update the hosting environment with the replacement value and redeploy the affected service.
3. Verify the old credential no longer authenticates.
4. Remove the secret-bearing blobs from every affected Git ref and history, coordinating any force-push with collaborators.
5. Re-scan the repository and history for remaining credentials.

## Reporting

Do not publish credential values in a GitHub issue. Use the private security-reporting channel configured for this repository or the provider's credential-revocation process.
