# MERN_VIDEO_CALL

Real-time chat and 1-on-1 HD video call web application built with the MERN stack, Socket.io, Tailwind CSS, and ZegoCloud.

## Tech Stack
- **Backend (`/backend`):** Node.js, Express.js, MongoDB (Mongoose), Socket.io, JWT (`bcryptjs`, `jsonwebtoken`), `cors`, `dotenv`
- **Frontend (`/frontend`):** React (Vite), React Router DOM, Tailwind CSS, Axios, `socket.io-client`, `lucide-react`, `@zegocloud/zego-uikit-prebuilt`
- **Deployment:** Multi-stage `Dockerfile` for single-service deployment on Render

## Local Setup

1. **Backend**
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run dev
   ```

2. **Frontend**
   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npm run dev
   ```

## Render Deployment (Docker)
Deploy the repository as a single **Web Service** using **Runtime: Docker**, and configure these environment variables:
- `MONGO_URI`
- `JWT_SECRET`
- `VITE_ZEGO_APP_ID`
- `VITE_ZEGO_SERVER_SECRET`
- `CLIENT_URL` *(optional)*
