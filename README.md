# Virtual Prompt War — 3D Cricket Stadium Platform

**A cinematic, 3D-immersive cricket stadium experience where you don't browse — you enter.**

---

## 🚀 Live Experience

Landing → Click Enter → Sky View → Floodlights Activate → Seat-Level Landing → Pick Your Seat → Free Pass

---

## 🏗️ Tech Stack

| Layer       | Technology                        |
|-------------|-----------------------------------|
| Frontend    | Vite + Vanilla JS                 |
| 3D Engine   | Three.js                          |
| Animation   | GSAP (power2.inOut easing)        |
| Backend     | Firebase (Auth + Firestore + Functions) |
| Email       | Nodemailer (Gmail SMTP)           |
| QR Code     | qrcode (client-side)              |

---

## ⚡ Performance Architecture

The system uses **instanced rendering** (`THREE.InstancedMesh`) for stadium seating, batching thousands of seat geometries into a single GPU draw call — maintaining high FPS even at full stadium scale.

Camera transitions use **GSAP cubic easing** rather than linear lerp, producing a cinematic fly-in that feels physically weighted, not mechanical.

Additional performance decisions:
- Pixel ratio capped at `Math.min(devicePixelRatio, 2)`
- Shadows disabled (re-enabled dynamically if FPS allows)
- Frustum culling active (auto-culls off-screen geometry)
- Low-poly geometry throughout (no HDR, no physics)

---

## 🔐 Security Design

- **Zero frontend trust** — ticket writes only via Cloud Function (admin SDK bypasses Firestore rules)
- **Role assignment** done server-side via `onUserCreated` Auth trigger — never from client
- **Seat locks** have 10-minute TTL with atomic Firestore transactions (prevents double-booking)
- **Rate limiting** — 5 requests per minute per user (Firestore rolling counter)
- **Firestore rules** — users cannot escalate their own role, all ticket writes blocked client-side

---

## ⚙️ Setup

### 1. Install dependencies
```bash
npm install
cd functions && npm install && cd ..
```

### 2. Configure Firebase
```bash
cp .env.example .env
# Edit .env with your Firebase project config values
```

### 3. Run locally
```bash
npm run dev
```

### 4. Deploy Firebase backend
```bash
# Install Firebase CLI if needed
npm install -g firebase-tools

# Login and init
firebase login
firebase use your_project_id

# Set email config for Cloud Functions
firebase functions:config:set email.user="your@gmail.com" email.pass="your_app_password"

# Deploy everything
firebase deploy
```

---

## 🗄️ Database Collections

| Collection   | Purpose                              |
|-------------|--------------------------------------|
| `users`      | User profiles + role (user/admin)   |
| `matches`    | Active cricket matches               |
| `tickets`    | Generated seat passes                |
| `seatLocks`  | 10-min TTL locks (prevent double booking) |
| `rateLimits` | Per-user request rate tracking       |

---

## 👤 Admin Access

Admin email: `vismateoffice@gmail.com`

Role is assigned automatically via `onUserCreated` Cloud Function on first login. No manual setup needed.

---

## 📧 Email System

- **Confirmation**: Sent immediately when pass is generated
- **Reminder**: Scheduled every 60 minutes — sent to users with `status: 'selected'` tickets older than 30 minutes (seat picked but pass never confirmed)

---

## 🎟️ Ticket State Machine

```
none → selected → confirmed → approved
```

- `selected`: Seat picked in the UI (seat grid)
- `confirmed`: "Get Free Pass" clicked — Cloud Function runs
- `approved`: Cloud Function succeeded, email sent, Firestore written
