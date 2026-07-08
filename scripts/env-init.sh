#!/bin/sh
set -e

ENV_FILE=".env"
ENV_EXAMPLE=".env.example"

if [ -f "${ENV_FILE}" ]; then
  echo "  ! ${ENV_FILE} already exists. Remove it first to re-initialise from ${ENV_EXAMPLE}."
  exit 0
fi

if [ ! -f "${ENV_EXAMPLE}" ]; then
  echo "  ✗ ${ENV_EXAMPLE} not found. Cannot initialise ${ENV_FILE}."
  exit 1
fi

cp "${ENV_EXAMPLE}" "${ENV_FILE}"
echo "  ✓ ${ENV_FILE} created from ${ENV_EXAMPLE}. Review and adjust values as needed."
