#!/bin/bash

# Activer buildx si ce n'est pas déjà fait
docker buildx create --use 2>/dev/null || true

# Builder l'image multi-architecture
docker buildx build \
  --platform linux/amd64,linux/arm64,linux/arm/v7 \
  --tag evoo7-connector:latest \
  --output "type=image,push=false" \
  .

echo "✅ Build multi-architecture terminé"
echo "📦 Images disponibles pour: amd64, arm64, arm/v7"