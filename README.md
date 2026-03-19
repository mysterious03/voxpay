# VoxPay

VoxPay is a futuristic, highly interactive 3D web application that provides a realistic UPI payment experience. It features AI-powered voice recognition for payment amounts, custom QR code scanning, PIN verification, and comprehensive transaction management.

## Features

- **Realistic UPI Logic**: Balance management, transaction history with UTRs, and functional payment flows.
- **Voice-Activated Payments**: Input payment amounts seamlessly using voice commands rather than typing.
- **QR Code Scanning**: Scan friend or merchant QR codes to initiate transactions.
- **3D Interactive UI**: Built with Three.js for a premium, futuristic aesthetic with engaging animations and a dynamic background.
- **PIN Verification**: Secure transactions with a mock PIN verification system.
- **Load Money**: Simulate adding funds to your wallet to test transactions.

## Local Development

1. Clone the repository.
2. Serve the directory using a local web server (e.g., VS Code Live Server, `npx serve`, or `python -m http.server`).
3. Open the hosted `index.html` in your web browser.
4. Note: Allow microphone and camera permissions when prompted for Voice and QR features to work correctly.

## Repository Contents

- `index.html`: Main HTML document.
- `style.css`: Primary stylesheet featuring modern, futuristic styling and CSS animations.
- `app.js`: Main application entry point and general UI logic.
- `payment.js`, `upi.js`, `transactions.js`: Core financial logic for balances, sending money, and maintaining history.
- `voice.js`: Implementation of the Web Speech API for voice inputs.
- `pin.js`, `test_pin.js`: Components logic to authenticate test payments.
- `qr-scanner.js` / Dependencies: Enables optical QR code detection.

## Technologies

- HTML5, CSS3, Vanilla JavaScript
- Three.js (3D graphics)
- Web Speech API
