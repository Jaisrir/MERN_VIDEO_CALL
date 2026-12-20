# Stage 1: Build the React frontend with Vite
FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm install

COPY frontend/ ./

ARG VITE_ZEGO_APP_ID
ARG VITE_ZEGO_SERVER_SECRET

ENV VITE_ZEGO_APP_ID=$VITE_ZEGO_APP_ID
ENV VITE_ZEGO_SERVER_SECRET=$VITE_ZEGO_SERVER_SECRET

RUN npm run build

# Stage 2: Run the Express + Socket.io backend and serve built frontend
FROM node:20-alpine

WORKDIR /app/backend

ENV NODE_ENV=production

COPY backend/package*.json ./
RUN npm install --omit=dev

COPY backend/ ./
COPY --from=frontend-builder /app/frontend/dist /app/frontend/dist

EXPOSE 5000

CMD ["node", "server.js"]
