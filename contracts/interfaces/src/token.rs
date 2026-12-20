use soroban_sdk::{token::TokenClient, Address, Env};

// Pays from the current contract. False when the recipient cannot receive the
// token, for example after removing its trustline, so the caller can credit it.
pub fn try_pay(env: &Env, token: &Address, to: &Address, amount: i128) -> bool {
    let from = env.current_contract_address();
    matches!(
        TokenClient::new(env, token).try_transfer(&from, to, &amount),
        Ok(Ok(()))
    )
}
