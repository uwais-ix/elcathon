# Elcathon Kubernetes Deployment

## Architecture

| Component | Type | Replicas | Service |
|-----------|------|----------|---------|
| elcathon-postgres | StatefulSet (pgvector/pg16) | 1 | Port 5432 |
| elcathon-minio | StatefulSet (MinIO) | 1 | Port 9000 (API), 9001 (Console) |
| elcathon-api | Deployment (Spring Boot) | 2 | Port 8080 |
| elcathon-docgen | Deployment (FastAPI) | 1 | Port 8090 |
| elcathon-vibe | Deployment (Angular) | 2 | Port 80 |
| elcathon-crafted | Deployment (Angular) | 2 | Port 80 |

All resources live in the `elcathon` namespace.

## Quick Start

```bash
# Deploy development environment
kubectl apply -k infra/k8s/overlays/development

# Deploy production
kubectl apply -k infra/k8s/overlays/production

# Deploy raw manifests (no overlays)
kubectl apply -k infra/k8s/base
```

## Check Status

```bash
# All resources
kubectl -n elcathon get all

# Pods with health
kubectl -n elcathon get pods -o wide

# Logs
kubectl -n elcathon logs -l app=elcathon-api --tail=50
kubectl -n elcathon logs -l app=elcathon-docgen --tail=50
kubectl -n elcathon logs -l app=elcathon-vibe --tail=50
```

## Scaling

```bash
# Manual scale
kubectl -n elcathon scale deployment elcathon-api --replicas=5
kubectl -n elcathon scale deployment elcathon-vibe --replicas=3

# Auto-scale (HPA)
kubectl -n elcathon get hpa -w
```

## Updating

```bash
# After rebuilding Docker images
kubectl -n elcathon rollout restart deployment/elcathon-api
kubectl -n elcathon rollout restart deployment/elcathon-docgen
kubectl -n elcathon rollout restart deployment/elcathon-vibe
kubectl -n elcathon rollout restart deployment/elcathon-crafted

# Rollout status
kubectl -n elcathon rollout status deployment/elcathon-api
```

## Port Forwarding (Local Testing)

```bash
# API
kubectl -n elcathon port-forward svc/elcathon-api 8080:8080

# Docgen
kubectl -n elcathon port-forward svc/elcathon-docgen 8090:8090

# Vibe frontend
kubectl -n elcathon port-forward svc/elcathon-vibe 8081:80

# Crafted frontend
kubectl -n elcathon port-forward svc/elcathon-crafted 8082:80

# Postgres (external client)
kubectl -n elcathon port-forward svc/elcathon-postgres 5432:5432

# MinIO console
kubectl -n elcathon port-forward svc/elcathon-minio 9001:9001
```

## Access Services

With ingress configured for `elcathon.local`:

| URL | Service |
|-----|---------|
| http://elcathon.local | Vibe (Angular SPA) |
| http://elcathon.local/api | Spring Boot API |
| http://elcathon.local/crafted | Crafted (Angular SPA) |

Add to `/etc/hosts` for local development:

```
127.0.0.1 elcathon.local
```

## Overlays

| Overlay | Replicas | Use Case |
|---------|----------|----------|
| `development` | 1 per deployment | Local dev, resource-constrained clusters |
| `production` | 3 for api, 2 for frontends | Production with HA and HPA |

## Pod Disruption Budget

The API deployment has a PDB ensuring at least 1 replica is always available during voluntary disruptions (node drains, cluster upgrades).

## Network Policy

All pods in the `elcathon` namespace can only communicate with other pods in the same namespace. Ingress and egress to other namespaces are denied by default.

## Destroy

```bash
kubectl delete namespace elcathon
```
