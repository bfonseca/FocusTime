FROM node:22-slim

# Instalar dependências para compilar better-sqlite3 se necessário
RUN apt-get update && apt-get install -y python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Build do Frontend
RUN npm run build

# Porta configurável
ENV PORT=3030
EXPOSE 3030

CMD ["npm", "start"]
