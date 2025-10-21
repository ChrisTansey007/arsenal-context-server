---
id: deploy-web-app
type: workflow
title: Deploy Web Application Workflow
tags: [deploy, workflow, production]
modified: 2025-10-20T12:00:00Z
version: 1
merge: [pre-deploy-checklist, deployment-script, post-deploy-verification]
---

# Deploy Web Application Workflow

## Pre-Deployment

1. **Code Review**
   - All PRs reviewed and approved
   - Tests passing
   - No merge conflicts

2. **Testing**
   - Unit tests: ✓
   - Integration tests: ✓
   - E2E tests: ✓
   - Security scan: ✓

3. **Documentation**
   - CHANGELOG updated
   - API docs updated
   - Deployment notes prepared

## Deployment Steps

### 1. Backup Current State

```bash
# Backup database
./scripts/backup-db.sh

# Tag current release
git tag -a v${VERSION} -m "Release ${VERSION}"
```

### 2. Build

```bash
npm run build
docker build -t myapp:${VERSION} .
```

### 3. Deploy

```bash
# Push to registry
docker push myapp:${VERSION}

# Deploy to staging
kubectl apply -f k8s/staging/

# Run smoke tests
npm run test:smoke

# Deploy to production
kubectl apply -f k8s/production/
```

### 4. Verify

```bash
# Health check
curl https://api.example.com/health

# Monitor logs
kubectl logs -f deployment/myapp

# Check metrics
open https://grafana.example.com
```

## Post-Deployment

1. Monitor error rates
2. Check performance metrics
3. Verify all features working
4. Announce deployment in Slack
5. Update status page

## Rollback Plan

If issues detected:

```bash
# Rollback deployment
kubectl rollout undo deployment/myapp

# Restore database if needed
./scripts/restore-db.sh
```

## Success Criteria

- [ ] All services healthy
- [ ] Error rate < 0.1%
- [ ] Response time P95 < 200ms
- [ ] No critical alerts
