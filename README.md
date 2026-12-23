# UniKrew — Campus Super-App

**One board for your whole campus.**

UniKrew is a full-stack MERN platform built for college students to share campus moments and memes, buy and sell secondhand essentials, reunite lost items, share study material, and chat in real time — gated by college email OTP verification.

🔗 **Live Demo:** https://unikrew-beta.vercel.app  
⚙️ **Backend API:** https://unikrew-api.onrender.com/api/health  

> *Note: The backend runs on Render's free tier, so the very first request after a period of inactivity can take ~30–60 seconds to wake up.*

---

## Preview

<!-- Create a screenshots/ folder in the root directory, add clean screenshots, and uncomment these lines -->
<!--
| Auth (Light Mode) | Campus Feed (Dark Mode) |
| --- | --- |
| ![Login](./screenshots/login.png) | ![Feed](./screenshots/feed.png) |

| Marketplace | Lost & Found | Messages |
| --- | --- | --- |
| ![Marketplace](./screenshots/market.png) | ![Lost & Found](./screenshots/lost-found.png) | ![Messages](./screenshots/chat.png) |
-->

---

## Key Features

- **College Email Verification & Auth**
  - Registration verified with a 6-digit email OTP sent via the **Brevo HTTP API** (reliable on free cloud hosts where outbound SMTP is often blocked).
  - Login with JWT authentication, password visibility toggle, and a **Forgot Password** flow.
- **Campus Feed**
  - Post captions, multi-image carousels (up to 10 photos with arrow controls and touch swipe), and short videos.
  - Inline post composer, feed filters (`Latest`, `Popular`, `Photos`, `Videos`), likes, native/clipboard post sharing, and Quick Jump shortcuts.
  - Threaded comments with collapsible reply chains, highlighted `@username` mentions, and likes on both comments and replies.
- **Marketplace**
  - Buy and sell books, electronics, hostel essentials, and more with multi-image uploads (up to 10 photos).
  - Search, category pills (`Books`, `Electronics`, `Hostel`, `Other`), status filters, sorting, and one-tap **Mark Sold** toggles.
  - Built-in campus meetup safety notice reminding students to meet in busy daytime spots.
- **Lost & Found**
  - Report lost or found campus items with location details and multi-photo attachments.
  - Ownership-verification reminder, status filters (`Lost`, `Found`), **Mark Claimed** toggle, and direct **Chat** handoff to the poster.
- **Study Vault**
  - Upload and download handwritten notes, PYQs, and lab files as PDFs or multi-image sets (up to 10 images).
  - Search by subject/title, filter by category (`NOTES`, `PYQ`, `LAB`, `OTHER`), tag semesters, and track download counts.
- **Real-Time Messaging**
  - One-on-one chat powered by **Socket.io** with a split-pane desktop inbox, conversation search, listing context tags, and live unread alerts.
- **Privacy-First Profile Management**
  - Phone number, college email, and section stay private on the user's Profile page.
  - Upload or remove a profile photo (hosted via **Cloudinary**) and manage or delete your own posts, listings, and study materials.
- **Responsive Design & Theming**
  - Adaptive mobile-first bottom navigation and desktop sidebar layout with a **Light / Dark mode** toggle.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React, Vite, Tailwind CSS, Axios, Socket.io Client, Lucide React |
| **Backend** | Node.js, Express.js, Socket.io, Multer (memory storage) |
| **Database** | MongoDB Atlas, Mongoose |
| **Auth & Email** | JWT, Brevo HTTP API (transactional OTP email) |
| **Media Storage** | Cloudinary |
| **Deployment** | Vercel (Frontend), Render (Backend) |

---

## Project Structure

```text
unikrew/
├── client/                      # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   └── ImageCarousel.jsx
│   │   ├── pages/
│   │   │   ├── Auth.jsx
│   │   │   ├── Feed.jsx
│   │   │   ├── Listings.jsx     # Shared Marketplace & Lost/Found page
│   │   │   ├── Study.jsx
│   │   │   ├── Chat.jsx
│   │   │   └── Profile.jsx
│   │   ├── api.js               # Axios instance with JWT interceptor
│   │   ├── socket.js            # Shared Socket.io client
│   │   └── App.jsx
│   └── package.json
│
└── server/                      # Node.js + Express + Socket.io API
    ├── config/
    │   └── cloudinary.js
    ├── controllers/
    ├── middleware/
    ├── models/
    ├── routes/
    ├── utils/
    │   └── sendEmail.js         # Brevo HTTP API mail helper
    ├── server.js
    └── package.json
```

---

## API Overview

| Group | Base Path | Highlights |
| --- | --- | --- |
| **Health** | `/api/health` | `GET` service status check |
| **Auth** | `/api/auth` | Registration, email OTP verification, login & password reset |
| **Feed** | `/api/feed` | Create/fetch posts (up to 10 media files), likes, comments, `@mention` replies & reply likes |
| **Listings** | `/api/listings` | Create/fetch `BUY_SELL` and `LOST_FOUND` items, status toggle (`Mark Sold` / `Mark Claimed`) |
| **Study Vault** | `/api/study` | Upload/search/filter notes, PYQs & lab files, download counter |
| **Chat** | `/api/chat` | Start conversations & fetch message history (real-time delivery via Socket.io) |
| **Profile** | `/api/profile` | Fetch private profile + own content, upload/remove avatar, delete own posts/listings/study files |

---

## Local Setup

### Prerequisites
- Node.js 18+ (required for built-in `fetch` used in the Brevo email helper)
- MongoDB Atlas connection string
- Cloudinary account
- Brevo account & verified sender email *(optional locally — falls back to terminal OTP logs if omitted)*

### 1. Clone the repository
```bash
git clone [https://github.com/Abhishek-ko/unikrew.git](https://github.com/Abhishek-ko/unikrew.git)
cd unikrew
```

### 2. Backend setup
```bash
cd server
npm install
```

Create `server/.env`:
```env
PORT=5000
MONGO_URI=your_mongodb_atlas_uri
JWT_SECRET=your_jwt_secret
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
BREVO_API_KEY=your_brevo_api_key
EMAIL_FROM=your_verified_sender@gmail.com
CLIENT_URL=http://localhost:5173
```

Start the API server:
```bash
npm start
```

### 3. Frontend setup
Open a new terminal from the root folder:
```bash
cd client
npm install
```

Create `client/.env`:
```env
VITE_API_URL=http://localhost:5000
```

Run the dev server:
```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Deployment

- **Backend (Render):** Root directory `server`, build command `npm install`, start command `npm start`. Set all server env vars above (skip `PORT`; Render assigns it automatically) and set `CLIENT_URL` to your deployed Vercel URL (no trailing slash; comma-separate multiple origins if needed).
- **Frontend (Vercel):** Root directory `client`, framework preset `Vite`, and set `VITE_API_URL` to your Render backend URL (no trailing slash or `/api` suffix).

---

## Roadmap

- Restrict signups strictly to a single campus email domain for college rollouts
- Deep links (`?post=<id>`) for shared Feed posts
- Delete own comments & replies
- Post/comment reporting and admin moderation panel

---

## Author

**Abhishek Kumar** — [@Abhishek-ko](https://github.com/Abhishek-ko)

If you find this project useful or interesting, feel free to star the repo or open an issue with feedback.
