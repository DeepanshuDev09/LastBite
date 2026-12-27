# LastBite demo rules

- Demo login: a role/user switcher over seeded users. No real auth.
- Money is in whole rupees. One booking = 1 unit. Token = ₹10, part of the price.
- Listing price must be at least ₹40.
- Discount is 30% at listing time, rising evenly to 50% at pickup_deadline.
- consume_by is at least 1 hour after pickup_deadline.
- A booking holds for 20 minutes, never past pickup_deadline.
- Max 2 taste bookings per customer per day (India time).
- Booking status: reserved, completed, declined, expired.
- Food past consume_by is never shown or donated.
