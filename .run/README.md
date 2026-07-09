# IntelliJ IDEA Run Configurations

Open the project in IntelliJ. These `.run/*.xml` files are automatically detected
as run configurations in the toolbar dropdown.

## Available Runners

| Configuration | What it does |
|--------------|--------------|
| Backend: Spring Boot | Starts the Offer Engine API (port 8080, local profile) |
| Backend: All Tests | Runs all 61 Java tests |
| Backend: Single Test | Runs one test class (edit class name before running) |
| Docgen: FastAPI | Starts the document renderer (port 8090) |
| Docgen: All Tests | Runs all 35 Python tests |
| Frontend: Vibe | Starts Angular vibe dev server (port 4200) |
| Frontend: Crafted | Starts Angular crafted dev server (port 4201) |
| Infra: Docker Up | Starts PostgreSQL + MinIO |
| Infra: Docker Down | Stops all Docker services |
| Infra: Full Stack | Starts everything in Docker |
