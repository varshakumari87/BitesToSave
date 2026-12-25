# BitesToSave backend (MongoDB source of truth)

## What changed
- Repaired the corrupted `controllers/foodController.js`.
- Standardized donations and requests on MongoDB/Mongoose. This matches `/api/food` and `/api/requests` used by the current food-list page.
- Kept the existing `/api/auth`, `/api/food`, and `/api/requests` route paths and response shape (`{ food: [...] }`) compatible with the current React pages.
- Added request ownership checks, duplicate-request protection, role checks, expiry handling, and real dashboard statistics.
- Added authenticated Gemini endpoint: `POST /api/ai/food-description`.
- Public registration only accepts `restaurant` and `ngo`; admin accounts must be created manually.

## Setup (Windows PowerShell)
1. Open the project `backend` folder:
   `cd path\to\BitesToSave\backend`
2. Install dependencies:
   `npm install`
3. Create your local environment file:
   `Copy-Item .env.example .env`
4. Edit `.env` and set your MongoDB connection string and a long random JWT secret. Add a Gemini key only if you want the AI description endpoint.
5. Start MongoDB Atlas access (Network Access) and database user permissions if using Atlas.
6. Start the API:
   `npm run dev`
7. Check in a browser:
   `http://localhost:5000/api/health`

## API
- `POST /api/auth/register` body: `{name,email,password,role}` where role is `restaurant` or `ngo`.
- `POST /api/auth/login` body: `{email,password}`. Returns `{token,user}`.
- `GET /api/auth/me` bearer token required.
- `PUT /api/auth/change-password` bearer token required; body `{currentPassword,newPassword}`.
- `GET /api/food` public; returns `{count,food}`.
- `POST /api/food` restaurant/admin bearer token required. Accepts the current AddFood page field names (`foodName`, `foodType`, `quantity`, `mealcount`, `isVegetarian`, `pickupDeadline`) and returns `{food}`.
- `GET /api/food/:id`, `PUT /api/food/:id`, `DELETE /api/food/:id`.
- `GET /api/food/stats` bearer token required.
- `POST /api/requests` NGO bearer token required; body `{foodId}`.
- `GET /api/requests` bearer token required; NGOs see their requests, restaurants see requests for their own donations, admins see all.
- `PUT /api/requests/:id` restaurant/admin bearer token required; body `{status:"approved"|"rejected"|"completed"}`.
- `POST /api/ai/food-description` restaurant/admin bearer token required; body `{foodName,foodType}`.

## Important frontend connection change still required
The current `frontend/src/pages/AddFood.jsx` posts to `/api/supabase/donations` without a login token. The completed backend uses MongoDB consistently, so change that page to POST `/api/food`, send `Authorization: Bearer ${localStorage.getItem("token")}`, and send the existing camelCase fields. Without this small frontend change, AddFood will not save to the same collection that FoodList reads. Also change the dashboard to fetch `/api/food/stats` instead of displaying fixed numbers.

## Supabase
The old Supabase route was unauthenticated and stored donations in a separate table from the MongoDB collection. It is intentionally no longer mounted by this backend to prevent two competing donation data stores. Keep your Supabase project/data as-is until you decide whether to migrate it; this replacement does not delete Supabase data.

## Security
Never commit `.env`. Rotate credentials if the old ZIP was shared or uploaded outside your trusted environment. Use a unique JWT secret. Do not expose the Supabase service-role key in frontend code.
