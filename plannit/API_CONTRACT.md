# PLANNIT — Backend API Integration Contract

All frontend network calls are in `src/services/` and go to the Express backend (`../backend`).
Base URL is configured via `.env`:

```env
VITE_BACKEND_URL=http://localhost:5000
```

---

## 1. AI chat

### `POST /api/chat`
Requires `Authorization: Bearer <token>`. Limit: 10 messages per minute for each user.

**Request body:**
```json
{
  "messages": [{ "role": "user", "content": "بدي أعمل خطوبة بإربد" }],
  "language": "ar"
}
```
- `messages`: 1 to 30 items (`role`: `"user" | "assistant"`, `content`: 1 to 4000 characters). The last one is from the user.
- `language`: `"ar" | "en"`.

**Response `200 OK`:**
```json
{ "success": true, "data": { "reply": "…", "mode": "live" } }
```
When no AI provider can answer: `{ "reply": null, "mode": "unavailable" }`.

Providers and keys are set in `backend/.env` (see `backend/.env.example`). Phone numbers and
emails are removed before text is sent to a provider.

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
