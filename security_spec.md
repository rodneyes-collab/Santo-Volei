# Security Specification & Threat Model — Santo Vôlei

## 1. Data Invariants
1. **Player Integrity:** A player document cannot be created with negative skills (must be 1-5) or missing required metadata (name, gender, skill stats).
2. **Path Hardening:** Player and Match document IDs must match `^[a-zA-Z0-9_\-]+$` and be under 128 characters.
3. **Temporal Invariance:** All timestamp fields must respect server timestamp constraints.
4. **Match Integrity:** Matches must associate with players that exist, and outcomes (winner, score, ELO changes) must be locked once marked as terminal (finished).

## 2. Threat Vector Payloads ("Dirty Dozen")
- **Payload 1 (Identity Spoofing):** Attempting to write a player profile with a spoofed or different ID.
- **Payload 2 (Admin Promotion):** Writing an internal state or role to bypass controls.
- **Payload 3 (Skill Exploitation):** Submitting saque, ataque, defesa as `999` to break ranking calculations.
- **Payload 4 (Resource Poisoning):** Document ID containing a 10MB malicious buffer payload.
- **Payload 5 (State Shortcutting):** Attempting to directly complete a match as "winner: A" with invalid player references.
- **Payload 6 (Grave Robbing):** Overwriting a locked historical match outcome.
- **Payload 7 (Unsigned Write):** Writing a new match history entry without any active login session.
- **Payload 8 (Inconsistent Genders):** Adding invalid types inside the gender field.
- **Payload 9 (Date Spoofing):** Providing manual future dates for a match record.
- **Payload 10 (Negative ELO):** Injecting an initial ELO value of `-5000` to throw off balance.
- **Payload 11 (Duplicate Action):** Registering duplicate matches simultaneously.
- **Payload 12 (Self-Assigned Winner):** Altering match scores directly on client without authorization.

## 3. Deployment Strategy
Use `firestore.rules` containing global safety net, custom validation helpers, and secure CRUD paths.
