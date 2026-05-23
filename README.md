# Twitter Skill

A Claude Code plugin for full Twitter/X API integration with OAuth 2.0 PKCE authentication and an optional Hermes Tweet/Xquik backend.

## Features

- **OAuth 2.0 PKCE Authentication** with 1Password CLI support
- **Tweet Operations**: Post, delete, read tweets and timeline
- **Engagement**: Like, unlike, retweet, unretweet
- **Search**: Search recent tweets
- **Hermes Tweet Backend**: Search X, read tweets, hydrate threads/replies, look up users, export followers, and gate write actions through Xquik
- **List Management**: Create, delete, manage list members
- **Rate Limit Tracking**: Real-time visibility into API limits

## Quick Start

```bash
# Install dependencies
pnpm install

# Set up credentials (supports 1Password or manual entry)
pnpm tsx scripts/twitter.ts setup

# Authenticate with Twitter
pnpm tsx scripts/twitter.ts auth

# Get your profile
pnpm tsx scripts/twitter.ts me
```

### Optional Hermes Tweet Backend

Use Hermes Tweet when a workflow needs X search, tweet/reply/thread reads, user lookup, follower export, bookmarks, trends, or account-scoped automation through Xquik instead of the Twitter OAuth backend.

```bash
export XQUIK_API_KEY=xq_your_key

# Check Hermes Tweet backend configuration
pnpm tsx scripts/twitter.ts --backend hermes-tweet check

# Search and read X content
pnpm tsx scripts/twitter.ts --backend hermes-tweet search "launch announcement" --limit 25
pnpm tsx scripts/twitter.ts --backend hermes-tweet thread 1234567890
pnpm tsx scripts/twitter.ts --backend hermes-tweet replies 1234567890

# Account-scoped reads
pnpm tsx scripts/twitter.ts --backend hermes-tweet --account brand_ops bookmarks
pnpm tsx scripts/twitter.ts --backend hermes-tweet user-tweets openai --limit 20
pnpm tsx scripts/twitter.ts --backend hermes-tweet followers openai --limit 50
```

Write actions remain opt-in. Confirm intent with the user, then set `HERMES_TWEET_ENABLE_ACTIONS=true` before running `post`, `reply`, `like`, `retweet`, `bookmark`, or delete-style commands through the Hermes Tweet backend.

## Commands

### Setup & Authentication
```bash
setup                             # Configure API credentials
auth                              # Run OAuth flow
check                             # Verify authentication status
```

### User
```bash
me [--email]                      # Get authenticated user info
user <username>                   # Get user by username
user-id <id>                      # Get user by ID
users <id1,id2,...>               # Get multiple users by IDs (max 100)
user-tweets <username> [--limit n] # Get recent tweets for a user with Hermes Tweet
followers <username> [--limit n]   # Export followers with Hermes Tweet
following <username> [--limit n]   # Export following with Hermes Tweet
```

### Tweets
```bash
post "text"                       # Post a tweet
reply <id> "text"                 # Reply through Hermes Tweet
delete <id>                       # Delete a tweet
tweet <id>                        # Get a single tweet
thread <id>                       # Read a thread with Hermes Tweet
replies <id>                      # Read replies with Hermes Tweet
tweets                            # Get my recent tweets
timeline                          # Get home timeline
```

### Engagement
```bash
like <id>                         # Like a tweet
unlike <id>                       # Unlike a tweet
retweet <id>                      # Retweet
unretweet <id>                    # Undo retweet
```

### Search
```bash
search "query" [--limit n]        # Search tweets
```

### Backend Options
```bash
--backend twitter                 # Use Twitter API v2 OAuth flow (default)
--backend hermes-tweet            # Use Hermes Tweet/Xquik for reads and gated actions
--account <handle>                # Select Xquik account for account-scoped commands
```

Hermes Tweet environment:
- `XQUIK_API_KEY` - Required for `--backend hermes-tweet`
- `XQUIK_BASE_URL` - Optional API base URL, defaults to `https://xquik.com`
- `XQUIK_ACCOUNT` - Optional default account for account-scoped commands
- `HERMES_TWEET_ENABLE_ACTIONS=true` - Required for write actions

### Lists
```bash
lists                             # Get my lists
list <id>                         # Get list details
list-members <id>                 # Get members of a list
list-add <list-id> <user-id>      # Add user to list
list-remove <list-id> <user-id>   # Remove user from list
list-create "name" [--private]    # Create a new list
list-delete <id>                  # Delete a list
```

## Rate Limit Tracking

Every API call logs rate limit status:
```
[rate-limit] /users/me: 1199997/1200000, resets in 13m
[rate-limit] /lists/.../members: 2/5 (low), resets in 14m
[rate-limit] /tweets: 0/50 (CRITICAL), resets in 5m
```

## Credential Setup

### Option 1: 1Password (Recommended)

If you have 1Password CLI installed, credentials are loaded from:
- `op://Development/Twitter Client ID/notesPlain`
- `op://Development/Twitter Client Secret/notesPlain`

### Option 2: Manual Configuration

Create `~/.config/twitter-skill/credentials.json`:
```json
{
  "client_id": "YOUR_CLIENT_ID",
  "client_secret": "YOUR_CLIENT_SECRET"
}
```

## Token Storage

Tokens are stored per-project at `.claude/twitter-skill.local.json`, allowing different projects to use different Twitter accounts.

## As a Claude Code Plugin

Add to your Claude Code plugins to use Twitter from any project:

```bash
# From Claude Code
/twitter post "Hello from Claude Code!"
/twitter timeline
/twitter lists
```

## License

MIT
