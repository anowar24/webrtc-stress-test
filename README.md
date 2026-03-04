# WebRTC Stress Test Web App

A web-based application for stress testing WebRTC servers with configurable camera connections.

## Features

- **Camera Preview**: Live camera feed preview
- **Configurable Connections**: Set number of simultaneous WebRTC connections
- **TURN Server Configuration**: Customizable STUN/TURN server settings
- **Real-time Status**: Live connection status monitoring
- **Camera Selection**: Choose from available camera devices

## Prerequisites

- Node.js installed
- Modern web browser with WebRTC support
- Camera device available
- WebRTC server running

## Installation

Run in the stress-test directory:

```bash
cd stress-test
npm install
```

## Usage

Start the development server:

```bash
npm run dev
```

Open your browser and navigate to `http://localhost:3000`

### Configuration

1. **WebRTC Server URL**: The endpoint for sending SDP offers
2. **Number of Connections**: How many simultaneous connections to create
3. **TURN Server Settings**: IP, port, username, and password for TURN server
4. **Camera Device**: Select which camera to use

### Testing

1. Configure your settings
2. Click "Start Stress Test" to begin
3. Monitor the camera preview and connection statuses
4. View detailed logs in the status area
5. Click "Stop Test" to end all connections

## How it works

1. Requests camera access and displays preview
2. Creates multiple RTCPeerConnection instances
3. Each connection adds the camera stream tracks
4. Generates SDP offers and sends to configured server
5. Sets server responses as remote descriptions
6. Monitors connection states in real-time

## Notes

- All connections share the same camera stream
- Default server URL matches the exam app configuration
- Connections are created simultaneously (not staggered)
- Browser must allow camera access for testing
- Status updates show connection state changes and errors

## Troubleshooting

- Ensure the video file exists and is readable
- Verify the server URL is correct and the server is running
- Check server logs for connection attempts
- If FFmpeg fails, ensure it's installed and in PATH