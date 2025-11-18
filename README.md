# Ječná Docs — Live Collaborative Editor

This is a simple collaborative editor using Express + WebSocket (ws).

Features implemented:
- Real-time shared document: all clients see the same text and can edit it.
- Cursor/selection broadcast: when a user selects text, it's highlighted for others.
- Connected users list with colors and names.
- Connection status indicator: shows Connected / Disconnected; disables editing when disconnected.

Run locally:
1. Install dependencies:

   npm install

2. Start the server:

   npm start

3. Open http://localhost:3000 in multiple browser tabs to test collaboration.

Notes:
- Document synchronization is naive (full-text replace on edits). This is fine for demonstration but not optimal for large docs.
- Selection highlighting is implemented by wrapping the selected range in temporary spans. This is a simple approach and may have edge cases.

Extensions you can add for extra credit:
- Send only minimal diffs instead of full document text.
- Robust operational transforms or CRDT for concurrent edits.
- Better overlay-based cursor rendering without modifying DOM.

