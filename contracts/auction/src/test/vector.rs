use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    Address, Bytes, BytesN, Env,
};

use crate::{commitment::commitment, AuctionContract, Side};

const AUCTION: &str = "CAJ57UVYAU7UVZPHWYKQFXX4B46KFRBRT37TWUVWAYXRZ7IVZL3OU6RF";
const OWNER: &str = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
const TESTNET: &[u8] = b"Test SDF Network ; September 2015";
const SEALED: &str = "cfc5252787b7701a38ea1952287ccc6a25498e372c427794f71a522e183ee6b3";

#[test]
fn a_sealed_bid_hashes_to_the_vector_the_sdk_checks() {
    let env = Env::default();
    let network_id = env.crypto().sha256(&Bytes::from_slice(&env, TESTNET));
    env.ledger().set_network_id(network_id.to_array());
    let auction = Address::from_str(&env, AUCTION);
    env.register_at(
        &auction,
        AuctionContract,
        (
            Address::generate(&env),
            Address::generate(&env),
            Address::generate(&env),
        ),
    );
    let owner = Address::from_str(&env, OWNER);
    let salt = BytesN::from_array(&env, &core::array::from_fn(|i| i as u8));
    let sealed = env.as_contract(&auction, || {
        commitment(&env, 7, &owner, Side::Bid, 412, &salt)
    });
    let hex: std::string::String = sealed
        .to_array()
        .iter()
        .map(|byte| std::format!("{byte:02x}"))
        .collect();
    assert_eq!(hex, SEALED);
}
