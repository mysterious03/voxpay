// pin.js — Accessible Tap-to-PIN
const CORRECT_PIN = '1234';
const PIN_LENGTH = 4;

let enteredPin = '';
let tapCount = 0;
let tapTimeout = null;
let isReviewing = false;

window.showPinScreen = function () {
    const ps = document.getElementById('pin-screen');
    if (!ps) return;

    enteredPin = '';
    tapCount = 0;
    ps.style.display = 'block';
    document.getElementById('main-nav').style.display = 'none';

    updatePinUI();
    hideConfirmBtns();
    hideDigitPreview();

    setInstruction(`Enter digit <b>1</b> of ${PIN_LENGTH}`);
    initTapArea();
};

function initTapArea() {
    const tapArea = document.getElementById('pin-tap-area');
    if (!tapArea) return;

    // Clean up old listeners to prevent duplicates
    tapArea.replaceWith(tapArea.cloneNode(true));
    const newTapArea = document.getElementById('pin-tap-area');

    // Use pointerdown to capture both mouse clicks and touch events instantly
    newTapArea.addEventListener('pointerdown', handleTap);
}

function handleTap(e) {
    if (isReviewing || window._pinAwaitingVoice) return; // Ignore taps while showing confirm/redraw or waiting for vocal confirmation

    tapCount++;
    if (navigator.vibrate) navigator.vibrate(40); // Haptic feedback

    // Provide immediate visual feedback
    showTapPreview(tapCount);

    if (tapTimeout) clearTimeout(tapTimeout);

    // Wait 1.0 seconds after the last tap to assume the user is done
    tapTimeout = setTimeout(() => {
        finalizeTapDigit();
    }, 1000);
}

function finalizeTapDigit() {
    let digit = tapCount % 10; // e.g., 10 taps = 0
    showRecognizedDigit(digit.toString());

    // Auto confirm after a brief moment
    isReviewing = true;
    setTimeout(() => {
        confirmDigit(digit.toString());
    }, 800);
}

function showTapPreview(count) {
    const el = document.getElementById('pin-digit-preview');
    const lb = document.getElementById('pin-recognized-label');
    if (el) { el.textContent = count; el.style.opacity = '0.5'; }
    if (lb) { lb.textContent = 'Counting taps...'; lb.style.opacity = '0.8'; }
}

function showRecognizedDigit(d) {
    const el = document.getElementById('pin-digit-preview');
    const lb = document.getElementById('pin-recognized-label');
    if (el) { el.textContent = d; el.style.opacity = '1'; }
    if (lb) { lb.textContent = 'Digit entered'; lb.style.opacity = '1'; }

    if (window.speak && enteredPin.length < PIN_LENGTH) {
        window.speak(`Digit ${enteredPin.length + 1} entered.`);
    }
}

function hideDigitPreview() {
    document.getElementById('pin-digit-preview')?.style.setProperty('opacity', '0');
    document.getElementById('pin-recognized-label')?.style.setProperty('opacity', '0');
}

function hidePinScreen() {
    if (tapTimeout) { clearTimeout(tapTimeout); tapTimeout = null; }
    document.getElementById('pin-screen').style.display = 'none';
    document.getElementById('main-nav').style.display = 'flex';
}

function setInstruction(html) {
    const el = document.getElementById('pin-instruction');
    if (el) el.innerHTML = html;
}

function updatePinUI() {
    for (let i = 0; i < PIN_LENGTH; i++) {
        const dot = document.getElementById(`dot-${i}`);
        if (!dot) continue;
        if (i < enteredPin.length) {
            dot.textContent = '•'; // Don't show actual PIN to bystanders
            dot.style.cssText = 'background:#1a1a2e;color:#b4f056;font-size:24px;font-weight:900;transform:scale(1.1);box-shadow:0 0 14px rgba(26,26,46,0.4);';
        } else {
            dot.textContent = '';
            dot.style.cssText = 'background:rgba(26,26,46,0.1);color:transparent;font-size:0;transform:scale(1);box-shadow:none;';
        }
    }
}

function hideConfirmBtns() {
    const rb = document.getElementById('pin-redraw-btn');
    if (rb) rb.style.display = 'none';
    const cb = document.getElementById('pin-voice-confirm-btn');
    if (cb) cb.style.display = 'none';
}

function showVoiceConfirmBtn(onConfirm) {
    let btn = document.getElementById('pin-voice-confirm-btn');
    if (!btn) {
        btn = document.createElement('button');
        btn.id = 'pin-voice-confirm-btn';
        btn.style.cssText = `
            margin: 20px auto 0; display: block;
            padding: 16px 36px; border-radius: 50px;
            background: linear-gradient(135deg, #b4f056, #56f0b4);
            color: #0a0a0f; font-size: 16px; font-weight: 800;
            border: none; cursor: pointer; letter-spacing: 1px;
            box-shadow: 0 0 30px rgba(180,240,86,0.5);
            animation: pulse-glow 1.2s ease-in-out infinite;
        `;
        btn.textContent = '✓ TAP TO CONFIRM PAYMENT';
        // Insert after the pin dots area
        const pinScreen = document.getElementById('pin-screen');
        if (pinScreen) pinScreen.appendChild(btn);
    }
    btn.style.display = 'block';
    btn.onclick = () => {
        btn.style.display = 'none';
        onConfirm();
    };
}

function confirmDigit(d) {
    hideDigitPreview();
    enteredPin += d;
    tapCount = 0;
    isReviewing = false;

    if (navigator.vibrate) navigator.vibrate([60, 30, 60]);
    updatePinUI();

    const next = enteredPin.length + 1;
    setInstruction(enteredPin.length < PIN_LENGTH ? `Enter digit <b>${next}</b> of ${PIN_LENGTH}` : '');
    const instructionText = enteredPin.length < PIN_LENGTH ? `Enter digit <b>${next}</b> of ${PIN_LENGTH}` : '';
    setInstruction(instructionText);
    if (window.speak && enteredPin.length < PIN_LENGTH) {
        window.speak(`Digit ${next} of ${PIN_LENGTH}`);
    }

    if (enteredPin.length >= PIN_LENGTH) setTimeout(checkPin, 400);
}

function checkPin() {
    if (enteredPin === CORRECT_PIN) {
        window._pinAwaitingVoice = true;
        setInstruction(`PIN correct.<br><span style="font-size:11px;opacity:0.6;">Say <b>"YES"</b> or tap the button below.</span>`);
        if (navigator.vibrate) navigator.vibrate(30);

        const doConfirm = () => {
            window._pinAwaitingVoice = false;
            hideConfirmBtns();
            if (typeof window.completePayment === 'function') window.completePayment();
        };

        // Show the tap-to-confirm button immediately as fallback
        showVoiceConfirmBtn(doConfirm);

        // Speak prompt, THEN launch dedicated yes-listener
        const launchListener = () => {
            if (navigator.vibrate) navigator.vibrate(30);
            console.log('🎤 Launching listenForYes...');
            if (typeof window.listenForYes === 'function') {
                window.listenForYes(
                    () => doConfirm(),          // onConfirm
                    () => {                      // onTimeout — button stays visible
                        console.log('⏰ Voice timeout — button still available');
                        setInstruction(`PIN correct.<br><span style="font-size:11px;opacity:0.6;">Tap the button below to pay.</span>`);
                    }
                );
            }
        };

        if (window.speak) {
            window.speak("PIN correct. Say YES to confirm payment.", launchListener);
        } else {
            // No TTS — launch listener immediately
            launchListener();
        }
    } else {
        if (navigator.vibrate) navigator.vibrate([150, 80, 150, 80, 300]);
        if (window.speak) window.speak("Incorrect PIN. Please try again.");

        const err = document.getElementById('pin-error');
        if (err) err.style.opacity = '1';
        const ps = document.getElementById('pin-screen');
        if (ps) { ps.style.animation = 'pin-shake 0.4s ease'; setTimeout(() => ps.style.animation = '', 400); }
        enteredPin = '';
        tapCount = 0;

        setTimeout(() => {
            if (err) err.style.opacity = '0';
            updatePinUI();
            setInstruction(`Enter digit <b>1</b> of ${PIN_LENGTH}`);
        }, 1800);
    }
}

// Intercept window.completePayment to wrap the hide logic
const originalCompletePayment = window.completePayment;
window.completePayment = function () {
    window._pinAwaitingVoice = false;
    hideConfirmBtns();
    hidePinScreen();
    if (originalCompletePayment) originalCompletePayment();
};

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('pin-back-btn')?.addEventListener('click', hidePinScreen);

    const style = document.createElement('style');
    style.textContent = `
        #pin-screen { background: #0a0a0f !important; }
        #pin-instruction { color: rgba(255,255,255,0.7) !important; }
        #pin-back-btn { color: rgba(255,255,255,0.4) !important; }
        #pin-digit-preview { color: #b4f056 !important; text-shadow: 0 0 40px rgba(180,240,86,0.6) !important; }
        .pin-dot {
            width:48px;height:48px;border-radius:50%;
            background:rgba(26,26,46,0.1);border:2px solid rgba(255,255,255,0.1);
            transition:all 0.25s cubic-bezier(0.34,1.56,0.64,1);
            display:flex;align-items:center;justify-content:center;
            font-size:20px;font-weight:900;font-family:inherit;
        }
        @keyframes pin-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-12px)}40%{transform:translateX(12px)}60%{transform:translateX(-8px)}80%{transform:translateX(8px)}}
        @keyframes pulse-glow {
            0%,100% { box-shadow: 0 0 20px rgba(180,240,86,0.4); transform: scale(1); }
            50% { box-shadow: 0 0 45px rgba(180,240,86,0.9); transform: scale(1.04); }
        }
    `;
    document.head.appendChild(style);
});
