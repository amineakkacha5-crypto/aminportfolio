// Browser adaptation of ATM-GP-AM-SI at 06cc517. All state is local to this page.
(() => {
    const byId = id => document.getElementById(id);
    const money = new Intl.NumberFormat('en-GB', {
        style: 'currency', currency: 'GBP', maximumFractionDigits: 0
    });
    const pounds = amount => money.format(amount);
    const rates = { GBP: 1, EUR: 0.86, USD: 0.79 };
    const symbols = { GBP: '£', USD: '$', EUR: '€' };
    const bucketLabel = { current: 'Current', savings: 'Savings' };
    const amount = byId('amount');
    const currency = byId('currency');
    const target = byId('target');
    const feedback = byId('feedback');
    const screens = ['welcome', 'transaction', 'summary'];
    let accounts;
    let active;
    let bucket;
    let operation;
    let pending;

    function openAccount(id, name, balance, options = {}) {
        return {
            id, name, current: balance, savings: 0, withdrawn: 0,
            overdraft: 0, interest: 0, cap: Infinity, ...options,
            records: [{ label: 'Opening balance', amount: balance, total: balance }]
        };
    }

    function reset(initial = false) {
        // Main.java uses custom limits and puts the sample Saving balance in Current.
        accounts = [
            openAccount('10001', 'Student', 100, { cap: 200 }),
            openAccount('10002', 'Prime', 50, { overdraft: 500 }),
            openAccount('213', 'Saving', 1000000, { interest: 0.03 })
        ];
        byId('reset').hidden = true;
        chooseAccount(initial);
    }

    function show(screen, focus = true) {
        for (const id of screens) byId(id).hidden = id !== screen;
        if (focus) {
            const heading = byId(screen).querySelector('h2');
            heading.focus({ preventScroll: true });
            const narrow = matchMedia('(max-width: 52rem)').matches;
            const pane = narrow && screen === 'transaction' ? byId('balances') : byId(screen).parentElement;
            const rect = pane.getBoundingClientRect();
            if (rect.top < 84 || rect.bottom > window.innerHeight || (narrow && screen === 'transaction')) {
                pane.scrollIntoView({ block: 'start', behavior: 'instant' });
            }
        }
    }

    function chooseAccount(initial = false) {
        pending = null;
        active = null;
        amount.value = '';
        byId('balances').hidden = true;
        byId('activity').hidden = true;
        byId('card-label').textContent = 'ATM simulator';
        byId('card-value').textContent = 'Welcome';
        byId('profile').textContent = 'Demo account';
        byId('account-number').textContent = '';
        byId('rule').textContent = 'Try a deposit, withdrawal or transfer and see how each account handles it.';
        show('welcome', !initial);
    }

    function signIn(id) {
        active = accounts.find(account => account.id === id);
        bucket = 'current';
        byId('reset').hidden = false;
        byId('balances').hidden = false;
        byId('activity').hidden = false;
        renderAccount();
        start('deposit');
    }

    function record(account, label, value) {
        account.records.unshift({ label, amount: value, total: account.current + account.savings });
        account.records.length = Math.min(account.records.length, 5);
    }

    function element(tag, content) {
        const node = document.createElement(tag);
        node.textContent = content;
        return node;
    }

    function renderAccount() {
        byId('profile').textContent = active.name + ' account';
        byId('account-number').textContent = 'No. ' + active.id;
        byId('card-label').textContent = bucketLabel[bucket] + ' balance';
        byId('card-value').textContent = pounds(active[bucket]);
        byId('current').textContent = pounds(active.current);
        byId('savings').textContent = pounds(active.savings);
        byId('low-funds').hidden = active.current + active.savings > 50;
        for (const button of document.querySelectorAll('[data-bucket]')) {
            button.setAttribute('aria-pressed', String(button.dataset.bucket === bucket));
        }
        if (active.interest) {
            byId('rule').textContent = 'Savings deposits earn 3% interest, rounded to the nearest pound.';
        } else if (active.overdraft) {
            byId('rule').textContent = 'Current has a £500 overdraft. Savings can’t go below zero.';
        } else {
            byId('rule').textContent = pounds(active.cap - active.withdrawn) +
                ' of your £200 daily limit remains for withdrawals and transfers.';
        }
        byId('records').replaceChildren(...active.records.map(entry => {
            const row = document.createElement('li');
            const signed = (entry.amount > 0 ? '+' : '') + pounds(entry.amount);
            row.append(element('span', entry.label), element('strong', signed),
                element('span', 'Total ' + pounds(entry.total)));
            return row;
        }));
    }

    function setControlsLocked(locked) {
        for (const button of document.querySelectorAll('[data-bucket]')) button.disabled = locked;
    }

    function start(type, focus = true) {
        pending = null;
        operation = type;
        amount.value = '';
        currency.value = 'GBP';
        setControlsLocked(false);
        for (const button of document.querySelectorAll('[data-operation]')) {
            button.setAttribute('aria-pressed', String(button.dataset.operation === operation));
        }
        const other = bucket === 'current' ? 'savings' : 'current';
        target.replaceChildren(new Option('My ' + other, active.id));
        for (const account of accounts) {
            if (account !== active) target.add(new Option(account.name + ' (' + account.id + ')', account.id));
        }
        byId('currency-label').hidden = type !== 'deposit';
        byId('target-label').hidden = type !== 'transfer';
        byId('withdraw-hint').hidden = type !== 'withdraw';
        byId('withdraw-hint').textContent = 'Available to withdraw ' + pounds(available());
        byId('review').textContent = 'Review ' + (type === 'withdraw' ? 'withdrawal' : type);
        const verb = { deposit: 'Deposit into ', withdraw: 'Withdraw from ', transfer: 'Transfer from ' };
        byId('amount-label').textContent = verb[type] + bucket;
        updateHint();
        show('transaction', focus);
    }

    function available() {
        const overdraft = bucket === 'current' ? active.overdraft : 0;
        return Math.min(active[bucket] + overdraft, active.cap - active.withdrawn);
    }

    function updateHint() {
        const code = currency.value;
        byId('symbol').textContent = symbols[code];
        feedback.classList.remove('error');
        amount.removeAttribute('aria-invalid');
        feedback.textContent = code === 'GBP' ? 'Enter a whole number.' :
            'Demo rate of £' + rates[code].toFixed(2) + ' per ' + code + ', rounded to whole pounds.';
    }

    function error(message) {
        feedback.classList.add('error');
        feedback.textContent = message;
        amount.setAttribute('aria-invalid', 'true');
        amount.focus({ preventScroll: true });
        amount.select();
    }

    function review() {
        if (pending || byId('transaction').hidden) return;
        const value = Number(amount.value);
        if (!/^\d{1,8}$/.test(amount.value) || value < 1) {
            return error('Enter a positive whole number using up to eight digits.');
        }
        const isDeposit = operation === 'deposit';
        const isTransfer = operation === 'transfer';
        if (!isDeposit && value > available()) {
            if (value > active.cap - active.withdrawn) {
                return error('This exceeds the student limit. You have ' + pounds(active.cap - active.withdrawn) + ' left.');
            }
            return error('Insufficient funds. Up to ' + pounds(available()) + ' is available.');
        }
        const recipient = isTransfer ? accounts.find(account => account.id === target.value) : active;
        let destination = bucket;
        if (isTransfer) {
            if (recipient === active) destination = bucket === 'current' ? 'savings' : 'current';
            else destination = recipient.interest ? 'savings' : 'current';
        }
        const converted = Math.round(value * rates[currency.value]);
        const interest = destination === 'savings' && operation !== 'withdraw'
            ? Math.round(converted * recipient.interest) : 0;
        const credit = converted + interest;
        const change = isDeposit ? credit : -value;
        const newBalance = active[bucket] + change;
        const details = [];
        if (!isDeposit) details.push(['From', 'My ' + bucket]);
        if (isTransfer) details.push(['To', recipient === active ? 'My ' + destination :
            recipient.name + ' ' + recipient.id + ' (' + destination + ')']);
        if (isDeposit) details.push(['To', 'My ' + bucket]);
        details.push(['Amount', symbols[currency.value] + value.toLocaleString('en-GB')]);
        if (currency.value !== 'GBP') details.push(['Converted deposit', pounds(converted)]);
        if (interest) details.push(['Savings interest', '+' + pounds(interest)]);
        if (isTransfer) details.push(['Recipient gets', pounds(credit)]);
        details.push([bucketLabel[bucket] + ' balance after', pounds(newBalance)]);
        if (isTransfer && recipient === active) {
            details.push([bucketLabel[destination] + ' balance after', pounds(recipient[destination] + credit)]);
        }
        pending = { change, value, recipient, destination, credit, interest };
        byId('details').replaceChildren();
        for (const [label, text] of details) {
            byId('details').append(element('dt', label), element('dd', text));
        }
        setControlsLocked(true);
        showSummary(false);
    }

    function showSummary(complete) {
        const action = { deposit: 'Deposit', transfer: 'Transfer', withdraw: 'Withdrawal' }[operation];
        byId('summary-title').textContent = complete ? action + ' complete' : 'Review ' + action.toLowerCase();
        byId('confirm').textContent = 'Confirm ' + action.toLowerCase();
        for (const id of ['confirm', 'cancel', 'edit']) byId(id).hidden = complete;
        byId('again').hidden = !complete;
        show('summary');
    }

    function confirmTransaction() {
        if (!pending) return;
        const { change, value, recipient, destination, credit, interest } = pending;
        pending = null;
        active[bucket] += change;
        if (change < 0) active.withdrawn += value;
        const bonus = interest ? ' (includes ' + pounds(interest) + ' interest)' : '';
        if (operation === 'transfer') {
            const internal = recipient === active;
            const to = internal ? destination : recipient.name + ' ' + recipient.id;
            const from = internal ? bucket : active.name + ' ' + active.id;
            record(active, 'Sent from ' + bucket + ' to ' + to, change);
            recipient[destination] += credit;
            record(recipient, 'Received in ' + destination + ' from ' + from + bonus, credit);
        } else {
            const label = operation === 'deposit' ? 'Deposit to ' + bucket + bonus : 'Withdrawal from ' + bucket;
            record(active, label, change);
        }
        renderAccount();
        showSummary(true);
    }

    for (const button of document.querySelectorAll('[data-id]')) {
        button.addEventListener('click', () => signIn(button.dataset.id));
    }
    for (const button of document.querySelectorAll('[data-bucket]')) {
        button.addEventListener('click', () => {
            if (button.dataset.bucket === bucket) return;
            bucket = button.dataset.bucket;
            renderAccount();
            start(operation, false);
        });
    }
    for (const button of document.querySelectorAll('[data-operation]')) {
        button.addEventListener('click', () => {
            if (button.dataset.operation !== operation) start(button.dataset.operation, false);
        });
    }
    for (const button of document.querySelectorAll('[data-key]')) {
        button.addEventListener('click', () => {
            const key = button.dataset.key;
            if (amount.hasAttribute('aria-invalid') && /^\d$/.test(key)) amount.value = '';
            if (key === 'Clear') amount.value = '';
            else if (key === 'Delete') amount.value = amount.value.slice(0, -1);
            else if (amount.value.length < amount.maxLength) amount.value += key;
            updateHint();
        });
    }
    currency.addEventListener('change', updateHint);
    amount.addEventListener('input', updateHint);
    amount.addEventListener('keydown', event => {
        if (event.key === 'Enter') review();
    });
    byId('review').addEventListener('click', review);
    byId('confirm').addEventListener('click', confirmTransaction);
    byId('edit').addEventListener('click', () => {
        pending = null;
        setControlsLocked(false);
        show('transaction', false);
        amount.focus();
        amount.select();
    });
    byId('cancel').addEventListener('click', () => start(operation));
    byId('again').addEventListener('click', () => start(operation));
    byId('switch').addEventListener('click', () => chooseAccount());
    const dialog = byId('reset-dialog');
    byId('reset').addEventListener('click', () => {
        dialog.returnValue = 'cancel';
        dialog.showModal();
    });
    dialog.addEventListener('close', () => {
        if (dialog.returnValue === 'reset') reset();
    });

    reset(true);
    byId('terminal').hidden = false;
})();
