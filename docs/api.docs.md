### Update Profile
**Endpoint:** `PATCH /api/profile/update`
**Auth Required:** Yes (Bearer Token)
**Description:** Updates the logged-in user's public and private profile details.

**Request Body (JSON):**
*Note: All fields are optional, but at least one field must be provided.*

| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `name` | `string` | Min: 2, Max: 50 characters. Allows letters, spaces, hyphens (`-`), and apostrophes (`'`). |
| `username` | `string` | Min: 3, Max: 30 characters. Alphanumeric and underscores (`_`) only. Must be unique. |
| `bio` | `string` | Max: 150 characters. Can be an empty string to clear the bio. |
| `avatar` | `string` | Must be a valid HTTP/HTTPS URL. Max length: 500 characters. |
| `coverImage` | `string` | Must be a valid HTTP/HTTPS URL. Max length: 500 characters. |

**Success Response (200 OK):**
Returns the newly updated private profile object.

**Error Responses:**
* `400 Bad Request`: Validation failed (e.g., URL exceeds 500 characters, invalid name format).
* `409 Conflict`: Username already taken by another user.