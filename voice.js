// voice.js - Voice Assistant & Accessibility Manager
let speechRec = null;
let isVoiceEnabled = false;
let voicesLoaded = false;
let yesListener = null; // dedicated one-shot recognition for confirmations

// Initialize Speech Synthesis
const synth = window.speechSynthesis;

function loadVoices() {
    const voices = synth.getVoices();
    if (voices.length > 0) {
        voicesLoaded = true;
        console.log(`Loaded ${voices.length} voices.`);
    }
}

// Ensure voices are loaded
loadVoices();
if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = loadVoices;
}

window.speak = function (text, onEndCallback = null) {
    if (!isVoiceEnabled) {
        // Even when voice is "disabled" we still fire callbacks so flow works
        if (onEndCallback) setTimeout(onEndCallback, 100);
        return;
    }

    console.log("TTS Speaking:", text);

    // STOP recognition while TTS plays — avoids mic capturing speaker audio
    if (speechRec) { try { speechRec.stop(); } catch (e) {} }

    // Cancel any ongoing speech
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    // Try to pick a clear English voice if available
    const voices = synth.getVoices();
    const englishVoice = voices.find(v => v.lang.startsWith('en-') && !v.name.includes('Microsoft David'));
    if (englishVoice) {
        utterance.voice = englishVoice;
    } else if (voices.length > 0) {
        utterance.voice = voices[0];
    }

    utterance.rate = window.navigator.userAgent.includes('Mobile') ? 0.9 : 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    const handleEnd = () => {
        // Restart the continuous listener 300ms after TTS ends
        setTimeout(() => {
            if (isVoiceEnabled && speechRec) {
                try { speechRec.start(); } catch (e) {}
            }
        }, 300);
        if (onEndCallback) onEndCallback();
    };

    utterance.onend = handleEnd;
    utterance.onerror = (e) => {
        console.error("TTS Error:", e);
        handleEnd();
    };

    // Fallback: fire callback if TTS stalls (common Chrome bug)
    let speechTimer = setTimeout(() => {
        if (synth.speaking) {
            console.warn("TTS stalled — forcing cancel.");
            synth.cancel();
        }
        handleEnd();
    }, 7000);

    utterance.onstart = () => clearTimeout(speechTimer);

    // Slight delay helps Chrome wake up the audio context
    setTimeout(() => { synth.speak(utterance); }, 50);
};

/**
 * listenForYes — Dedicated one-shot recognizer for payment confirmation.
 * Creates a FRESH SpeechRecognition instance (bypasses the continuous one)
 * and listens for ~8 seconds. On any yes-like word it calls onConfirm().
 * On timeout or error it calls onTimeout() if provided.
 */
window.listenForYes = function(onConfirm, onTimeout) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        console.warn('SpeechRecognition not supported');
        return;
    }

    // Abort any previous yes-listener
    if (yesListener) { try { yesListener.abort(); } catch(e) {} yesListener = null; }
    // Also pause the main continuous recognizer to avoid conflicts
    if (speechRec) { try { speechRec.stop(); } catch(e) {} }

    console.log('🎤 listenForYes: starting dedicated listener...');

    const rec = new SpeechRecognition();
    rec.continuous = true;       // keep listening until we get a match or timeout
    rec.interimResults = true;   // catch partial results so fast speakers are caught
    rec.lang = 'en-US';
    rec.maxAlternatives = 5;
    yesListener = rec;

    const YES_WORDS = ['yes', 'yeah', 'yep', 'yep', 'ok', 'okay', 'sure', 'confirm',
                       'proceed', 'pay', 'done', 'do it', 'go', 'send', 'approve',
                       'ha', 'haan', 'han'];

    let fired = false;

    const finish = (confirmed) => {
        if (fired) return;
        fired = true;
        clearTimeout(timeoutHandle);
        try { rec.abort(); } catch(e) {}
        yesListener = null;
        // Restart main recognizer
        if (isVoiceEnabled && speechRec) {
            setTimeout(() => { try { speechRec.start(); } catch(e) {} }, 400);
        }
        if (confirmed) {
            console.log('✅ YES confirmed by voice');
            onConfirm();
        } else {
            console.log('⏰ listenForYes timed out without confirmation');
            if (onTimeout) onTimeout();
        }
    };

    rec.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript.toLowerCase().trim();
            console.log('🎤 listenForYes heard:', transcript, '(final:', event.results[i].isFinal, ')');
            if (YES_WORDS.some(w => transcript.includes(w))) {
                finish(true);
                return;
            }
        }
        // Also check all alternatives
        for (let i = event.resultIndex; i < event.results.length; i++) {
            for (let a = 0; a < event.results[i].length; a++) {
                const alt = event.results[i][a].transcript.toLowerCase().trim();
                if (YES_WORDS.some(w => alt.includes(w))) {
                    console.log('✅ YES found in alternative:', alt);
                    finish(true);
                    return;
                }
            }
        }
    };

    rec.onerror = (e) => {
        console.warn('listenForYes error:', e.error);
        if (e.error === 'no-speech') {
            // Keep trying — don't abort on silence
        } else {
            finish(false);
        }
    };

    rec.onend = () => {
        // Restart if not yet fired (browser auto-stops after ~10s)
        if (!fired) {
            try { rec.start(); } catch(e) { finish(false); }
        }
    };

    // Overall 10-second window for confirmation
    const timeoutHandle = setTimeout(() => finish(false), 10000);

    try {
        rec.start();
    } catch(e) {
        console.error('listenForYes could not start:', e);
        finish(false);
    }
};

// Initialize Speech Recognition
window.initVoiceAssistant = function () {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        alert("Voice recognition is not supported in this browser. Please use Chrome.");
        return;
    }

    isVoiceEnabled = true;
    speechRec = new SpeechRecognition();
    speechRec.continuous = true;
    speechRec.interimResults = false;
    speechRec.lang = 'en-US';

    speechRec.onresult = (event) => {
        const last = event.results.length - 1;
        const command = event.results[last][0].transcript.toLowerCase().trim();
        console.log("Voice Command Recognized:", command);
        handleVoiceCommand(command);
    };

    speechRec.onerror = (event) => {
        console.log("Speech recognition error:", event.error);

        if (event.error === 'not-allowed') {
            isVoiceEnabled = false;
            localStorage.setItem('swiftpass_voice_enabled', 'false');
            alert("Microphone access was denied. Please click the site settings icon in your URL bar and allow microphone access to use the Voice Assistant.");
        } else if (event.error === 'network') {
            alert("Voice recognition requires an internet connection or secure context (localhost / https).");
        }
    };

    // Auto-restart if it stops unexpectedly while enabled
    speechRec.onend = () => {
        if (isVoiceEnabled) {
            try { speechRec.start(); } catch (e) { }
        }
    };

    try {
        speechRec.start();
        const btn = document.getElementById('voice-toggle-btn');
        if (btn) {
            btn.innerHTML = '🎙️ Voice Active';
            btn.classList.add('active');
        }

        // Save preference so it auto-starts on reload
        localStorage.setItem('swiftpass_voice_enabled', 'true');

        window.speak("Welcome to Swift Pass. Say 'open QR code scanner' to start a payment.");
    } catch (e) {
        console.error("Could not start recognition. This may be due to browser security blocking microphone access without a click Event.", e);
        alert("Failed to start microphone. Please ensure you are running on localhost, or tap the screen again.");
    }
};

window.handleVoiceCommand = function (command) {
    // Current active screen ID gives us context
    const activeScreen = document.querySelector('.screen.active')?.id;

    if ((command.includes('open') && command.includes('scanner')) || command.includes('scan code')) {
        if (activeScreen === 'home-screen') {
            document.getElementById('nav-scan').click();
        }
    }
    else if (command.includes('scan qr') || command.includes('scan it')) {
        if (activeScreen === 'scan-screen') {
            document.getElementById('btn-simulate-scan').click();
        } else {
            document.getElementById('nav-scan').click();
            setTimeout(() => { document.getElementById('btn-simulate-scan').click(); }, 1500);
        }
    }
    // Note: "yes" after PIN is handled exclusively by listenForYes() in pin.js
    // The continuous listener here is only for navigation commands
};

// Force Voice Agent on reload for all users
document.addEventListener('DOMContentLoaded', () => {
    // Browsers block autoplay. Create a massive invisible overlay to catch the very first tap anywhere.
    const wakeOverlay = document.createElement('div');
    wakeOverlay.style.position = 'fixed';
    wakeOverlay.style.inset = '0';
    wakeOverlay.style.zIndex = '999999';
    wakeOverlay.style.background = 'rgba(0,0,0,0.85)';
    wakeOverlay.style.color = '#b4f056';
    wakeOverlay.style.display = 'flex';
    wakeOverlay.style.alignItems = 'center';
    wakeOverlay.style.justifyContent = 'center';
    wakeOverlay.style.fontSize = '24px';
    wakeOverlay.style.fontWeight = 'bold';
    wakeOverlay.style.textAlign = 'center';
    wakeOverlay.innerHTML = 'Tap Anywhere to<br>Start Voice Assistant';
    document.body.appendChild(wakeOverlay);

    const wakeVoice = (e) => {
        e.preventDefault();
        e.stopPropagation();
        wakeOverlay.remove();
        window.initVoiceAssistant();
    };

    wakeOverlay.addEventListener('click', wakeVoice);
    wakeOverlay.addEventListener('touchstart', wakeVoice);
});
