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
{ "message": "بدي أعمل خطوبة بإربد", "language": "ar" }
```
- `message`: 1 to 4000 characters. The server keeps the conversation.
- `language`: `"ar" | "en"`.

**Response `200 OK`:**
```json
{ "success": true, "data": { "reply": "…", "mode": "live", "details": { "eventType": "engagement", "city": "irbid", "date": "2026-12-26", "guests": 150, "budget": 1500, "services": ["venues"] } } }
```
`details` is what the server remembers about the event; every field is optional. Dates are computed by
the server in Amman time, and `city` is a fixed key and `services` are category slugs.

`suggestions` holds the real listings for what the message asked about, one group for each service:
`[{ "category": "venues", "note": "…", "listings": [ { …public listing card…, "over": 40 } ] }]`. It is `[]`
when the message did not touch a search. `over` is how much more than the budget, or `null`.

When no AI provider can answer: `{ "reply": null, "mode": "unavailable", "details": { … } }`, and nothing is saved.

### `GET /api/chat/history`
The signed-in user's latest 50 messages, oldest first:
`{ "messages": [{ "id", "role": "user" | "assistant", "content", "createdAt" }], "details": { … } }`.

### `DELETE /api/chat/history`
Deletes the signed-in user's conversation and the remembered event details ("New chat").

### `POST /api/chat/booked`
Body `{ "bookingId": string, "language": "ar" | "en" }`. Saves the "request sent" line in the
conversation, once. 404 when the booking is not the signed-in user's.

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
