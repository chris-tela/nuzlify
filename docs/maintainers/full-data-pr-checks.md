# Full-data checks on contributor pull requests

Contributors' pull requests run CI against the public sample data only, so
about 350 backend tests skip. This page covers how the maintainer runs a pull
request's tests against the full private data, and how that's kept safe.

A pull request's code could read the private data and send it somewhere. So
three things happen in order:

1. **Screen (automatic, every push).** `scripts/screen_pr.py` matches a list
   of regular expressions against the diff, and a workflow posts one comment on
   the pull request with a verdict and the matching lines (file:line). It
   updates that comment on each push. It is an aid: it can miss things.
2. **Approval (maintainer only).** After reading the whole diff, the maintainer
   comments `/full-data` (or `/full-data <sha>`) on the pull request. A
   workflow records the pull request's head SHA at that moment and asks
   `nuzlify-data` to test exactly that commit. Commits pushed later are not
   tested until there's a new `/full-data`.
3. **Results.** `nuzlify-data` runs the tests and posts one comment on the
   pull request (updated on later runs): the SHA tested, pass/fail for the
   backend tests, frontend tests, rom hack validation and the API image, test
   counts, and the names of failing tests. Never logs, test output or
   tracebacks, since they can contain private data. It links to the private
   run, and sets a `full-data` commit status on the SHA.

## Using it

1. Read the pull request's diff, all of it. Read the screen comment and look
   hard at every high and medium finding.
2. Copy the `/full-data <sha>` line from the bottom of the screen comment and
   post it as a comment. With the SHA, the run is refused if someone pushed
   after you reviewed. Plain `/full-data` tests whatever the head is right then.
3. The bot reacts with *eyes*, then *rocket* and a reply with the SHA, the screen verdict
   for that commit, and a link to the run. A *confused* reaction and a reply mean it refused or
   failed, and the reply says why.
4. Results arrive as a comment from your account (the token is yours) and as the
   `full-data` status on the commit.

## The workflows

| Workflow | Repo | Trigger | Token permissions | Secrets | Runs PR code? |
|---|---|---|---|---|---|
| `pr-screen.yml` | nuzlify | `pull_request` | `contents: read` | none | No. Runs the **base** commit's `scripts/screen_pr.py` over `git diff` |
| `pr-screen-comment.yml` | nuzlify | `workflow_run` (after PR screen) | job 1: `contents: read`, `actions: read`, `pull-requests: read`. Job 2: `pull-requests: write` | none | No. Runs **main's** script; job 2 has no checkout |
| `full-data-command.yml` | nuzlify | `issue_comment` (created) | `contents: read`, `issues: write`, `pull-requests: read` | `NUZLIFY_DATA_DISPATCH_TOKEN` | No. Runs main's scripts, reads the head SHA from the API |
| `full-data-tests.yml` | nuzlify-data | push, pull_request, `workflow_dispatch` (`code_ref`, `pr_number`) | `contents: read` | `NUZLIFY_REPO_TOKEN` (checkout only), `NUZLIFY_PR_COMMENT_TOKEN` (`pending` and `report` jobs only) | **Yes**, in `test` and `image`, only after approval |

`full-data-tests.yml` also runs for pushes and pull requests in nuzlify-data,
and for a manual run with `code_ref`. Leave `pr_number` empty and
nothing is posted anywhere.

### Why this is safe against "pwn requests"

This follows GitHub Security Lab's
[Keeping your GitHub Actions and workflows secure Part 1: Preventing pwn requests](https://securitylab.github.com/resources/github-actions-preventing-pwn-requests/)
and GitHub's [Secure use reference](https://docs.github.com/en/actions/reference/security/secure-use):

- **Untrusted analysis runs under `pull_request`.** For fork pull requests it
  gets a read-only `GITHUB_TOKEN` and no secrets
  ([Events that trigger workflows](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#pull_request)).
  It also never runs the pull request's code: it checks out the base commit and
  only fetches the pull request's commits as git objects for `git diff`.
- **Writing happens in a `workflow_run` workflow,** which GitHub always runs from
  the default branch, so a pull request can't change it. It never checks out the
  pull request. It treats the artifact from the untrusted run as untrusted, as
  the article says: it reads only a PR number from it and checks that number
  against the API's record of the run's head SHA. It then recomputes the screen
  with main's script, so a pull request that edits `pr-screen.yml` or
  `screen_pr.py` can't fake a clean verdict. The job that holds
  `pull-requests: write` has no checkout and only posts text.
- **No `pull_request_target`.** The Secure use reference says workflows on
  `pull_request_target` or `workflow_run` "must not explicitly check out
  untrusted code", and none of these do.
- **The `/full-data` command** runs on `issue_comment`, which also runs only the
  default branch's workflow file. It checks the commenter's login
  (`chris-tela`), `author_association` (`OWNER`) and account type (`User`) in
  `scripts/full_data_command.py`. Matching the name alone isn't enough. Only
  `created` comments count, so editing an old comment can't trigger it.
- **No script injection.** The comment body, branch names and other
  attacker-controlled values reach scripts only through environment variables,
  never `${{ }}` inside `run:`, as the Secure use reference recommends. Values
  written to `$GITHUB_OUTPUT` are fixed words, numbers or validated hex SHAs.
- **Exact SHA.** nuzlify-data refuses a `pr_number` run unless `code_ref` is a
  full 40-character SHA, and checks that the checkout's `HEAD` is that SHA.
- **Secrets stay away from the tested code.** In nuzlify-data, `test` and
  `image` (which run the pull request's code) get `NUZLIFY_REPO_TOKEN` only in
  the checkout step, and every checkout uses `persist-credentials: false`, so no
  token is left in `.git/config`. `NUZLIFY_PR_COMMENT_TOKEN` is used only by the
  `pending` and `report` jobs. Those run on separate runners, run only
  nuzlify-data's own `.github/scripts/full_data_report.py`, and never check out
  nuzlify. The report reads step outcomes recorded by the runner, not by the
  tested code. It treats the JUnit files as untrusted: size-capped, every name
  validated against a strict pattern, parametrize ids dropped (they can hold
  game data), failure messages never read.
- **No caches** in nuzlify-data's workflow, so a tested commit can't poison a
  cache that a later trusted run restores. Don't add `cache:` or `actions/cache`
  there.

### What the screen flags

`scripts/screen_pr.py` matches regular expressions against the lines a pull
request adds. It never imports or runs them. Tests are in
`src/backend/tests/test_screen_pr.py`.

- **High:** network access (`requests`, `urllib`, `httpx`, `socket`,
  `getaddrinfo`, Node `http`/`net`/`dns`, `curl`, `wget`, `nc`, `ssh`, `nslookup`,
  `dig`, `/dev/tcp`), dumping the environment (`os.environ` as a whole,
  `process.env`, `printenv`, `/proc/*/environ`), token and data variables
  (`NUZLIFY_DATA_*`, `GITHUB_TOKEN`, `ACTIONS_*`, `GITHUB_ENV`/`OUTPUT`/`PATH`,
  `secrets.*`), runner commands that alter later steps, running programs
  (`subprocess`, `os.system`, `eval`/`exec`/`compile`, `child_process`,
  `new Function`, `sh -c`, `| bash`), native code and unpickling, interpreter
  hooks (`atexit`, `sys.settrace`, import hooks), obfuscation (base64, hex, rot13
  and zlib decoding, `atob`, long escaped strings, `chr()` chains, long
  base64-looking blobs), invisible or bidirectional Unicode, lines over 2000
  characters, SQL that runs programs, reads server files or defines functions
  (`COPY ... PROGRAM`, `pg_read_file`, `CREATE FUNCTION`, `DO $$`, psql `\!`
  and `\copy`), npm install hooks, dependencies from URLs, git or local paths, pip
  index options, symlinks. Also any change to `.github/`, Dockerfiles and
  compose files, `conftest.py`, `sitecustomize.py`, `*.pth`, `pytest.ini`,
  `.npmrc`, the data tooling (`sync_data.py`, `private_paths.py`, `dev_seed.py`,
  `validate_romhack.py`, `fetch_data.py`, `check_no_private_data.py`,
  `private-data.txt`, `.gitignore`), and the screen itself.
- **Medium:** browser `fetch`/XHR/WebSocket, paths from `private-data.txt`
  (such as `trainer_routes`), absolute, home or temp paths, `../..`, `chdir`,
  symlink and chmod calls, dynamic imports, pytest hooks and autouse fixtures,
  new or changed Python and npm dependencies, lines over 300 characters, long
  hex blobs, binary files. Also changes to the Makefile, requirements and
  `package.json`/lockfiles, test runner and bundler configs, test helper modules
  (they run at import) and `.gitattributes`.
- **Low** (listed, verdict unaffected): external URLs, files made executable.

Files under `sample-data/` and under the paths in `private-data.txt` are
generated or private data that contributors don't normally touch. A JSON, SQL,
CSV or TSV file there gets one high finding for the whole file, with its number
of added lines, instead of a finding for every long line (a regenerated
`sample.sql` would otherwise produce thousands). Its lines are still checked
for network, environment, secret, program-running, hook and SQL patterns, and
any match is named in that finding. Anything else in those folders (code,
`conftest.py`, `*.pth`, `package.json`, symlinks, binaries) is screened like any
other file.

The comment lists the first 50 high and medium findings and the first 50 low
ones. For the full list, run `python -I scripts/screen_pr.py --base <sha>
--head <sha>` on a checkout of main. The PR screen run's `pr-screen` artifact
also has it in `findings.json`, but the pull request can edit that workflow.

It flags plenty of harmless code: the app reads private paths, and tests use
`tempfile`. A finding is a prompt to read those lines. It doesn't judge the
contribution. A clean verdict doesn't make a change safe either.

## Setting it up (once)

You need two fine-grained personal access tokens. `NUZLIFY_REPO_TOKEN` in
nuzlify-data, which checks out nuzlify, is separate and stays as it is.

The permissions come from
[Permissions required for fine-grained personal access tokens](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens):

| API call | Used by | Permission |
|---|---|---|
| `POST /repos/{o}/{r}/actions/workflows/{id}/dispatches` | `/full-data` → nuzlify-data | **Actions: write** |
| `POST /repos/{o}/{r}/issues/{n}/comments`, `PATCH /repos/{o}/{r}/issues/comments/{id}` | results comment | Issues: write **or** Pull requests: write |
| `GET /repos/{o}/{r}/issues/{n}/comments`, `GET /repos/{o}/{r}/pulls/{n}` | find the old comment, check the head | Pull requests: read (included in write) |
| `POST /repos/{o}/{r}/statuses/{sha}` | `full-data` status | **Commit statuses: write** |
| `GET /user` | find which comments are yours | none |

`repository_dispatch` would need **Contents: write** on nuzlify-data, which can
push to the data repository. `workflow_dispatch` needs only Actions: write, so
it's the one used here.

### 1. Token that starts runs: `NUZLIFY_DATA_DISPATCH_TOKEN` (stored in nuzlify)

1. GitHub → your avatar → **Settings** → **Developer settings** →
   **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. Token name `nuzlify full-data dispatch`. Pick an expiration. Put the renewal date in your calendar:
   when it expires, `/full-data` replies that it couldn't start.
3. **Resource owner:** `chris-tela`.
4. **Repository access:** *Only select repositories* → `chris-tela/nuzlify-data`.
5. **Permissions** → **Repository permissions** → **Actions:** *Read and write*.
   Leave everything else at *No access*. *Metadata: Read-only* is added
   automatically.
6. **Generate token** and copy it.
7. Open `chris-tela/nuzlify` → **Settings** → **Secrets and variables** →
   **Actions** → **New repository secret**. Name `NUZLIFY_DATA_DISPATCH_TOKEN`,
   paste, **Add secret**.

Actions: write also lets the holder read, re-run and cancel nuzlify-data's
workflow runs, logs and artifacts. Logs can contain private data, so keep this
token in that one secret and nowhere else. Only `full-data-command.yml` uses it,
and that workflow runs from main. GitHub never passes secrets to workflows for
fork pull requests. Don't add it as a Dependabot or Codespaces secret.

### 2. Token that posts results: `NUZLIFY_PR_COMMENT_TOKEN` (stored in nuzlify-data)

1. Same place: **Generate new token**. Name `nuzlify-data results to PRs`, with
   an expiration.
2. **Resource owner:** `chris-tela`. **Repository access:** *Only select
   repositories* → `chris-tela/nuzlify`.
3. **Repository permissions:** **Pull requests:** *Read and write*, and
   **Commit statuses:** *Read and write*. Everything else *No access*.
4. Generate and copy it, then open `chris-tela/nuzlify-data` → **Settings** →
   **Secrets and variables** → **Actions** → **New repository secret**. Name
   `NUZLIFY_PR_COMMENT_TOKEN`.

Comments and statuses appear as your account. Pull requests: write also lets
the holder edit, label and close pull requests, but not merge them (merging
needs Contents: write). Only the `pending` and `report` jobs use the token, and
they never run nuzlify's code.

`issue_comment` and `workflow_run` workflows only run from the default branch,
so changes to `full-data-command.yml` or `pr-screen-comment.yml` take effect
once they're on `main`.

### 3. Optional: require it

To block merging until a full-data run passed, add the `full-data` status as a
required check in branch protection. Then every pull request needs a
`/full-data`, including docs-only ones, so you may prefer to leave it optional.

## Testing it safely

After setting up the tokens, or after changing any of these workflows, try it
on a throwaway pull request:

1. **Missing secret.** Before adding `NUZLIFY_DATA_DISPATCH_TOKEN`, comment
   `/full-data` on a test pull request. You should get the *eyes* and *confused* reactions and "Could
   not start", and the run log says the secret is not set. The nuzlify-data jobs
   `pending` and `report` fail the same way without `NUZLIFY_PR_COMMENT_TOKEN`.
2. **Screen.** From a branch (or a fork, from a second account), open a draft
   pull request that adds `scratch/screen_check.py` containing `import requests`.
   Keep it out of `src/backend/tests`, so no test imports it. The screen comment
   should say "high-risk" and list `scratch/screen_check.py:1`. Push a second
   commit: the same comment is updated, not duplicated, and shows the new SHA.
3. **Refusals.** From another account, comment `/full-data`: you get a polite
   refusal and nothing runs. As yourself, comment `/full-data 0000000`: refused,
   because the head doesn't match.
4. **A real run.** Comment the `/full-data <sha>` line from the screen comment.
   Check the reply, the new "Full-data tests for nuzlify#N at <sha>" run in
   nuzlify-data, the pending `full-data` status, and then the results comment
   and final status. Run it again: the results comment is updated, not added.
5. **Pushed after approval.** Push while a run is going. The results comment
   should note that the head moved, and nothing tests the new commit until you
   comment `/full-data` again.
6. Close the pull request and delete the branch.

## Limits

- **Your review is the real control.** After `/full-data`, the pull request's
  code runs with the private data on a runner with internet access. A
  malicious change you missed could upload the data. The screen lowers the
  chance of missing something. It doesn't remove it.
- The `image` job passes nuzlify-data's own short-lived, read-only
  `GITHUB_TOKEN` into the pull request's `Dockerfile` (that's how the image gets
  the data). The tested code can use it until the job ends.
- Failing test names are posted publicly. Parametrize ids are dropped, but a
  hostile test could still be named to carry a little data. Check new test
  names in the diff.
- First-time contributors' workflows wait for your approval in the Actions tab
  (a repository setting), so their screen comment appears only after you
  approve the run.
