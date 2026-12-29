FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts --omit=dev
COPY *.mjs ./
USER node
CMD ["node","server.mjs"]
