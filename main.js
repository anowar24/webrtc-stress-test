// main.js - WebRTC Stress Test Frontend

class WebRTCStressTest {
    constructor() {
        this.connections = [];
        this.localStream = null;
        this.isRunning = false;

        this.initElements();
        this.initCameraSelect();
        this.bindEvents();
    }

    initElements() {
        this.serverUrlInput = document.getElementById('serverUrl');
        this.numConnectionsInput = document.getElementById('numConnections');
        this.turnIpInput = document.getElementById('turnIp');
        this.turnPortInput = document.getElementById('turnPort');
        this.turnUserInput = document.getElementById('turnUser');
        this.turnPassInput = document.getElementById('turnPass');
        this.cameraSelect = document.getElementById('cameraSelect');
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.preview = document.getElementById('preview');
        this.connectionsDiv = document.getElementById('connections');
        this.statusDiv = document.getElementById('status');
    }

    async initCameraSelect() {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoDevices = devices.filter(d => d.kind === 'videoinput');

            this.cameraSelect.innerHTML = '';
            videoDevices.forEach((device, index) => {
                const option = document.createElement('option');
                option.value = device.deviceId;
                option.textContent = device.label || `Camera ${index + 1}`;
                this.cameraSelect.appendChild(option);
            });
        } catch (error) {
            this.log(`Error enumerating cameras: ${error.message}`);
        }
    }

    bindEvents() {
        this.startBtn.addEventListener('click', () => this.startTest());
        this.stopBtn.addEventListener('click', () => this.stopTest());
    }

    async startTest() {
        if (this.isRunning) return;

        this.isRunning = true;
        this.startBtn.disabled = true;
        this.stopBtn.disabled = false;

        this.log('Starting stress test...');

        try {
            // Get camera stream
            await this.initCamera();

            // Create connections
            const numConnections = parseInt(this.numConnectionsInput.value);
            this.connections = [];

            for (let i = 0; i < numConnections; i++) {
                const connection = new WebRTCConnection(i + 1, this);
                this.connections.push(connection);
                connection.createConnection();
            }

            this.updateConnectionsDisplay();

        } catch (error) {
            this.log(`Error starting test: ${error.message}`);
            this.stopTest();
        }
    }

    stopTest() {
        this.isRunning = false;
        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;

        this.log('Stopping stress test...');

        // Stop all connections
        this.connections.forEach(conn => conn.stop());

        // Stop camera
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => track.stop());
            this.localStream = null;
        }

        this.preview.srcObject = null;
        this.connections = [];
        this.updateConnectionsDisplay();
    }

    async initCamera() {
        const constraints = {
            video: {
                deviceId: this.cameraSelect.value ? { exact: this.cameraSelect.value } : undefined,
                width: { ideal: 640 },
                height: { ideal: 480 },
                frameRate: { ideal: 30 }
            },
            audio: false
        };

        this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
        this.preview.srcObject = this.localStream;
        this.log('Camera initialized');
    }

    getIceServers() {
        const turnIp = this.turnIpInput.value;
        const turnPort = this.turnPortInput.value;
        const turnUser = this.turnUserInput.value;
        const turnPass = this.turnPassInput.value;

        return [
            { urls: 'stun:stun.l.google.com:19302' },
            {
                urls: `turn:${turnIp}:${turnPort}`,
                username: turnUser,
                credential: turnPass
            }
        ];
    }

    updateConnectionsDisplay() {
        this.connectionsDiv.innerHTML = '';

        this.connections.forEach(conn => {
            const div = document.createElement('div');
            div.className = `connection ${conn.status}`;
            div.innerHTML = `
                <strong>Client ${conn.id}</strong><br>
                Status: ${conn.status}<br>
                ${conn.error ? `Error: ${conn.error}` : ''}
            `;
            this.connectionsDiv.appendChild(div);
        });
    }

    log(message) {
        const timestamp = new Date().toLocaleTimeString();
        this.statusDiv.textContent += `[${timestamp}] ${message}\n`;
        this.statusDiv.scrollTop = this.statusDiv.scrollHeight;
        console.log(`[${timestamp}] ${message}`);
    }
}

class WebRTCConnection {
    constructor(id, test) {
        this.id = id;
        this.test = test;
        this.peerConnection = null;
        this.status = 'creating';
        this.error = null;
    }

    async createConnection() {
        try {
            this.status = 'creating';
            this.test.updateConnectionsDisplay();

            this.peerConnection = new RTCPeerConnection({
                iceServers: this.test.getIceServers()
            });

            // Add tracks
            this.test.localStream.getTracks().forEach(track => {
                this.peerConnection.addTrack(track, this.test.localStream);
            });

            // Set up event handlers
            this.peerConnection.onconnectionstatechange = () => {
                this.status = this.peerConnection.connectionState;
                this.test.updateConnectionsDisplay();
                this.test.log(`Client ${this.id}: Connection state: ${this.status}`);
            };

            this.peerConnection.onicegatheringstatechange = () => {
                this.test.log(`Client ${this.id}: ICE gathering: ${this.peerConnection.iceGatheringState}`);
            };

            // Create offer
            const offer = await this.peerConnection.createOffer();
            await this.peerConnection.setLocalDescription(offer);

            // Wait for ICE gathering
            await new Promise(resolve => {
                if (this.peerConnection.iceGatheringState === 'complete') {
                    resolve();
                } else {
                    this.peerConnection.onicegatheringstatechange = () => {
                        if (this.peerConnection.iceGatheringState === 'complete') {
                            resolve();
                        }
                    };
                }
            });

            // Send to server
            const response = await fetch(this.test.serverUrlInput.value, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sdp: this.peerConnection.localDescription.sdp,
                    type: this.peerConnection.localDescription.type,
                    device_id: `stress-test-${this.id}`,
                    user_id: `user-${this.id}`
                })
            });

            if (!response.ok) {
                throw new Error(`Server returned ${response.status}`);
            }

            const answer = await response.json();
            await this.peerConnection.setRemoteDescription(answer);

            this.status = 'connected';
            this.test.updateConnectionsDisplay();
            this.test.log(`Client ${this.id}: Connected successfully`);

        } catch (error) {
            this.status = 'failed';
            this.error = error.message;
            this.test.updateConnectionsDisplay();
            this.test.log(`Client ${this.id}: Connection error: ${error.message}`);
        }
    }

    stop() {
        if (this.peerConnection) {
            this.peerConnection.close();
            this.peerConnection = null;
        }
        this.status = 'stopped';
    }
}

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    new WebRTCStressTest();
});