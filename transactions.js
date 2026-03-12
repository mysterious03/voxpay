// ============================================================
//  transactions.js  —  SwiftPass UPI State Engine
//  Handles: wallet balance, full transaction log, UTR numbers
// ============================================================

const INITIAL_BALANCE = 1550.00;
const STORAGE_KEY_TX = 'swiftpass_tx';
const STORAGE_KEY_BAL = 'swiftpass_balance';

// ----- UTR Generator (12-digit, starts with bank prefix) ----
function generateUTR() {
    const prefix = 'SP';
    const digits = Math.floor(Math.random() * 900000000000 + 100000000000);
    return prefix + digits;
}

// ----- Relative Timestamp ----
function timeAgo(isoString) {
    if (!isoString) return '';
    // Handle legacy plain strings like 'Yesterday', '2 days ago', 'Just now'
    if (isNaN(Date.parse(isoString))) return isoString;
    const now = Date.now();
    const then = new Date(isoString).getTime();
    const diff = Math.floor((now - then) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 172800) return 'Yesterday';
    return new Date(isoString).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

// ============================================================
//  BALANCE API
// ============================================================
window.getBalance = function () {
    const stored = localStorage.getItem(STORAGE_KEY_BAL);
    if (stored !== null) return parseFloat(stored);
    localStorage.setItem(STORAGE_KEY_BAL, INITIAL_BALANCE.toFixed(2));
    return INITIAL_BALANCE;
};

window.setBalance = function (newBalance) {
    const rounded = Math.max(0, parseFloat(newBalance.toFixed(2)));
    localStorage.setItem(STORAGE_KEY_BAL, rounded.toFixed(2));
    window.refreshBalanceUI();
    return rounded;
};

window.deductBalance = function (amount) {
    const current = window.getBalance();
    const deductAmt = parseFloat(amount);
    if (deductAmt > current) return { success: false, reason: 'Insufficient balance' };
    window.setBalance(current - deductAmt);
    return { success: true, newBalance: current - deductAmt };
};

window.addBalance = function (amount) {
    const current = window.getBalance();
    window.setBalance(current + parseFloat(amount));
};

window.refreshBalanceUI = function () {
    const bal = window.getBalance();
    const whole = Math.floor(bal);
    const dec = (bal % 1).toFixed(2).slice(1); // ".50"
    const balEl = document.querySelector('.wallet-balance');
    if (balEl) {
        balEl.innerHTML = `₹${whole.toLocaleString('en-IN')}<span class="decimals">${dec}</span>`;
    }
    const availEl = document.querySelector('.balance-avail');
    if (availEl) availEl.textContent = `Available: ₹${bal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
};

// ============================================================
//  TRANSACTIONS API
// ============================================================
const defaultTransactions = [
    {
        id: 'SP' + 112345678901,
        type: 'debit',
        merchantName: 'Ramesh Store',
        upiId: 'ramesh@upi',
        amount: '120',
        utr: 'SP112345678901',
        timestamp: new Date(Date.now() - 86400000).toISOString()  // yesterday
    },
    {
        id: 'SP' + 112345678902,
        type: 'debit',
        merchantName: 'Kumar Tea',
        upiId: 'kumar@paytm',
        amount: '50',
        utr: 'SP112345678902',
        timestamp: new Date(Date.now() - 2 * 86400000).toISOString()
    },
    {
        id: 'SP' + 112345678903,
        type: 'credit',
        merchantName: 'Salary Credit',
        upiId: 'employer@hdfc',
        amount: '15000',
        utr: 'SP112345678903',
        timestamp: new Date(Date.now() - 3 * 86400000).toISOString()
    },
    {
        id: 'SP' + 112345678904,
        type: 'debit',
        merchantName: 'Grocery Shop',
        upiId: 'grocery@upi',
        amount: '300',
        utr: 'SP112345678904',
        timestamp: new Date(Date.now() - 4 * 86400000).toISOString()
    },
];

function getTransactions() {
    const data = localStorage.getItem(STORAGE_KEY_TX);
    if (data) return JSON.parse(data);
    localStorage.setItem(STORAGE_KEY_TX, JSON.stringify(defaultTransactions));
    return defaultTransactions;
}

window.saveTransaction = function (merchantName, upiId, amount, type = 'debit') {
    const txs = getTransactions();
    const utr = generateUTR();
    const newTx = {
        id: Date.now(),
        type,
        merchantName,
        upiId: upiId || '',
        amount: String(amount),
        utr,
        timestamp: new Date().toISOString()
    };
    txs.unshift(newTx);
    // Keep max 50 records
    if (txs.length > 50) txs.pop();
    localStorage.setItem(STORAGE_KEY_TX, JSON.stringify(txs));
    return utr;
};

// Also expose for legacy callers
function saveTransaction(merchantName, upiId, amount) {
    return window.saveTransaction(merchantName, upiId, amount, 'debit');
}

// ============================================================
//  RENDER TRANSACTIONS  (Home Screen list)
// ============================================================
function renderTransactions() {
    const list = document.getElementById('transactions-list');
    if (!list) return;

    const txs = getTransactions();
    list.innerHTML = '';

    txs.slice(0, 8).forEach((tx, i) => {
        const isCredit = tx.type === 'credit';
        const color = isCredit ? '#10b981' : 'rgba(255,255,255,0.6)';
        const sign = isCredit ? '+' : '-';
        const iconColor = isCredit ? '#10b981' : '#94a3b8';

        const li = document.createElement('li');
        li.className = 'tx-item';
        li.setAttribute('tabindex', '0');
        li.setAttribute('role', 'listitem');
        li.setAttribute('aria-label', `${isCredit ? 'Received' : 'Paid'} ₹${tx.amount} ${isCredit ? 'from' : 'to'} ${tx.merchantName} ${timeAgo(tx.timestamp)}`);
        li.style.animationDelay = `${i * 60}ms`;

        li.innerHTML = `
            <div class="tx-left">
                <div class="tx-icon">
                    ${isCredit
                ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${iconColor}" stroke-width="2.5"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>`
                : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${iconColor}" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`
            }
                </div>
                <div>
                    <p class="tx-merchant">${tx.merchantName}</p>
                    <p class="tx-time">${timeAgo(tx.timestamp)} · ${tx.utr || ''}</p>
                </div>
            </div>
            <span class="tx-amount" style="color:${color}">${sign}₹${parseFloat(tx.amount).toLocaleString('en-IN')}</span>
        `;
        list.appendChild(li);
    });
}
