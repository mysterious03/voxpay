# VoxPay

VoxPay is a futuristic, highly interactive 3D web application that provides a realistic UPI payment experience. It features AI-powered voice recognition for payment amounts, custom QR code scanning, PIN verification, and comprehensive transaction management.

## Unique Features

- 🔊 **1. Voice-First Payment System**: Unlike traditional apps, VoxPay is designed to work completely through voice commands, allowing users to send and receive money without needing to see or touch the screen.
- 🧠 **2. Smart Conversational Interface**: The system interacts like a conversation, guiding users step-by-step (e.g., “Who do you want to send money to?”, “Confirm ₹500 to Arun?”), making it easy and natural to use.
- 🦾 **3. Accessibility for Multiple Disabilities**: Not limited to visually impaired users — also supports people with limited or no hand mobility, making it more inclusive than most existing solutions.
- 🔐 **4. Secure Voice Confirmation**: Before completing any transaction, the system provides audio confirmation and asks for approval, reducing the risk of errors or fraud.
- 🔗 **5. Integration with Existing UPI Apps**: Works as an extension/accessibility layer, meaning users can still use platforms like PhonePe or Google Pay but in a more accessible way.
- 🎧 **6. Real-Time Audio Feedback**: Every action (amount entered, recipient selected, transaction status) is read out instantly, ensuring users always know what is happening.
- ⚡ **7. Simplified Interaction Flow**: Reduces complex steps into simple guided voice instructions, making transactions faster and less confusing.
- 🌍 **8. Multilingual Support (Future Scope)**: Can support multiple regional languages, helping users from different backgrounds interact comfortably.
- 🤝 **9. Independence-Focused Design**: The system is built to help users perform payments without needing help from others, promoting financial independence.
- 📱 **10. Lightweight & Easy to Use**: Designed to work on basic smartphones without requiring high-end devices.

### Additional Features

- **Realistic UPI Logic**: Balance management, transaction history with UTRs.
- **QR Code Scanning**: Scan friend or merchant QR codes to initiate transactions.
- **3D Interactive UI**: Built with Three.js for a premium, futuristic aesthetic with engaging animations.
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
- Murf AI API (Text-to-Speech integration)
