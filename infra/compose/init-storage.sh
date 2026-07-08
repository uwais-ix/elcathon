#!/bin/sh
set -e

: "${MINIO_ROOT_USER:=minioadmin}"
: "${MINIO_ROOT_PASSWORD:=minioadmin}"
: "${OBJECT_STORAGE_BUCKET:=elcathon-local}"

mc alias set local http://minio:9000 "${MINIO_ROOT_USER}" "${MINIO_ROOT_PASSWORD}"

if mc ls "local/${OBJECT_STORAGE_BUCKET}" > /dev/null 2>&1; then
  echo "Bucket '${OBJECT_STORAGE_BUCKET}' already exists."
else
  mc mb "local/${OBJECT_STORAGE_BUCKET}"
  echo "Bucket '${OBJECT_STORAGE_BUCKET}' created."
fi

mc anonymous set private "local/${OBJECT_STORAGE_BUCKET}"
echo "Bucket policy set to private."

echo "Storage initialisation complete."
