# Decisions made while building

## 2026-12-18 · M-001
- Use one room per development process, two to four connected picks to start and no new picks after start. This matches the demo group size.
- Keep a private random token per tab. Refresh and transport reconnect recover a seat. A closed tab loses it, so restart the server to release abandoned seats. Independent tabs can simulate different phones.
- Use the host origin on port 5173 to enable start on a trusted LAN. The phone page on 5174 loads the server's own Socket.io client from port 3000. No user accounts or durable storage.
- Prefer en0 for the QR address on this Mac, with LAN_IP as an override. Scan to open the client, then type the code shown on the host.
