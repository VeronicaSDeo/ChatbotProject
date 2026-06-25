# DocFinder – Doctor Directory + AI Chatbot

A full-stack doctor directory with an AI-powered symptom chatbot (n8n + Gemini).

## Project Structure
```
doctor-directory/
├── backend/                  ← Node.js + Express + MongoDB
│   ├── models/Doctor.js      ← Mongoose schema
│   ├── routes/doctors.js     ← API routes
│   ├── data/seed.js          ← Seeds 50 doctors into MongoDB
│   ├── server.js             ← Entry point
│   ├── .env                  ← Config (MongoDB URI, n8n URL)
│   └── package.json
│
├── frontend/                 ← React + Vite
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── FilterBar.jsx
│   │   │   ├── DoctorCard.jsx
│   │   │   └── Chatbot.jsx   ← Chat UI → sends to backend → n8n
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── N8N_SETUP.md              ← How to build the n8n workflow
└── README.md
```

---

## Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- n8n (local or cloud)
- Gemini API key

---

## Setup & Run

### 1. Backend
```bash
cd backend
npm install
# Edit .env → set MONGODB_URI and N8N_WEBHOOK_URL
npm run seed        # Inserts 50 doctors into MongoDB
npm run dev         # Starts on http://localhost:5000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev         # Starts on http://localhost:5173
```

### 3. n8n
```bash
# Install globally (once)
npm install -g n8n

# Start n8n
n8n start           # Opens at http://localhost:5678
```
Then follow `N8N_SETUP.md` to build the AI workflow.

---

## API Endpoints
| Method | URL | Description |
|--------|-----|-------------|
| GET | /api/doctors | All doctors (sorted by experience) |
| GET | /api/doctors?search=X | Search by name/specialty/hospital |
| GET | /api/doctors?specialty=X | Filter by specialty |
| GET | /api/doctors/meta/specialties | All unique specialties |
| GET | /api/doctors/:id | Single doctor |
| POST | /api/doctors/chat | Send symptoms → n8n AI → get doctors |

---

## How the Chatbot Works
```
User types symptoms
       ↓
React Chatbot.jsx
       ↓
POST /api/doctors/chat  (symptoms + all 50 doctors)
       ↓
Express backend
       ↓
POST to n8n Webhook
       ↓
n8n AI Agent (Gemini) analyzes symptoms + doctors
       ↓
Returns: { message, doctors[] } sorted by experience (seniority)
       ↓
Chatbot shows doctor cards inside chat
```

---

## Customization
- Add more doctors in `backend/data/seed.js` and re-run `npm run seed`
- Change chatbot colors in `frontend/src/components/Chatbot.jsx` (styles object)
- Change Gemini AI prompt in n8n workflow to tune suggestions
