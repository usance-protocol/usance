use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    token::TokenClient,
    vec, Address, Env, IntoVal, Symbol,
};
use usance_interfaces::blend::{BlendPoolClient, Request};
use usance_math::mul_div_floor;

use crate::{errors::Error, types::VaultConfig};

const SUPPLY: u32 = 0;
const WITHDRAW: u32 = 1;
const SCALAR_12: i128 = 1_000_000_000_000;

pub fn b_token_id(config: &VaultConfig) -> u32 {
    config.reserve_index.saturating_mul(2).saturating_add(1)
}

pub fn b_rate(e: &Env, config: &VaultConfig) -> i128 {
    BlendPoolClient::new(e, &config.pool)
        .get_reserve(&config.asset)
        .data
        .b_rate
}

pub fn to_asset(e: &Env, config: &VaultConfig, b_tokens: i128) -> Result<i128, Error> {
    mul_div_floor(b_tokens, b_rate(e, config), SCALAR_12).map_err(|_| Error::Arithmetic)
}

pub fn position(e: &Env, config: &VaultConfig) -> i128 {
    BlendPoolClient::new(e, &config.pool)
        .get_positions(&e.current_contract_address())
        .supply
        .get(config.reserve_index)
        .unwrap_or(0)
}

pub fn supply(e: &Env, config: &VaultConfig, amount: i128) -> Result<i128, Error> {
    let vault = e.current_contract_address();
    let before = position(e, config);
    e.authorize_as_current_contract(vec![
        e,
        InvokerContractAuthEntry::Contract(SubContractInvocation {
            context: ContractContext {
                contract: config.asset.clone(),
                fn_name: Symbol::new(e, "transfer"),
                args: (vault.clone(), config.pool.clone(), amount).into_val(e),
            },
            sub_invocations: vec![e],
        }),
    ]);
    let after = submit(e, config, SUPPLY, amount, &vault);
    let minted = after.checked_sub(before).ok_or(Error::Arithmetic)?;
    if minted <= 0 {
        return Err(Error::InvalidAmount);
    }
    Ok(minted)
}

// Blend burns b-tokens rounded up, so the caller pays the rounding.
pub fn withdraw(e: &Env, config: &VaultConfig, amount: i128, to: &Address) -> Result<i128, Error> {
    let token = TokenClient::new(e, &config.asset);
    let received_before = token.balance(to);
    let before = position(e, config);
    let after = submit(e, config, WITHDRAW, amount, to);
    let received = token
        .balance(to)
        .checked_sub(received_before)
        .ok_or(Error::Arithmetic)?;
    if received != amount {
        return Err(Error::BlendMismatch);
    }
    before.checked_sub(after).ok_or(Error::Arithmetic)
}

pub fn claim(e: &Env, config: &VaultConfig) -> Option<i128> {
    let vault = e.current_contract_address();
    match BlendPoolClient::new(e, &config.pool).try_claim(
        &vault,
        &vec![e, b_token_id(config)],
        &vault,
    ) {
        Ok(Ok(claimed)) => Some(claimed),
        _ => None,
    }
}

fn submit(e: &Env, config: &VaultConfig, kind: u32, amount: i128, to: &Address) -> i128 {
    let vault = e.current_contract_address();
    let request = Request {
        request_type: kind,
        address: config.asset.clone(),
        amount,
    };
    BlendPoolClient::new(e, &config.pool)
        .submit(&vault, &vault, to, &vec![e, request])
        .supply
        .get(config.reserve_index)
        .unwrap_or(0)
}
