# Kubernetes Manifests

The base Kustomize resources describe PostgreSQL/pgvector, MinIO, Spring Boot, the FastAPI
renderer, and the canonical Angular application in the `elcathon` namespace.

Review image tags and replace the example Secret values before applying them:

```bash
kubectl kustomize infra/k8s/base
kubectl apply -k infra/k8s/base
kubectl -n elcathon get pods
```

Useful diagnostics:

```bash
kubectl -n elcathon logs -l app=elcathon-api --tail=100
kubectl -n elcathon logs -l app=elcathon-docgen --tail=100
kubectl -n elcathon logs -l app=elcathon-vibe --tail=100
```

For local inspection:

```bash
kubectl -n elcathon port-forward svc/elcathon-api 8080:8080
kubectl -n elcathon port-forward svc/elcathon-docgen 8090:8090
kubectl -n elcathon port-forward svc/elcathon-vibe 4200:80
kubectl -n elcathon port-forward svc/elcathon-minio 9001:9001
```

The ingress routes `/` to Angular and `/api` to Spring for the `elcathon.local` host.
