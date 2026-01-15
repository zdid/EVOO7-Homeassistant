# Utiliser une image Node.js LTS avec support multi-architecture
FROM node:18-alpine

# Définir le répertoire de travail
WORKDIR /app

# Copier les fichiers de configuration et de build
COPY package*.json ./
COPY tsconfig.json ./

# Installer les dépendances de production uniquement
RUN npm install --production

# Copier le code source
COPY src/ ./src/
COPY config.json ./
COPY evoo7_datas.json ./

# Compiler le TypeScript
RUN npx tsc

# Créer le répertoire de logs
RUN mkdir -p /app/logs

# Commande de démarrage
CMD ["node", "dist/starter.js"]