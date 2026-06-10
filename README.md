# redmine-logtime

CLI tool to log time on Redmine issues for multiple users via Redmine REST API.

## Setup

```bash
cd tool/redmine-logtime
npm install
```

Edit `users.json` — add each user's Redmine API key:

```json
{
  "users": [
    { "name": "nguyen_van_a", "displayName": "Nguyen Van A", "apiKey": "abc123..." },
    { "name": "tran_thi_b",  "displayName": "Tran Thi B",  "apiKey": "xyz456..." }
  ]
}
```

> Get your API key from Redmine: **My account → API access key**.

## Usage

```bash
# Log 2h on issue #1234 for user at index 1 (today)
node index.js --url https://redmine.example.com --user 1 --issue 1234 --hours 2

# Log 1.5h with comment, specific date
node index.js --url https://redmine.example.com --user nguyen_van_a --issue 1234 --hours 1.5 --date 2026-06-10 --comment "Implemented login feature"

# Log for a different user by name
node index.js --url https://redmine.example.com --user tran_thi_b --issue 5678 --hours 3 --activity 9

# Set base URL via env var (avoid repeating)
export REDMINE_URL=https://redmine.example.com
node index.js --user 1 --issue 1234 --hours 2
```

## Options

| Option | Description |
|--------|-------------|
| `--url` | Redmine base URL (or `REDMINE_URL` env var) |
| `--user` | User name or 1-based index from `users.json` |
| `--issue` | Redmine issue ID |
| `--hours` | Hours to log (decimal OK, e.g. `1.5`) |
| `--date` | Date `YYYY-MM-DD` (default: today) |
| `--comment` | Work description |
| `--activity` | Activity ID (use `--activities` to list) |
| `--list-users` | List all configured users |
| `--activities` | List available time-entry activities from Redmine |
| `--help` | Show help |
