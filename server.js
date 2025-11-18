// Import necessary modules
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static('public'));

const PORT = process.env.PORT || 3000;

// Document state
let documentText = 'Vítejte v Ječná Docs!\nZačněte psát...';

// Connected clients: Map clientId -> { ws, name, color }
const clients = new Map();

function broadcast(obj, exceptWs = null) {
	const msg = JSON.stringify(obj);
	for (const [id, client] of clients) {
		try {
			if (client.ws.readyState === WebSocket.OPEN && client.ws !== exceptWs) {
				client.ws.send(msg);
			}
		} catch (e) {
			console.error('Broadcast error', e);
		}
	}
}

function sendUsersList() {
	const users = [];
	for (const [id, client] of clients) {
		users.push({ id, name: client.name, color: client.color });
	}
	broadcast({ type: 'users', users });
}

function randomColor() {
	const colors = ['#e6194b','#3cb44b','#ffe119','#4363d8','#f58231','#911eb4','#42d4f4','#f032e6'];
	return colors[Math.floor(Math.random() * colors.length)];
}

wss.on('connection', (ws) => {
	const id = uuidv4();
	const color = randomColor();
	clients.set(id, { ws, name: `User-${id.slice(0,4)}`, color });

	// Send init state
	ws.send(JSON.stringify({ type: 'init', id, color, text: documentText }));
	sendUsersList();

	ws.on('message', (msg) => {
		let data = null;
		try {
			data = JSON.parse(msg.toString());
		} catch (e) {
			console.warn('Non-JSON message received:', msg.toString());
			return;
		}

		const client = clients.get(data.id) || {}; 

		switch (data.type) {
			case 'join':
				if (clients.has(data.id)) {
					clients.get(data.id).name = data.name || clients.get(data.id).name;
				}
				sendUsersList();
				break;
			case 'doc':
				// Update document and broadcast
				documentText = data.text;
				broadcast({ type: 'doc', id: data.id, text: documentText }, ws);
				break;
			case 'cursor':
				// Broadcast cursor/selection info to others
				broadcast({ type: 'cursor', id: data.id, range: data.range }, ws);
				break;
			case 'ping':
				// keepalive
				ws.send(JSON.stringify({ type: 'pong' }));
				break;
			default:
				console.warn('Unknown message type', data.type);
		}
	});

	ws.on('close', () => {
		clients.delete(id);
		sendUsersList();
	});
});

server.listen(PORT, () => {
	console.log(`Server listening on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
	console.log('Shutting down...');
	wss.close();
	server.close(() => process.exit(0));
});

