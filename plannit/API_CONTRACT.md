# PLANNIT — Backend API Integration Contract

All frontend network calls are centralized in `src/services/api.js`.
Base URL is configured via `.env`:

```env
VITE_API_URL=http://localhost:8000
```

---

## 1. Live Endpoints (Already Implemented in `server/main.py`)

### `GET /api/health`
Health check endpoint.

**Response `200 OK`:**
```json
{ "status": "ok" }
```

### `POST /api/chat`
Sends conversation history to the AI Event Planner (currently Groq proxy; drop-in replaceable with the team's custom AI model without changing the frontend).

**Request Body:**
```json
{
  "messages": [
    { "role": "assistant", "content": "Hi! I am Mohammad..." },
    { "role": "user", "content": "Help me plan a 200-guest wedding" }
  ],
  "language": "en"
}
```
- `messages`: array of 1–50 items (`role`: `"user" | "assistant"`, `content`: 1–4000 chars).
- `language`: `"en" | "ar"`.

**Response `200 OK`:**
```json
{ "reply": "I'd love to help you plan your 200-guest wedding..." }
```

---

## 2. Recommended Endpoints for Full Backend Integration

When replacing `src/context/AuthContext.jsx` and `src/context/AppDataContext.jsx` demo state with real database persistence, implement these endpoints:

### Authentication (`AuthContext.jsx`)
| Method | Endpoint | Request Body | Response |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | `{ email, password, role }` | `{ token, user: { id, name, email, phone, city, role, license, plan } }` |
| `POST` | `/api/auth/register` | `{ name, email, password, role, license? }` | `{ token, user }` |
| `POST` | `/api/auth/forgot-password` | `{ email }` | `{ message }` |
| `PATCH` | `/api/users/me` | `{ name, phone, city }` | `{ user }` |

### Catalog & Saved Services (`AppDataContext.jsx`)
| Method | Endpoint | Notes |
| :--- | :--- | :--- |
| `GET` | `/api/categories` | Returns bilingual `{ id, title: { en, ar }, shortLabel: { en, ar }, desc: { en, ar }, img, reviews, count }` |
| `GET` | `/api/services?category=&q=` | Returns bilingual services list matching `src/data/mockData.js` shape |
| `GET` | `/api/saved` | Returns authenticated user's saved service IDs |
| `POST` | `/api/saved/:serviceId` | Saves a service |
| `DELETE` | `/api/saved/:serviceId` | Removes a saved service |

### Availability & Bookings (`AvailabilityModal`, `Dashboard`, `ProviderDashboard`)
| Method | Endpoint | Request Body | Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/bookings` | — | Customer's booking inquiries (`id, serviceId, date, guests, notes, status`) |
| `POST` | `/api/bookings` | `{ serviceId, date, guests, notes }` | Created booking with `status: "pending"` |
| `GET` | `/api/provider/requests` | — | Incoming client requests for authenticated provider |
| `PATCH` | `/api/provider/requests/:id` | `{ status: "confirmed" \| "declined" }` | Updated request |

### Provider Listings (`ProviderDashboard.jsx`)
| Method | Endpoint | Request Body |
| :--- | :--- | :--- |
| `POST` | `/api/provider/services` | `{ titleEn, titleAr, categoryId, locationEn, priceRange, capacity, description }` |
| `PATCH` | `/api/provider/services/:id` | `{ available: boolean }` |
| `DELETE` | `/api/provider/services/:id` | — |

### Notifications (`HeaderActions.jsx`)
| Method | Endpoint | Notes |
| :--- | :--- | :--- |
| `GET` | `/api/notifications` | Returns bilingual notifications with `read: boolean` and target `route` |
| `PATCH` | `/api/notifications/:id/read` | Marks single notification read |
| `POST` | `/api/notifications/read-all` | Marks all notifications read |
