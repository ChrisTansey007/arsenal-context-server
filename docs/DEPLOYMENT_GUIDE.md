# Arsenal Context Server - Deployment Guide

Complete deployment guide for all supported platforms.

## Deployment Options

1. **Standalone Binary/NPM Package** - Simplest for development
2. **Docker** - Isolated containerized deployment
3. **Docker Compose** - Multi-service orchestration
4. **Systemd Service** - Production Linux deployments

---

## 1. Standalone Binary/NPM Package

### Installation

**From NPM:**
```bash
npm install -g arsenal-context-server
```

**From Source:**
```bash
git clone https://github.com/example/arsenal-context-server.git
cd arsenal-context-server
npm install
npm run build
npm link
```

### Running

```bash
acs --dir ~/arsenals --bind 127.0.0.1:4971
```

### Configuration File

Create `~/.arsenal/acs.json`:
```json
{
  "arsenalsDir": "/home/user/arsenals",
  "bind": "127.0.0.1:4971",
  "authMode": "token",
  "authToken": "your-secure-token-here",
  "logLevel": "info",
  "dbPath": "/var/lib/acs/acs.db"
}
```

### Process Management

**PM2 (Node.js process manager):**
```bash
npm install -g pm2
pm2 start acs --name arsenal-context-server -- --dir ~/arsenals
pm2 save
pm2 startup
```

---

## 2. Docker Deployment

### Build Image

```bash
docker build -t arsenal-acs:latest .
```

### Run Container

**Development:**
```bash
docker run -d \
  --name acs \
  -p 4971:4971 \
  -v ~/arsenals:/arsenals:ro \
  -e ACS_AUTH_MODE=dev \
  -e ACS_LOG_LEVEL=debug \
  arsenal-acs:latest
```

**Production:**
```bash
docker run -d \
  --name acs \
  --restart unless-stopped \
  -p 127.0.0.1:4971:4971 \
  -v /path/to/arsenals:/arsenals:ro \
  -v acs-data:/data \
  -e ACS_BIND=0.0.0.0:4971 \
  -e ACS_AUTH_MODE=token \
  -e ACS_AUTH_TOKEN=your-secure-token \
  -e ACS_LOG_LEVEL=info \
  arsenal-acs:latest
```

### Environment Variables

```bash
ACS_BIND=0.0.0.0:4971
ACS_ARSENALS_DIR=/arsenals
ACS_DB_PATH=/data/acs.db
ACS_AUTH_MODE=token
ACS_AUTH_TOKEN=your-secure-token
ACS_LOG_LEVEL=info
ACS_INDEX_WATCH=true
ACS_CACHE_SIZE=100
ACS_RATE_LIMIT=100
```

### Health Check

```bash
docker exec acs wget -q -O- http://localhost:4971/v1/health
```

### Logs

```bash
docker logs -f acs
```

### Update

```bash
docker pull arsenal-acs:latest
docker stop acs
docker rm acs
# Run container again with same command
```

---

## 3. Docker Compose Deployment

### Setup

Create `docker-compose.yml`:
```yaml
version: '3.8'

services:
  acs:
    image: arsenal-acs:latest
    container_name: arsenal-context-server
    restart: unless-stopped
    ports:
      - '127.0.0.1:4971:4971'
    volumes:
      - ~/arsenals:/arsenals:ro
      - acs-data:/data
    environment:
      - ACS_BIND=0.0.0.0:4971
      - ACS_ARSENALS_DIR=/arsenals
      - ACS_DB_PATH=/data/acs.db
      - ACS_AUTH_MODE=token
      - ACS_AUTH_TOKEN=${ACS_TOKEN}
      - ACS_LOG_LEVEL=info
      - ACS_INDEX_WATCH=true
    healthcheck:
      test: ["CMD", "wget", "-q", "-O-", "http://localhost:4971/v1/health"]
      interval: 30s
      timeout: 3s
      retries: 3
      start_period: 10s

volumes:
  acs-data:
```

Create `.env`:
```bash
ACS_TOKEN=your-secure-token-here
```

### Commands

**Start:**
```bash
docker-compose up -d
```

**Stop:**
```bash
docker-compose down
```

**Logs:**
```bash
docker-compose logs -f acs
```

**Update:**
```bash
docker-compose pull
docker-compose up -d
```

---

## 4. Systemd Service (Linux)

### Prerequisites

1. Node.js 18+ installed
2. User `arsenal` created
3. Directories created and owned by `arsenal`

### Setup

**1. Create user:**
```bash
sudo useradd -r -s /bin/false arsenal
```

**2. Install binary:**
```bash
sudo npm install -g arsenal-context-server
# Or copy built binary
sudo cp dist/cli.js /usr/local/bin/acs
sudo chmod +x /usr/local/bin/acs
```

**3. Create directories:**
```bash
sudo mkdir -p /var/lib/acs
sudo mkdir -p /etc/arsenal
sudo chown arsenal:arsenal /var/lib/acs
```

**4. Create config file:**
```bash
sudo tee /etc/arsenal/acs.json <<EOF
{
  "arsenalsDir": "/home/arsenal/arsenals",
  "bind": "127.0.0.1:4971",
  "authMode": "token",
  "authToken": "YOUR_SECURE_TOKEN_HERE",
  "dbPath": "/var/lib/acs/acs.db",
  "logLevel": "info",
  "indexWatch": true
}
EOF
```

**5. Create systemd service:**
```bash
sudo tee /etc/systemd/system/acs.service <<EOF
[Unit]
Description=Arsenal Context Server
Documentation=https://github.com/example/arsenal-context-server
After=network.target

[Service]
Type=simple
User=arsenal
Group=arsenal
WorkingDirectory=/home/arsenal
ExecStart=/usr/local/bin/acs --dir /home/arsenal/arsenals --db-path /var/lib/acs/acs.db
Restart=always
RestartSec=10

# Security hardening
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/acs

# Resource limits
LimitNOFILE=65535
MemoryLimit=512M

# Logging
StandardOutput=journal
StandardError=journal
SyslogIdentifier=acs

[Install]
WantedBy=multi-user.target
EOF
```

**6. Enable and start:**
```bash
sudo systemctl daemon-reload
sudo systemctl enable acs
sudo systemctl start acs
```

### Management

**Status:**
```bash
sudo systemctl status acs
```

**Logs:**
```bash
sudo journalctl -u acs -f
```

**Restart:**
```bash
sudo systemctl restart acs
```

**Stop:**
```bash
sudo systemctl stop acs
```

**Reload config:**
```bash
sudo systemctl reload acs
```

---

## Security Best Practices

### 1. Network Security

**Bind to localhost only (recommended):**
```bash
acs --bind 127.0.0.1:4971
```

**Use reverse proxy for external access:**
```nginx
server {
    listen 443 ssl http2;
    server_name acs.example.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://127.0.0.1:4971;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### 2. Authentication

**Always use token mode in production:**
```bash
acs --auth-mode token --auth-token $(openssl rand -hex 32)
```

**Store token securely:**
- Use environment variables
- Never commit to version control
- Rotate tokens regularly

### 3. File Permissions

```bash
# Database directory
sudo chmod 750 /var/lib/acs
sudo chown arsenal:arsenal /var/lib/acs

# Arsenals directory (read-only)
sudo chmod 755 /home/arsenal/arsenals
sudo chown arsenal:arsenal /home/arsenal/arsenals
```

### 4. Resource Limits

**Systemd:**
```ini
MemoryLimit=512M
LimitNOFILE=65535
CPUQuota=50%
```

**Docker:**
```bash
docker run --memory=512m --cpus=0.5 arsenal-acs
```

### 5. Monitoring

**Health checks:**
```bash
*/5 * * * * curl -f http://localhost:4971/v1/health || systemctl restart acs
```

**Log rotation:**
```bash
sudo tee /etc/logrotate.d/acs <<EOF
/var/log/acs/*.log {
    daily
    rotate 7
    compress
    delaycompress
    notifempty
    create 0640 arsenal arsenal
}
EOF
```

---

## Performance Tuning

### 1. Database Optimization

**SQLite WAL mode (automatic):**
- Improves concurrent read performance
- Reduces write latency

**Cache size:**
```bash
acs --cache-size 200  # 200MB cache
```

### 2. Index Optimization

**Disable watch for static content:**
```bash
acs --no-watch
```

**Periodic rebuilds:**
```bash
# Cron job
0 2 * * * curl -X POST http://localhost:4971/v1/index/rebuild
```

### 3. Rate Limiting

**Adjust based on load:**
```bash
acs --rate-limit 500  # 500 req/min
```

### 4. Connection Pooling

**Reverse proxy (nginx):**
```nginx
upstream acs {
    server 127.0.0.1:4971;
    keepalive 32;
}
```

---

## Backup and Recovery

### Database Backup

**Manual backup:**
```bash
sqlite3 /var/lib/acs/acs.db ".backup /backup/acs-$(date +%Y%m%d).db"
```

**Automated backup:**
```bash
#!/bin/bash
# /usr/local/bin/backup-acs.sh

BACKUP_DIR=/backup/acs
DB_PATH=/var/lib/acs/acs.db
DATE=$(date +%Y%m%d-%H%M%S)

mkdir -p $BACKUP_DIR
sqlite3 $DB_PATH ".backup $BACKUP_DIR/acs-$DATE.db"

# Keep only last 7 days
find $BACKUP_DIR -name "acs-*.db" -mtime +7 -delete
```

**Cron:**
```bash
0 3 * * * /usr/local/bin/backup-acs.sh
```

### Restore

```bash
# Stop service
sudo systemctl stop acs

# Restore database
cp /backup/acs-20251020.db /var/lib/acs/acs.db
sudo chown arsenal:arsenal /var/lib/acs/acs.db

# Start service
sudo systemctl start acs
```

---

## Troubleshooting

### Service won't start

**Check logs:**
```bash
sudo journalctl -u acs -n 50
```

**Common issues:**
- Database file permissions
- Arsenals directory not found
- Port already in use
- Invalid configuration

### High memory usage

**Monitor:**
```bash
docker stats acs
# or
ps aux | grep acs
```

**Solutions:**
- Reduce cache size
- Disable vector search
- Limit max tokens in compose requests

### Slow search performance

**Check index status:**
```bash
curl http://localhost:4971/v1/index/status
```

**Rebuild index:**
```bash
curl -X POST http://localhost:4971/v1/index/rebuild
```

**Optimize database:**
```bash
sqlite3 /var/lib/acs/acs.db "VACUUM;"
```

---

## Migration

### From 0.0.x to 0.1.0

1. **Backup database**
2. **Update binary/image**
3. **Run migrations** (automatic on start)
4. **Verify index status**

### Upgrade Strategy

**Zero-downtime (Docker):**
```bash
# Start new version
docker run -d --name acs-new -p 4972:4971 arsenal-acs:0.2.0

# Test
curl http://localhost:4972/v1/health

# Switch traffic (nginx)
# Update upstream port

# Stop old version
docker stop acs
docker rm acs
```

---

## Monitoring and Observability

### Prometheus Metrics (Future)

```yaml
# prometheus.yml
scrape_configs:
  - job_name: 'acs'
    static_configs:
      - targets: ['localhost:4971']
```

### Grafana Dashboard (Future)

- Request rate
- Response time (P50, P95, P99)
- Error rate
- Index size
- Cache hit rate

### Log Aggregation

**ELK Stack, Loki, etc.:**
```json
{
  "level": "info",
  "time": "2025-10-20T14:30:00Z",
  "method": "GET",
  "path": "/v1/search",
  "status": 200,
  "duration": 45,
  "msg": "Request completed"
}
```

---

## Support

- [GitHub Issues](https://github.com/example/arsenal-context-server/issues)
- [Documentation](https://github.com/example/arsenal-context-server/docs)
- [API Reference](https://github.com/example/arsenal-context-server/docs/API.md)
