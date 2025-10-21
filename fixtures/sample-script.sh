#!/bin/bash
# ---
# id: backup-database
# type: script
# title: Database Backup Script
# tags: [backup, database, automation]
# modified: 2025-10-20T12:00:00Z
# version: 1
# ---

set -e

# Configuration
DB_PATH=${DB_PATH:-"./acs.db"}
BACKUP_DIR=${BACKUP_DIR:-"./backups"}
TIMESTAMP=$(date +%Y%m%d-%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/acs-${TIMESTAMP}.db"
RETENTION_DAYS=${RETENTION_DAYS:-7}

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Database Backup Script ===${NC}"

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Check if database exists
if [ ! -f "$DB_PATH" ]; then
    echo -e "${RED}Error: Database not found at $DB_PATH${NC}"
    exit 1
fi

# Perform backup
echo "Backing up database..."
sqlite3 "$DB_PATH" ".backup '$BACKUP_FILE'"

if [ $? -eq 0 ]; then
    BACKUP_SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
    echo -e "${GREEN}✓ Backup created: $BACKUP_FILE ($BACKUP_SIZE)${NC}"
else
    echo -e "${RED}✗ Backup failed${NC}"
    exit 1
fi

# Compress backup
echo "Compressing backup..."
gzip "$BACKUP_FILE"

if [ $? -eq 0 ]; then
    COMPRESSED_SIZE=$(du -h "${BACKUP_FILE}.gz" | cut -f1)
    echo -e "${GREEN}✓ Backup compressed: ${BACKUP_FILE}.gz ($COMPRESSED_SIZE)${NC}"
else
    echo -e "${YELLOW}⚠ Compression failed, keeping uncompressed backup${NC}"
fi

# Cleanup old backups
echo "Cleaning up old backups (older than $RETENTION_DAYS days)..."
find "$BACKUP_DIR" -name "acs-*.db.gz" -mtime +$RETENTION_DAYS -delete
OLD_COUNT=$(find "$BACKUP_DIR" -name "acs-*.db" -mtime +$RETENTION_DAYS | wc -l)

if [ "$OLD_COUNT" -gt 0 ]; then
    find "$BACKUP_DIR" -name "acs-*.db" -mtime +$RETENTION_DAYS -delete
    echo -e "${GREEN}✓ Removed $OLD_COUNT old backups${NC}"
fi

# List recent backups
echo ""
echo "Recent backups:"
ls -lht "$BACKUP_DIR"/acs-*.db.gz 2>/dev/null | head -5

echo -e "${GREEN}=== Backup Complete ===${NC}"
