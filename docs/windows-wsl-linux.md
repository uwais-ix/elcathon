# Windows, WSL, And Linux

## Windows

Use:

- PowerShell 7
- Docker Desktop with WSL2 backend
- Git for Windows
- Node.js and pnpm
- Java 21
- `uv`
- Task

Enable:

- Git long paths
- Windows Developer Mode for symlink-heavy Node installs

Avoid committing paths containing characters illegal on Windows. The current local `strategic|normal` corpus path is ignored and must remain local.

## WSL

Keep the repo under Linux storage:

```text
/home/uwaisix/elcathon
```

Avoid `/mnt/c/...` for the repo because Angular and Java file watching can be slow and unreliable there.

Use one Docker path:

- Docker Desktop WSL integration, or
- native Docker inside WSL

Do not mix both for the same project.

## Linux

Install Docker and add your user to the Docker group or use documented `sudo`.

If Angular file watching fails, raise inotify limits:

```bash
sudo sysctl fs.inotify.max_user_watches=524288
sudo sysctl fs.inotify.max_user_instances=1024
```

Use NVIDIA container runtime only if local Ollama GPU acceleration is required.

## Cross-Platform Command Surface

Prefer Task commands over OS-specific shell scripts:

```bash
task doctor
task infra:up
task dev
task test
```

Where platform-specific logic is unavoidable, hide it behind `scripts/` and call it from `Taskfile.yml`.
