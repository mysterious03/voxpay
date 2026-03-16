// payment.js - Handles the Payment logic and UI Simulation

window.setupPaymentScreen = function (fromScan = false) {
    showScreen('payment-screen');

    const sess = window.paymentSession;

    document.getElementById('pay-merchant-name').innerText = sess.merchantName;
    document.getElementById('pay-merchant-upi').innerText = sess.upiId;
    document.getElementById('pay-merchant-initial').innerText = sess.merchantName ? sess.merchantName.charAt(0).toUpperCase() : 'M';

    const amountInput = document.getElementById('pay-amount');
    const confirmBtn = document.getElementById('btn-pay-confirm');
    const balIndicator = document.querySelector('.balance-avail');

    // Show live balance
    if (balIndicator) {
        const bal = window.getBalance ? window.getBalance() : 1550;
        balIndicator.textContent = `Available: ₹${parseFloat(bal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    }

    // Always clear if fromScan or no amount set
    if (fromScan) {
        amountInput.value = '';
        sess.amount = '';
    } else if (sess.amount) {
        amountInput.value = sess.amount;
    } else {
        amountInput.value = '';
    }

    const updateButtonState = () => {
        const val = parseFloat(amountInput.value);
        const bal = window.getBalance ? window.getBalance() : Infinity;
        if (val && val > 0 && val <= bal) {
            confirmBtn.removeAttribute('disabled');
            confirmBtn.textContent = 'Pay Securely';
            confirmBtn.style.opacity = '1';
        } else if (val && val > bal) {
            confirmBtn.setAttribute('disabled', 'true');
            confirmBtn.textContent = 'Insufficient Balance';
            confirmBtn.style.opacity = '0.6';
        } else {
            confirmBtn.setAttribute('disabled', 'true');
            confirmBtn.textContent = 'Pay Securely';
            confirmBtn.style.opacity = '1';
        }
    };

    amountInput.addEventListener('input', updateButtonState);
    updateButtonState();

    document.getElementById('payment-loader').classList.add('hidden');

    if (window.speak) {
        let promptText = `Paying ${sess.merchantName}. How much do you want to pay?`;
        if (sess.qrAmount) {
            promptText = `Paying ${sess.merchantName}. QR code suggested ${sess.qrAmount} rupees. How much do you want to pay?`;
        }
        
        window.speak(promptText, () => {
            // Add visual "Listening" queue
            const group = document.querySelector('.amount-input-group');
            if (group) {
                group.classList.add('voice-listening');
                const label = document.createElement('div');
                label.id = 'voice-status-label';
                label.innerHTML = '<span class="pulse-mic">🎤</span> Listening for amount...';
                label.style.cssText = 'position:absolute; bottom:-30px; left:0; right:0; text-align:center; color:#b4f056; font-size:12px; font-weight:bold; letter-spacing:1px;';
                group.style.position = 'relative';
                group.appendChild(label);
            }

            if (window.listenForAmount) {
                window.listenForAmount((amt) => {
                    const label = document.getElementById('voice-status-label');
                    if (label) label.remove();
                    group?.classList.remove('voice-listening');

                    amountInput.value = amt;
                    updateButtonState();
                    window.speak(`Got it. ${amt} rupees.`, () => {
                        // AUTOMATICALLY go to PIN screen
                        confirmBtn.click();
                    });
                }, () => {
                    const label = document.getElementById('voice-status-label');
                    if (label) {
                        label.innerHTML = 'Voice timeout. Please type amount.';
                        setTimeout(() => label.remove(), 3000);
                    }
                    group?.classList.remove('voice-listening');
                }, (interim) => {
                    // LIVE TRANSCRIPT FEEDBACK
                    const label = document.getElementById('voice-status-label');
                    if (label) {
                        label.innerHTML = `<span class="pulse-mic">🎤</span> "${interim}"`;
                        label.style.color = 'rgba(180, 240, 86, 0.7)';
                    }
                });
            }
        });
    }
};

document.addEventListener('DOMContentLoaded', () => {
    const confirmBtn = document.getElementById('btn-pay-confirm');
    if (confirmBtn) {
        confirmBtn.addEventListener('click', () => {
            const finalAmount = document.getElementById('pay-amount').value;
            if (!finalAmount || parseFloat(finalAmount) <= 0) return;

            // Final balance check before routing to PIN
            const bal = window.getBalance ? window.getBalance() : Infinity;
            if (parseFloat(finalAmount) > bal) {
                alert(`Insufficient balance. Your SwiftPass balance is ₹${bal.toLocaleString('en-IN')}.`);
                return;
            }

            window.paymentSession.amount = finalAmount;

            if (typeof window.showPinScreen === 'function') {
                window.showPinScreen();
            } else {
                window.completePayment();
            }
        });
    }
});

// Called by pin.js after correct PIN is entered & voice confirmed
window.completePayment = function () {
    const sess = window.paymentSession;

    // Deduct balance FIRST — fail gracefully
    if (window.deductBalance) {
        const result = window.deductBalance(sess.amount);
        if (!result.success) {
            alert(`Payment failed: ${result.reason}`);
            if (typeof window.hidePinScreen === 'function') window.hidePinScreen();
            showScreen('home-screen');
            return;
        }
    }

    if ('vibrate' in navigator) navigator.vibrate(50);

    document.getElementById('payment-loader').classList.remove('hidden');

    // Simulate realistic 1.5–2.5s bank processing delay
    const delay = 1500 + Math.random() * 1000;
    setTimeout(() => {
        document.getElementById('payment-loader').classList.add('hidden');

        // Save transaction and capture UTR
        let utr = '';
        if (window.saveTransaction) {
            utr = window.saveTransaction(sess.merchantName, sess.upiId, sess.amount, 'debit');
        }
        window.paymentSession.utr = utr;

        window.setupSuccessScreen();
    }, delay);
};

window.setupSuccessScreen = function () {
    const sess = window.paymentSession;

    showScreen('success-screen');

    document.getElementById('success-amount').innerText = `₹${parseFloat(sess.amount).toLocaleString('en-IN')}`;
    document.getElementById('success-merchant').innerText = `Paid to ${sess.merchantName}`;
    document.getElementById('success-upi').innerText = sess.upiId || '';

    // Update UTR on receipt
    const utrEl = document.querySelector('.receipt-utr');
    if (utrEl && sess.utr) utrEl.textContent = `UTR: ${sess.utr}`;

    // Also update balance everywhere
    if (window.refreshBalanceUI) window.refreshBalanceUI();

    if ('vibrate' in navigator) navigator.vibrate([100, 50, 200]);

    if (window.speak) {
        window.speak(`Payment of ${sess.amount} rupees to ${sess.merchantName} successful.`);
    }
};
