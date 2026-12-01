const { randomUUID } = require('node:crypto');

class WalletError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function assertAmount(amount) {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new WalletError(400, 'INVALID_AMOUNT', 'amount must be a positive integer number of paise');
  }
}

class Wallet {
  constructor() {
    this.accounts = new Map();
    this.transferResults = new Map();
  }

  createAccount() {
    const account = { id: randomUUID(), balance: 0 };
    this.accounts.set(account.id, account);
    return { ...account };
  }

  getAccount(id) {
    const account = this.accounts.get(id);
    if (!account) throw new WalletError(404, 'ACCOUNT_NOT_FOUND', 'account not found');
    return account;
  }

  deposit(id, amount) {
    assertAmount(amount);
    const account = this.getAccount(id);
    if (!Number.isSafeInteger(account.balance + amount)) {
      throw new WalletError(400, 'BALANCE_OVERFLOW', 'balance is too large');
    }
    account.balance += amount;
    return { id: account.id, balance: account.balance };
  }

  transfer(fromAccountId, toAccountId, amount, idempotencyKey) {
    assertAmount(amount);
    if (fromAccountId === toAccountId) {
      throw new WalletError(400, 'SAME_ACCOUNT', 'source and destination accounts must differ');
    }
    if (idempotencyKey && this.transferResults.has(idempotencyKey)) {
      return this.transferResults.get(idempotencyKey);
    }

    const from = this.getAccount(fromAccountId);
    const to = this.getAccount(toAccountId);
    if (from.balance < amount) {
      throw new WalletError(409, 'INSUFFICIENT_FUNDS', 'transfer would make the source balance negative');
    }
    from.balance -= amount;
    to.balance += amount;
    const result = {
      fromAccountId,
      toAccountId,
      amount,
      fromBalance: from.balance,
      toBalance: to.balance
    };
    if (idempotencyKey) this.transferResults.set(idempotencyKey, result);
    return result;
  }

  balance(id) {
    const account = this.getAccount(id);
    return { id: account.id, balance: account.balance };
  }
}

module.exports = { Wallet, WalletError };
