FROM node:22-slim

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
