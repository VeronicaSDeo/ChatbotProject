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
├── N8N_SETUP.md              
└── README.md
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
