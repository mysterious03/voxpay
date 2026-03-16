// qr-scanner.js - Zero dependency custom scanner
// Uses: native getUserMedia + canvas pixel capture + jsQR library (self-contained, no workers)
// Falls back to native BarcodeDetector API if available (even faster)

let videoStream = null;
let scanInterval = null;
let isScanning = false;

window.startScanner = function () {
    const video = document.getElementById('qr-video');
    const canvas = document.getElementById('qr-canvas');
    const statusEl = document.getElementById('scan-status');

    if (!video || !canvas) return;

    // Voice prompt
    if (window.speak) window.speak("Scanner opened. Say 'scan QR' or 'scan it' to detect merchant.");

    // Request camera
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        .then(stream => {
            videoStream = stream;
            video.srcObject = stream;
            video.play();
            isScanning = true;

            // Wait for video to be ready, then start scan loop
            video.onloadedmetadata = () => {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                startScanLoop(video, canvas, statusEl);
            };
        })
        .catch(err => {
            console.error("Camera error:", err);
            if (statusEl) statusEl.textContent = '❌ Camera blocked. Use Upload below.';
        });
}

function startScanLoop(video, canvas, statusEl) {
    const ctx = canvas.getContext('2d');
    const useBarcodeDetector = ('BarcodeDetector' in window);
    let detector = null;

    if (useBarcodeDetector) {
        detector = new BarcodeDetector({ formats: ['qr_code'] });
    }

    scanInterval = setInterval(async () => {
        if (!isScanning || video.readyState < 2 || video.paused) return;

        // Draw current video frame onto hidden canvas
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        try {
            if (useBarcodeDetector && detector) {
                // Fastest path: native browser ML
                const barcodes = await detector.detect(canvas);
                if (barcodes.length > 0) {
                    onScanSuccess(barcodes[0].rawValue, statusEl);
                    return;
                }
            }

            // Fallback: jsQR (pure JS decoder, works everywhere)
            if (typeof jsQR !== 'undefined') {
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imgData.data, imgData.width, imgData.height, {
                    inversionAttempts: 'dontInvert'
                });
                if (code && code.data) {
                    onScanSuccess(code.data, statusEl);
                }
            }
        } catch (e) {
            // Silently ignore per-frame errors
        }
    }, 150); // Scan ~6.7 frames per second — fast enough without overloading CPU
}

window.stopScanner = function () {
    isScanning = false;
    if (scanInterval) {
        clearInterval(scanInterval);
        scanInterval = null;
    }
    if (videoStream) {
        videoStream.getTracks().forEach(t => t.stop());
        videoStream = null;
    }
    const video = document.getElementById('qr-video');
    if (video) video.srcObject = null;
}

function onScanSuccess(decodedText, statusEl) {
    // For camera-based scans, block duplicate fires.
    // For simulate / upload, isScanning is false so we let it through.
    window.stopScanner();

    if (statusEl) statusEl.textContent = '✅ QR Code Detected!';
    if (window.speak) window.speak("QR code detected. Who would you like to pay?");

    try {
        if (decodedText.startsWith('upi://pay')) {
            const cleanUrl = decodedText.replace(/%26/g, '&');
            const url = new URL(cleanUrl);
            const params = new URLSearchParams(url.search);
            window.paymentSession.upiId = params.get('pa') || 'unknown@upi';
            window.paymentSession.merchantName = params.get('pn') || 'Unknown Merchant';
            // We store the amount but we'll ask the user to confirm/overrule it
            window.paymentSession.qrAmount = params.get('am') || '';
            window.paymentSession.amount = ''; // Force user to tell us
        } else {
            window.paymentSession.upiId = 'scanned@upi';
            window.paymentSession.merchantName = decodedText.substring(0, 20);
            window.paymentSession.qrAmount = '';
            window.paymentSession.amount = '';
        }
    } catch (e) {
        window.paymentSession.upiId = 'scanned@upi';
        window.paymentSession.merchantName = 'Scanned Merchant';
        window.paymentSession.qrAmount = '';
        window.paymentSession.amount = '';
    }

    if (typeof window.setupPaymentScreen === 'function') {
        window.setupPaymentScreen(true); // pass true to indicate it came from a scan
    }
}

// ==========================================
// DOMContentLoaded: Wire up buttons
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    // Dev simulator button — demonstrates the FULL flow:
    // Scan → Payment screen (with fake merchant) → PIN → Success
    const simulateBtn = document.getElementById('btn-simulate-scan');
    if (simulateBtn) {
        simulateBtn.addEventListener('click', () => {
            // Stop camera if running
            if (typeof window.stopScanner === 'function') window.stopScanner();

            // Show 'detected' feedback on the scan status indicator
            const statusEl = document.getElementById('scan-status');
            if (statusEl) {
                statusEl.textContent = '✅ QR Code Detected!';
                statusEl.style.color = '#b4f056';
            }

            // Brief delay so user sees the detection feedback, then go to payment
            setTimeout(() => {
                onScanSuccess(
                    'upi://pay?pa=merchant.demo@okaxis&pn=SwiftPass%20Demo%20Store&am=499',
                    statusEl
                );
            }, 500);
        });
    }

    // Image upload: use jsQR to decode uploaded file
    const fileInput = document.getElementById('qr-upload');
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const img = new Image();
            img.onload = () => {
                const tmpCanvas = document.createElement('canvas');
                tmpCanvas.width = img.width;
                tmpCanvas.height = img.height;
                const ctx = tmpCanvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                const imgData = ctx.getImageData(0, 0, img.width, img.height);

                // Try native BarcodeDetector first (async)
                if ('BarcodeDetector' in window) {
                    new BarcodeDetector({ formats: ['qr_code'] }).detect(tmpCanvas)
                        .then(barcodes => {
                            if (barcodes.length > 0) {
                                onScanSuccess(barcodes[0].rawValue);
                            } else if (typeof jsQR !== 'undefined') {
                                tryJsQROnImageData(imgData);
                            } else {
                                alert('No QR code found in the image.');
                            }
                        })
                        .catch(() => tryJsQROnImageData(imgData));
                } else {
                    tryJsQROnImageData(imgData);
                }
                fileInput.value = '';
            };
            img.src = URL.createObjectURL(file);
        });
    }
});

function tryJsQROnImageData(imgData) {
    if (typeof jsQR === 'undefined') {
        alert('QR decoder not loaded. Please try again.');
        return;
    }
    const code = jsQR(imgData.data, imgData.width, imgData.height);
    if (code && code.data) {
        onScanSuccess(code.data);
    } else {
        alert('Could not detect a QR code in that image. Try a clearer photo.');
    }
}
