# CounselTrack

Student counseling and guidance management for college admin, counselors, and students.

## Development

You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

Frontend runs at `http://localhost:8080`.

## Backend (Express + MongoDB)

The React UI talks to a Node.js API in `backend/`. Full setup, APIs, Excel formats, and Postman notes are in [`backend/README.md`](backend/README.md).

```sh
cd backend
npm install
# copy backend/.env.example to backend/.env and set MONGO_URI + JWT_SECRET
npm run seed
npm run dev
```

API: `http://localhost:5000/api`  
Health: `GET http://localhost:5000/api/health`

Default seeded login:

- Admin: `admin` / `admin123`
- Counselor: `EMP2001` / `EMP2001` (change password on first login)
- Student: hall ticket / hall ticket (change password on first login)

Optional frontend env (`VITE_API_URL`, default `http://localhost:5000/api`):

```
VITE_API_URL=http://localhost:5000/api
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
